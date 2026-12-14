// utils/search.ts — Bộ máy tìm kiếm chạy ngay trên máy
//
// Hiểu được cách sinh viên gõ thật:
//
//   bỏ dấu      "cau truc du lieu"   -> Cấu trúc dữ liệu
//   viết tắt    "ctdl", "lthdt"      -> Cấu trúc dữ liệu, Lập trình hướng đối tượng
//   gõ dở       "lap tr"             -> Lập trình ...
//   gõ sai      "lap trinnh", "csdk" -> Lập trình ..., Cơ sở dữ liệu
//   dính chữ    "laptrinh"           -> Lập trình ...
//   từ lóng     "hp", "tkb", "gv"    -> học phí, thời khoá biểu, giảng viên
//   ngày        "t5", "thứ 5", "mai" -> các buổi học thứ Năm / ngày mai
//   mã, phòng   "ct101", "a101"      -> môn, phòng
//
// Xếp hạng theo BM25 (công thức của các máy tìm kiếm lớn): từ hiếm khớp
// được điểm cao hơn từ phổ biến; khớp tiêu đề nặng hơn khớp mô tả; khớp
// đúng hơn khớp gần đúng. Tất cả chạy trên máy nên gõ tới đâu ra tới đó.

// ===================== Kiểu dữ liệu =====================

export type DocType =
    | 'feature'
    | 'course'
    | 'session'
    | 'exam'
    | 'grade'
    | 'curriculum'
    | 'lecturer'
    | 'invoice'
    | 'notification'
    | 'news';

export interface SearchDoc {
    id: string;
    type: DocType;
    title: string;
    subtitle?: string;
    keywords?: string[];
    link?: string;
    /** 'YYYY-MM-DD' — buổi học gần ngày hôm nay được ưu tiên */
    date?: string;
    [extra: string]: unknown;
}

export interface SearchHit {
    doc: SearchDoc;
    score: number;
    /** Vị trí [bắt đầu, kết thúc) trong tiêu đề GỐC để tô đậm */
    highlights: [number, number][];
    /** Có phải khớp nhờ đoán chữ gõ sai không */
    fuzzy: boolean;
}

export interface SearchResult {
    hits: SearchHit[];
    /** Câu đã sửa lỗi gõ, nếu kết quả có được nhờ sửa — "Có phải bạn muốn tìm…" */
    corrected: string | null;
    tookMs: number;
}

interface Field {
    terms: string[];
    tf: Map<string, number>;
}

interface IndexedDoc {
    doc: SearchDoc;
    fields: Field[]; // 0: tiêu đề, 1: từ khoá, 2: mô tả
    foldedTitle: string; // cùng độ dài với tiêu đề gốc, để tô đậm đúng chỗ
    acronym: string; // 'Cấu trúc dữ liệu' -> 'ctdl'
    compact: string; // 'cautrucdulieu'
}

export interface SearchIndex {
    docs: IndexedDoc[];
    vocab: string[];
    /** term -> số tài liệu chứa nó (tính IDF) */
    df: Map<string, number>;
    avgLen: number[];
}

// ===================== Chuẩn hoá tiếng Việt =====================

const MARKS = /[̀-ͯ]/g;

/** Bỏ dấu một ký tự, GIỮ độ dài 1 — để ánh xạ vị trí về chuỗi gốc */
const foldChar = (ch: string): string => {
    if (ch === 'đ' || ch === 'Đ') return 'd';
    const base = ch.normalize('NFD').replace(MARKS, '').toLowerCase();
    return base.length === 1 ? base : ch.toLowerCase().slice(0, 1) || ' ';
};

/** 'Cấu Trúc  Dữ-Liệu' -> 'cau truc du lieu' */
export const fold = (s: string): string =>
    Array.from(String(s || ''))
        .map(foldChar)
        .join('')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

/** Bỏ dấu nhưng giữ nguyên độ dài từng ký tự (dấu câu giữ nguyên) */
const foldKeepLength = (s: string): string => {
    let out = '';
    for (const ch of s) {
        const f = foldChar(ch);
        // Ký tự ngoài BMP chiếm 2 đơn vị UTF-16: đệm để vị trí vẫn khớp
        out += ch.length === 2 ? `${f} ` : f;
    }
    return out;
};

export const tokenize = (s: string): string[] => fold(s).split(' ').filter(Boolean);

// ===================== Từ đồng nghĩa, viết tắt, ngày =====================

/**
 * Viết tắt hay gõ -> cụm từ đầy đủ (đã bỏ dấu). CHỈ dùng khi từ gõ vào
 * không có sẵn trong dữ liệu — "mai" là tên cô giáo thì giữ nguyên, không
 * đổi thành "ngày mai"; "co" trong "co so du lieu" không bị hiểu là "cô".
 */
