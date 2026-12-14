// constants/grading.ts
//
// Quy đổi điểm và xếp loại. DÙNG CHUNG cho mọi màn — admin, giảng viên,
// sinh viên — để ba nơi không bao giờ hiện ba con số khác nhau.
//
// Đối chiếu với bảng điểm thật của trường:
//   Trọng số: 9,40 GK + 8,40 CK -> 8,80 TK  (tức 40% + 60%)
//   Quy đổi:  8,80 -> 3,80 -> A  -> Giỏi
//   9,60 -> 4,00 -> A+ -> Giỏi
//   8,00 -> 3,50 -> B+ -> Khá
//   9,10 -> 3,80 -> A  -> Giỏi
//   7,30 -> 3,00 -> B  -> Khá

// ===================== Trọng số điểm thành phần =====================

/** Điểm tổng kết môn = 40% giữa kỳ + 60% cuối kỳ. Sửa ở đây nếu trường đổi. */
export const MIDTERM_WEIGHT = 0.4;
export const FINAL_WEIGHT = 1 - MIDTERM_WEIGHT;

// ===================== Thang điểm chữ =====================

export interface GradeBand {
    min: number;        // điểm hệ 10 tối thiểu
    point4: number;     // điểm hệ 4
    letter: string;     // điểm chữ
    rank: string;       // xếp loại môn
}

/** Xếp giảm dần — hàm tra sẽ lấy khoảng đầu tiên khớp */
export const GRADE_BANDS: GradeBand[] = [
    { min: 9.5, point4: 4.0, letter: 'A+', rank: 'Giỏi' },
    { min: 8.5, point4: 3.8, letter: 'A', rank: 'Giỏi' },
    { min: 8.0, point4: 3.5, letter: 'B+', rank: 'Khá' },
    { min: 7.0, point4: 3.0, letter: 'B', rank: 'Khá' },
    { min: 6.5, point4: 2.5, letter: 'C+', rank: 'Trung bình' },
    { min: 5.5, point4: 2.0, letter: 'C', rank: 'Trung bình' },
    { min: 5.0, point4: 1.5, letter: 'D+', rank: 'Trung bình yếu' },
    { min: 4.0, point4: 1.0, letter: 'D', rank: 'Trung bình yếu' },
    { min: 0, point4: 0.0, letter: 'F', rank: 'Kém' },
];

/** Dưới mức này coi như không đạt, phải học lại */
export const PASS_THRESHOLD_10 = 4.0;

// ===================== Xếp loại học lực (theo GPA hệ 4) =====================

export const ACADEMIC_RANKS: { min: number; label: string; color: string; level: number }[] = [
    { min: 3.6, label: 'Xuất sắc', color: '#237804', level: 5 },
    { min: 3.2, label: 'Giỏi', color: '#52c41a', level: 4 },
    { min: 2.5, label: 'Khá', color: '#1890ff', level: 3 },
    { min: 2.0, label: 'Trung bình', color: '#fa8c16', level: 2 },
    { min: 0, label: 'Yếu', color: '#a8071a', level: 1 },
];

// ===================== Xếp loại rèn luyện (thang 100) =====================

export const CONDUCT_RANKS: { min: number; label: string; color: string; level: number }[] = [
    { min: 90, label: 'Xuất sắc', color: '#237804', level: 5 },
    { min: 80, label: 'Tốt', color: '#52c41a', level: 4 },
    { min: 65, label: 'Khá', color: '#1890ff', level: 3 },
    { min: 50, label: 'Trung bình', color: '#fa8c16', level: 2 },
    { min: 35, label: 'Yếu', color: '#d4380d', level: 1 },
    { min: 0, label: 'Kém', color: '#a8071a', level: 0 },
];

// ===================== Xếp loại cuối cùng (danh hiệu) =====================

/**
 * Danh hiệu cuối kỳ = BẬC THẤP HƠN giữa học lực và rèn luyện.
 *
 * Học lực Xuất sắc nhưng rèn luyện chỉ Tốt (80–89) thì danh hiệu là Giỏi.
 * Muốn danh hiệu Xuất sắc thì cả hai đều phải Xuất sắc — rèn luyện từ 90.
 *
 * Bậc rèn luyện "Tốt" tương đương bậc học lực "Giỏi" (cùng level 4),
 * vì hai thang dùng tên khác nhau cho cùng một mức.
 */
export const OVERALL_LABELS: Record<number, { label: string; color: string }> = {
    5: { label: 'Xuất sắc', color: '#237804' },
    4: { label: 'Giỏi', color: '#52c41a' },
    3: { label: 'Khá', color: '#1890ff' },
    2: { label: 'Trung bình', color: '#fa8c16' },
    1: { label: 'Yếu', color: '#d4380d' },
    0: { label: 'Kém', color: '#a8071a' },
};

// ===================== Hàm tính =====================

/** Làm tròn n chữ số thập phân, tránh lỗi dấu phẩy động của JS */
const round = (v: number, digits = 2): number => {
    const f = 10 ** digits;
    return Math.round((v + Number.EPSILON) * f) / f;
};

