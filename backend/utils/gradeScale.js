// utils/gradeScale.js
//
// Quy đổi điểm dùng chung cho MỌI controller. Phải khớp với
// constants/grading.ts bên frontend — sửa một bên thì sửa cả hai, nếu
// không admin, giảng viên và sinh viên sẽ thấy ba con số khác nhau.
//
// Đối chiếu với bảng điểm thật: 9,40 GK + 8,40 CK -> 8,80 TK (40% + 60%)

const MIDTERM_WEIGHT = 0.4;
const PASS_THRESHOLD_10 = 4.0;

const GRADE_BANDS = [
    { min: 9.5, point4: 4.0, letter: 'A+' },
    { min: 8.5, point4: 3.8, letter: 'A' },
    { min: 8.0, point4: 3.5, letter: 'B+' },
    { min: 7.0, point4: 3.0, letter: 'B' },
    { min: 6.5, point4: 2.5, letter: 'C+' },
    { min: 5.5, point4: 2.0, letter: 'C' },
    { min: 5.0, point4: 1.5, letter: 'D+' },
    { min: 4.0, point4: 1.0, letter: 'D' },
    { min: 0, point4: 0.0, letter: 'F' },
];

const round = (v, d = 2) => {
    const f = 10 ** d;
    return Math.round((v + Number.EPSILON) * f) / f;
};

const parseScore = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(String(v).replace(',', '.'));
    return Number.isFinite(n) ? n : null;
};

const bandOf = (s) =>
    s === null || Number.isNaN(s)
        ? null
        : GRADE_BANDS.find((b) => s >= b.min) || GRADE_BANDS[GRADE_BANDS.length - 1];

/**
 * Điểm tổng kết môn.
 * Môn không có điểm giữa kỳ (đồ án, thực tập) thì điểm cuối kỳ CHÍNH LÀ
 * điểm tổng kết — nhân 0.6 vào sẽ đánh rớt oan cả môn.
 */
const courseAverage = (midterm, final) => {
    const f = parseScore(final);
    if (f === null) return null;
    const m = parseScore(midterm);
    if (m === null) return round(f, 1);
    return round(m * MIDTERM_WEIGHT + f * (1 - MIDTERM_WEIGHT), 1);
};

const toPoint4 = (s) => bandOf(s)?.point4 ?? null;
const toLetter = (s) => bandOf(s)?.letter ?? null;
const isPassed = (s) => s !== null && !Number.isNaN(s) && s >= PASS_THRESHOLD_10;

/**
 * Điểm trung bình có trọng số tín chỉ:
 *   GPA = Σ(điểm môn × tín chỉ) / Σ(tín chỉ)
 *
 * Môn chưa có điểm bị loại khỏi CẢ tử lẫn mẫu — tính vào mẫu sẽ kéo
 * điểm trung bình xuống oan.
 *
 * rows: [{ score10, credits }]
 */
const weightedGPA = (rows) => {
    let sum10 = 0;
    let sum4 = 0;
    let credits = 0;
    let earned = 0;
    let graded = 0;

    for (const r of rows) {
        const s = r.score10;
        const c = Number(r.credits) || 0;
        if (s === null || s === undefined || Number.isNaN(s) || c <= 0) continue;

        sum10 += s * c;
        sum4 += (toPoint4(s) ?? 0) * c;
        credits += c;
        graded += 1;
        if (isPassed(s)) earned += c;
    }

    return {
        gradedCount: graded,
        totalCredits: credits,
        earnedCredits: earned,
        debtCredits: credits - earned,
        gpa10: credits > 0 ? round(sum10 / credits, 2) : null,
        gpa4: credits > 0 ? round(sum4 / credits, 2) : null,
    };
};

/** 'HK1 2026' -> { term: 1, year: 2026 }, để sắp xếp */
const parseSemester = (s) => {
    const m = String(s || '').match(/HK(\d+)\D+(\d{4})/i);
    return m ? { term: Number(m[1]), year: Number(m[2]) } : { term: 0, year: 0 };
};

const compareSemesterAsc = (a, b) => {
    const A = parseSemester(a);
    const B = parseSemester(b);
    return A.year !== B.year ? A.year - B.year : A.term - B.term;
};

module.exports = {
    MIDTERM_WEIGHT,
    PASS_THRESHOLD_10,
    GRADE_BANDS,
    round,
    parseScore,
    bandOf,
    courseAverage,
    toPoint4,
    toLetter,
    isPassed,
    weightedGPA,
    parseSemester,
    compareSemesterAsc,
};