const SYNONYMS: Record<string, string> = {
    hp: 'hoc phi',
    tkb: 'lich hoc',
    gv: 'giang vien',
    sv: 'sinh vien',
    drl: 'ren luyen',
    ctk: 'chuong trinh khung',
    noti: 'thong bao',
    tbao: 'thong bao',
    gpa: 'diem',
    mk: 'mat khau',
    pass: 'mat khau',
    password: 'mat khau',
    dd: 'diem danh',
    tien: 'hoc phi',
    no: 'hoc phi',
};

const WEEKDAYS = ['chu nhat', 'thu hai', 'thu ba', 'thu tu', 'thu nam', 'thu sau', 'thu bay'];
const NUM_DAY: Record<string, number> = { '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6 };

const pad2 = (n: number) => String(n).padStart(2, '0');
const ddmm = (d: Date) => `${pad2(d.getDate())} ${pad2(d.getMonth() + 1)}`;

/**
 * Viết lại câu tìm: "t5", "thứ 5" -> "thu nam"; "ngày mai" -> "dd mm";
 * "hp" -> "hoc phi". `known(t)` cho biết từ đó có sẵn trong dữ liệu không.
 */
export function expandQuery(q: string, now: Date = new Date(), known: (t: string) => boolean = () => false): string[] {
    let s = ` ${fold(q)} `;

    const plus = (n: number) => {
        const d = new Date(now);
        d.setDate(d.getDate() + n);
        return ddmm(d);
    };
    s = s.replace(/ ngay mai /g, ` ${plus(1)} `);
    if (!known('mai')) s = s.replace(/ mai /g, ` ${plus(1)} `);
    s = s.replace(/ ngay kia /g, ` ${plus(2)} `);

    // Thứ: "t5", "thu 5", "thu5"; "cn"
    s = s.replace(/ (?:t|thu ?)([2-7])(?= )/g, (_m, d: string) => ` ${WEEKDAYS[NUM_DAY[d]]}`);
    if (!known('cn')) s = s.replace(/ cn /g, ' chu nhat ');

    // Ngày 5/10 -> "05 10", khớp định dạng dd/mm của dữ liệu
    s = s.replace(/ (\d{1,2}) (\d{1,2})(?= )/g, (_m, d: string, m: string) =>
        Number(d) <= 31 && Number(m) <= 12 ? ` ${pad2(Number(d))} ${pad2(Number(m))}` : _m
    );

    const out: string[] = [];
    for (const t of s.split(' ').filter(Boolean)) {
        const syn = SYNONYMS[t];
        if (syn && !known(t)) out.push(...syn.split(' '));
        else out.push(t);
    }
    return out;
}

// ===================== Khoảng cách chỉnh sửa =====================

/**
 * Damerau–Levenshtein (có tính đảo hai chữ cạnh nhau: "tirnh" -> "trinh"),
 * dừng sớm khi chắc chắn vượt `max` — để quét cả từ điển vẫn nhanh.
 */
export function editDistance(a: string, b: string, max: number): number {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    if (a === b) return 0;
    const n = a.length;
    const m = b.length;
    let prev2 = new Array<number>(m + 1).fill(0);
    let prev = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
        const cur = new Array<number>(m + 1);
        cur[0] = i;
        let rowMin = cur[0];
        for (let j = 1; j <= m; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
            cur[j] = v;
            if (v < rowMin) rowMin = v;
        }
        if (rowMin > max) return max + 1;
        prev2 = prev;
        prev = cur;
    }
    return prev[m];
}

/** Độ dài từ càng dài càng cho phép sai nhiều chữ */
const allowedTypos = (len: number) => (len >= 8 ? 2 : len >= 4 ? 1 : 0);

// ===================== Dựng chỉ mục =====================

const FIELD_WEIGHT = [3, 2, 1];
const K1 = 1.2;
const B = 0.6;

const fieldOf = (text: string): Field => {
    const terms = tokenize(text);
    const tf = new Map<string, number>();
    for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1);
    return { terms, tf };
};

export function buildIndex(docs: SearchDoc[]): SearchIndex {
    const indexed: IndexedDoc[] = [];
    const df = new Map<string, number>();
    const lenSum = [0, 0, 0];

    for (const doc of docs) {
        if (!doc || !doc.title) continue;
        const fields = [
            fieldOf(doc.title),
            fieldOf((doc.keywords || []).filter(Boolean).join(' ')),
            fieldOf(doc.subtitle || ''),
        ];
        const titleTerms = fields[0].terms;
        indexed.push({
            doc,
            fields,
            foldedTitle: foldKeepLength(doc.title),
            acronym: titleTerms.map((t) => t[0]).join(''),
            compact: titleTerms.join(''),
        });
        fields.forEach((f, i) => (lenSum[i] += f.terms.length));
        const uniq = new Set(fields.flatMap((f) => f.terms));
        for (const t of uniq) df.set(t, (df.get(t) || 0) + 1);
    }

    const n = Math.max(1, indexed.length);
    return {
        docs: indexed,
        vocab: [...df.keys()],
        df,
        avgLen: lenSum.map((s) => Math.max(1, s / n)),
    };
}