/** '8,5' -> 8.5. null nếu trống, NaN nếu không phải số. */
export const parseScore = (v: string | number | null | undefined): number | null => {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    const t = String(v).trim();
    if (t === '') return null;
    const n = Number(t.replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
};

/**
 * Điểm tổng kết môn.
 *
 * Môn nào KHÔNG có điểm giữa kỳ — đồ án, thực tập, môn chỉ thi một lần —
 * thì điểm cuối kỳ chính là điểm tổng kết, không nhân trọng số.
 * Nhân 0.6 vào sẽ ra 4.8 thay vì 8.0, tức đánh rớt oan cả môn.
 *
 * Thiếu điểm cuối kỳ thì chưa tính được, trả null.
 */
export const courseAverage = (
    midterm: string | number | null | undefined,
    final: string | number | null | undefined
): number | null => {
    const m = parseScore(midterm);
    const f = parseScore(final);

    if (f === null || Number.isNaN(f)) return null;
    if (m === null || Number.isNaN(m)) return round(f, 1);

    return round(m * MIDTERM_WEIGHT + f * FINAL_WEIGHT, 1);
};

/** Tra khoảng điểm chữ cho một điểm hệ 10 */
export const bandOf = (score10: number | null): GradeBand | null => {
    if (score10 === null || Number.isNaN(score10)) return null;
    return GRADE_BANDS.find((b) => score10 >= b.min) || GRADE_BANDS[GRADE_BANDS.length - 1];
};

export const toPoint4 = (score10: number | null): number | null => bandOf(score10)?.point4 ?? null;
export const toLetter = (score10: number | null): string => bandOf(score10)?.letter ?? '—';
export const courseRank = (score10: number | null): string => bandOf(score10)?.rank ?? '—';

export const isPassed = (score10: number | null): boolean =>
    score10 !== null && !Number.isNaN(score10) && score10 >= PASS_THRESHOLD_10;

/** Xếp loại học lực từ GPA hệ 4 */
export const academicRank = (gpa4: number | null) => {
    if (gpa4 === null || Number.isNaN(gpa4)) return { label: '—', color: '#8a94a6' };
    return ACADEMIC_RANKS.find((r) => gpa4 >= r.min) || ACADEMIC_RANKS[ACADEMIC_RANKS.length - 1];
};

/** Xếp loại rèn luyện từ điểm thang 100 */
export const conductRank = (point: number | null) => {
    if (point === null || Number.isNaN(point))
        return { label: '—', color: '#8a94a6', level: -1 };
    return CONDUCT_RANKS.find((r) => point >= r.min) || CONDUCT_RANKS[CONDUCT_RANKS.length - 1];
};

/**
 * Danh hiệu cuối kỳ, gộp học lực và rèn luyện.
 * Lấy bậc thấp hơn: học lực Xuất sắc + rèn luyện Tốt = Giỏi.
 * Thiếu một trong hai thì chưa xếp được.
 */
export const overallRank = (gpa4: number | null, conductPoint: number | null) => {
    const a = academicRank(gpa4);
    const c = conductRank(conductPoint);

    if (!('level' in a) || a.level === undefined || c.level === undefined || c.level < 0) {
        return { label: '—', color: '#8a94a6', level: -1, reason: 'Chưa đủ dữ liệu' };
    }
    if (gpa4 === null || Number.isNaN(gpa4)) {
        return { label: '—', color: '#8a94a6', level: -1, reason: 'Chưa có điểm học tập' };
    }

    const level = Math.min(a.level, c.level);
    const out = OVERALL_LABELS[level] || OVERALL_LABELS[0];

    // Nêu rõ vế nào đang kéo danh hiệu xuống, để admin giải thích được
    const reason =
        a.level === c.level
            ? ''
            : a.level < c.level
              ? `Giới hạn bởi học lực ${a.label}`
              : `Giới hạn bởi rèn luyện ${c.label}`;

    return { ...out, level, reason };
};

// ===================== Tổng kết học kỳ =====================

export interface TranscriptRow {
    courseCode?: string;
    courseName?: string;
    credits: number;
    midtermScore?: number | null;
    finalScore?: number | null;
    /** Nếu backend đã tính sẵn thì truyền vào, không thì để trống */
    score10?: number | null;
}

export interface SemesterSummary {
    /** Số môn có đủ điểm để tính */
    gradedCount: number;
    /** Tổng tín chỉ của các môn đã có điểm */
    totalCredits: number;
    /** Tổng tín chỉ đạt (>= 4.0) */
    earnedCredits: number;
    /** Tín chỉ nợ */
    debtCredits: number;
    gpa10: number | null;
    gpa4: number | null;
    rank: { label: string; color: string };
}

/**
 * Điểm trung bình học kỳ, tính theo TÍN CHỈ có trọng số:
 *
 *   GPA = Σ(điểm môn × số tín chỉ) / Σ(số tín chỉ)
 *
 * Môn chưa có điểm (như Sinh hoạt lớp) bị loại khỏi cả tử lẫn mẫu —
 * nếu tính vào mẫu thì điểm trung bình bị kéo xuống oan.
 */
export const summarizeSemester = (rows: TranscriptRow[]): SemesterSummary => {
    let sum10 = 0;
    let sum4 = 0;
    let credits = 0;
    let earned = 0;
    let graded = 0;

    for (const r of rows) {
        const score10 =
            r.score10 !== undefined && r.score10 !== null
                ? r.score10
                : courseAverage(r.midtermScore, r.finalScore);

        if (score10 === null || Number.isNaN(score10)) continue;

        const c = Number(r.credits) || 0;
        if (c <= 0) continue;

        const p4 = toPoint4(score10) ?? 0;

        sum10 += score10 * c;
        sum4 += p4 * c;
        credits += c;
        graded += 1;
        if (isPassed(score10)) earned += c;
    }

    const gpa10 = credits > 0 ? round(sum10 / credits, 2) : null;
    const gpa4 = credits > 0 ? round(sum4 / credits, 2) : null;

    return {
        gradedCount: graded,
        totalCredits: credits,
        earnedCredits: earned,
        debtCredits: credits - earned,
        gpa10,
        gpa4,
        rank: academicRank(gpa4),
    };
};

/** Hiện điểm theo kiểu Việt Nam: 8,80 thay vì 8.8 */
export const formatVN = (v: number | null | undefined, digits = 2): string => {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    return v.toFixed(digits).replace('.', ',');
};