// ===================== Tìm =====================

interface TermMatch {
    term: string;
    factor: number; // 1 khớp đúng, < 1 gần đúng
    fuzzy: boolean;
}

/** Mọi từ trong từ điển khớp với một từ gõ vào, kèm mức độ khớp */
function matchTerm(index: SearchIndex, q: string, isLast: boolean): TermMatch[] {
    const out: TermMatch[] = [];
    const typos = allowedTypos(q.length);
    for (const term of index.vocab) {
        if (term === q) {
            out.push({ term, factor: 1, fuzzy: false });
            continue;
        }
        // Gõ dở: từ cuối câu là tiền tố. Từ giữa câu cũng cho khớp tiền tố
        // nhưng nhẹ hơn ("lap tr" vs "lap tr web").
        if (q.length >= 1 && term.startsWith(q) && (isLast || q.length >= 3)) {
            const ratio = q.length / term.length;
            out.push({ term, factor: (isLast ? 0.85 : 0.7) * (0.6 + 0.4 * ratio), fuzzy: false });
            continue;
        }
        // Mã phòng, mã môn: "101" nằm trong "a101", "ct101"
        if (q.length >= 3 && /\d/.test(q) && term.includes(q)) {
            out.push({ term, factor: 0.6, fuzzy: false });
            continue;
        }
        if (typos > 0 && Math.abs(term.length - q.length) <= typos) {
            const d = editDistance(q, term, typos);
            if (d <= typos) out.push({ term, factor: d === 1 ? 0.6 : 0.4, fuzzy: true });
        } else if (typos > 0 && isLast && term.length > q.length) {
            // Gõ dở VÀ gõ sai: "lap trinnh" vẫn so được với tiền tố cùng độ dài
            const d = editDistance(q, term.slice(0, q.length), typos);
            if (d <= typos && d > 0) out.push({ term, factor: 0.45, fuzzy: true });
        }
    }
    return out;
}

const idf = (index: SearchIndex, term: string) => {
    const N = index.docs.length;
    const n = index.df.get(term) || 0;
    return Math.log(1 + (N - n + 0.5) / (n + 0.5));
};

/** Tô đậm: tìm các từ khớp trong tiêu đề (đã bỏ dấu, cùng độ dài) */
function highlightsOf(d: IndexedDoc, terms: Set<string>, prefixes: string[]): [number, number][] {
    const ranges: [number, number][] = [];
    const re = /[a-z0-9]+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(d.foldedTitle))) {
        const w = m[0];
        if (terms.has(w)) {
            ranges.push([m.index, m.index + w.length]);
            continue;
        }
        const p = prefixes.find((q) => q.length >= 1 && w.startsWith(q));
        if (p) ranges.push([m.index, m.index + p.length]);
    }
    return ranges;
}

/** Viết tắt: tô chữ cái đầu của từng từ */
function acronymRanges(d: IndexedDoc, n: number): [number, number][] {
    const out: [number, number][] = [];
    const re = /[a-z0-9]+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(d.foldedTitle)) && out.length < n) out.push([m.index, m.index + 1]);
    return out;
}

const daysFrom = (day: string, now: Date) => {
    const t = Date.parse(`${day}T00:00:00`);
    if (Number.isNaN(t)) return null;
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    return Math.round((t - today.getTime()) / 86400000);
};

/** Ưu tiên theo loại: chức năng và buổi học sắp tới hay được tìm nhất */
const TYPE_PRIOR: Record<DocType, number> = {
    feature: 1.15,
    exam: 1.1,
    session: 1.0,
    course: 1.1,
    grade: 1.0,
    lecturer: 1.0,
    invoice: 1.0,
    curriculum: 0.85,
    notification: 0.9,
    news: 0.8,
};

export function search(
    index: SearchIndex,
    query: string,
    opts: { now?: Date; limit?: number; types?: DocType[] } = {}
): SearchResult {
    const t0 = Date.now();
    const now = opts.now || new Date();
    const limit = opts.limit ?? 50;
    const raw = tokenize(query);
    if (!raw.length) return { hits: [], corrected: null, tookMs: 0 };

    const qTokens = expandQuery(query, now, (t) => index.df.has(t));
    const qCompact = raw.join('');

    // Mỗi từ gõ vào -> các từ trong từ điển khớp với nó
    const perToken = qTokens.map((q, i) => matchTerm(index, q, i === qTokens.length - 1));

    const scored: SearchHit[] = [];
    for (const d of index.docs) {
        if (opts.types && !opts.types.includes(d.doc.type)) continue;

        let score = 0;
        let matched = 0;
        let usedFuzzy = false;
        const hitTerms = new Set<string>();

        perToken.forEach((matches) => {
            let best = 0;
            let bestTerm: TermMatch | null = null;
            for (const tm of matches) {
                for (let f = 0; f < 3; f++) {
                    const tf = d.fields[f].tf.get(tm.term);
                    if (!tf) continue;
                    const len = d.fields[f].terms.length;
                    const norm = (tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * len) / index.avgLen[f]));
                    const s = idf(index, tm.term) * norm * FIELD_WEIGHT[f] * tm.factor;
                    if (s > best) {
                        best = s;
                        bestTerm = tm;
                    }
                }
            }
            if (bestTerm) {
                matched += 1;
                score += best;
                hitTerms.add((bestTerm as TermMatch).term);
                if ((bestTerm as TermMatch).fuzzy) usedFuzzy = true;
            }
        });

        // ---- Viết tắt và dính chữ: so cả câu với tiêu đề ----
        let special = 0;
        let acronymHit = false;
        if (raw.length === 1 && qCompact.length >= 2) {
            if (d.acronym === qCompact) special = 9;
            else if (qCompact.length >= 3 && d.acronym.startsWith(qCompact)) special = 6;
            else if (qCompact.length >= 4 && d.acronym.length >= 3 && editDistance(qCompact, d.acronym, 1) === 1) {
                special = 4; // "csdk" -> "csdl"
                usedFuzzy = true;
            }
            acronymHit = special > 0;
        }
        if (qCompact.length >= 5 && d.compact.startsWith(qCompact)) special = Math.max(special, 7);

        const coverage = matched / qTokens.length;
        if (special === 0 && coverage < 1) {
            // Không khớp hết các từ: chỉ giữ khi câu dài và khớp phần lớn
            if (qTokens.length < 3 || coverage < 0.6) continue;
        }
        if (score === 0 && special === 0) continue;

        score = score * coverage * coverage + special;

        // ---- Thưởng ----
        const ft = fold(d.doc.title);
        const fq = raw.join(' ');
        if (ft === fq) score *= 1.6;
        else if (ft.startsWith(fq)) score *= 1.35;
        else if (` ${ft} `.includes(` ${fq}`)) score *= 1.15;

        score *= TYPE_PRIOR[d.doc.type] ?? 1;

        // Buổi học / lịch thi: gần hôm nay thì lên trước, đã qua thì xuống
        if (d.doc.date && (d.doc.type === 'session' || d.doc.type === 'exam')) {
            const days = daysFrom(d.doc.date, now);
            if (days !== null) score *= days < 0 ? 0.6 : 1 + 0.5 / (1 + days);
        }

        scored.push({
            doc: d.doc,
            score,
            fuzzy: usedFuzzy,
            highlights: acronymHit
                ? acronymRanges(d, qCompact.length)
                : highlightsOf(d, hitTerms, special > 0 ? [] : raw.slice(-1)),
        });
    }

    scored.sort((a, b) => b.score - a.score);
    const hits = scored.slice(0, limit);

    // "Có phải bạn muốn tìm": khi kết quả tốt nhất có được nhờ sửa lỗi gõ
    let corrected: string | null = null;
    if (hits.length && hits[0].fuzzy && hits.slice(0, 3).every((h) => h.fuzzy)) {
        const fixed = qTokens.map((q, i) => {
            const best = perToken[i]
                .filter((m) => m.fuzzy)
                .sort((a, b) => b.factor - a.factor || (index.df.get(b.term) || 0) - (index.df.get(a.term) || 0))[0];
            return perToken[i].some((m) => !m.fuzzy) || !best ? q : best.term;
        });
        const c = fixed.join(' ');
        if (c !== qTokens.join(' ')) corrected = c;
    }

    return { hits, corrected, tookMs: Date.now() - t0 };
}

/** Gom kết quả theo nhóm để hiển thị, giữ thứ tự xuất hiện của nhóm */
export function groupHits(hits: SearchHit[]): { type: DocType; hits: SearchHit[] }[] {
    const map = new Map<DocType, SearchHit[]>();
    for (const h of hits) {
        if (!map.has(h.doc.type)) map.set(h.doc.type, []);
        map.get(h.doc.type)!.push(h);
    }
    return [...map.entries()].map(([type, list]) => ({ type, hits: list }));
}
