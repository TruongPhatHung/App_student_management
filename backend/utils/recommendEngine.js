// utils/recommendEngine.js — Bộ máy gợi ý cho sinh viên
//
// Hai phần:
//
// 1. LUẬT (rule-based): đọc dữ liệu có sẵn — điểm, điểm danh, cấm thi,
//    học phí, điểm rèn luyện, chương trình khung — rồi sinh ra các gợi ý
//    có lý do rõ ràng ("vắng thêm 1 buổi là bị cấm thi môn X").
//
// 2. DỰ ĐOÁN ĐIỂM bằng lọc cộng tác theo người dùng (user-based
//    collaborative filtering, k láng giềng gần nhất — KNN): tìm những sinh
//    viên cùng ngành đã học môn X và có kết quả các môn chung GIỐNG bạn,
//    rồi suy ra điểm môn X của bạn từ điểm của họ.
//
// File này KHÔNG đụng tới cơ sở dữ liệu: nhận dữ liệu đã gom sẵn, trả về
// kết quả. Nhờ vậy kiểm thử được bằng dữ liệu giả, và controller chỉ lo
// việc truy vấn.

const {
    round,
    toPoint4,
    toLetter,
    weightedGPA,
    parseSemester,
    compareSemesterAsc,
    GRADE_BANDS,
    PASS_THRESHOLD_10,
} = require('./gradeScale');

// ============================================================
// HẰNG SỐ
// ============================================================

/** Xếp loại tốt nghiệp theo thang 4 (Thông tư 08/2021/TT-BGDĐT) */
const CLASSIFICATIONS = [
    { key: 'excellent', label: 'Xuất sắc', min: 3.6 },
    { key: 'good', label: 'Giỏi', min: 3.2 },
    { key: 'fair', label: 'Khá', min: 2.5 },
    { key: 'average', label: 'Trung bình', min: 2.0 },
];

/** GPA tích luỹ tối thiểu để được xét tốt nghiệp */
const GRADUATION_MIN_GPA4 = 2.0;

/** Dưới mức này ở một học kỳ là có nguy cơ bị cảnh báo học vụ */
const WARNING_SEMESTER_GPA4 = 1.0;

/** Môn đạt nhưng dưới mức này (C, thang 10) thì đáng cân nhắc học cải thiện */
const IMPROVE_BELOW_10 = 5.5;

/** Điểm rèn luyện dưới mức này (trung bình) thì nhắc */
const TRAINING_LOW = 50;

/** Hoá đơn còn hạn dưới chừng này ngày thì nhắc */
const TUITION_SOON_DAYS = 14;

/** Dự đoán điểm dưới mức này thì báo "môn khó với bạn" */
const HARD_PREDICTION_10 = 5.5;

const KNN = {
    k: 10, // số láng giềng tối đa
    minCommon: 3, // phải có ít nhất 3 môn chung mới so được
    fullOverlap: 6, // từ 6 môn chung trở lên thì tin trọn vẹn độ giống
    minNeighbors: 3, // dưới 3 láng giềng thì không dự đoán theo KNN
};

const PRIORITY_ORDER = { high: 0, medium: 1, low: 2, good: 3 };

// ============================================================
// TIỆN ÍCH
// ============================================================

const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const upper = (s) => String(s || '').trim().toUpperCase();

/** Học kỳ hiện tại theo quy ước của app: 'HK1 2026' = năm học bắt đầu 9/2026 */
function currentSemester(d = new Date()) {
    const m = d.getMonth() + 1;
    const y = m >= 9 ? d.getFullYear() : d.getFullYear() - 1;
    if (m >= 9 || m === 1) return `HK1 ${y}`;
    if (m >= 2 && m <= 6) return `HK2 ${y}`;
    return `HK3 ${y}`;
}

/** Học kỳ chính kế tiếp (bỏ qua học kỳ hè): HK1 2026 -> HK2 2026 -> HK1 2027 */
function nextMainSemester(sem) {
    const { term, year } = parseSemester(sem);
    if (!year) return null;
    return term === 1 ? `HK2 ${year}` : `HK1 ${year + 1}`;
}

/** Số điểm thang 10 nhỏ nhất để đạt một mức thang 4 */
function minScore10For(point4) {
    const bands = [...GRADE_BANDS].sort((a, b) => a.point4 - b.point4);
    const band = bands.find((b) => b.point4 >= point4 - 1e-9);
    return band ? { score10: band.min, letter: band.letter, point4: band.point4 } : null;
}

const daysBetween = (fromDay, toDay) =>
    Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / 86400000);

const fmt = (v, d = 2) => (v === null || v === undefined ? '—' : Number(v).toFixed(d).replace('.', ','));

// ============================================================
// HỒ SƠ HỌC TẬP
// ============================================================

/**
 * Gộp các lần học của cùng một môn: lấy LẦN CAO NHẤT (học lại, học cải
 * thiện thì điểm cao hơn thay điểm cũ).
 *
 * @param {Array<{courseCode, courseName, credits, semester, score10}>} rows
 * @returns {Map<string, {courseCode, courseName, credits, semester, score10, attempts}>}
 */
function bestAttempts(rows) {
    const map = new Map();
    for (const r of rows) {
        const code = upper(r.courseCode);
        if (!code) continue;
        const cur = map.get(code);
        const score = r.score10 ?? null;
        if (!cur) {
            map.set(code, { ...r, courseCode: code, score10: score, attempts: 1 });
            continue;
        }
        cur.attempts += 1;
        const better =
            (score !== null && (cur.score10 === null || score > cur.score10)) ||
            // Đang học lại (chưa có điểm) mà lần trước trượt -> hiện là đang học
            (score === null && cur.score10 !== null && cur.score10 < PASS_THRESHOLD_10);
        if (better) Object.assign(cur, { ...r, courseCode: code, score10: score });
    }
    return map;
}

/** GPA từng học kỳ (theo lần học thực tế của học kỳ đó) */
function semesterSeries(rows) {
    const bySem = new Map();
    for (const r of rows) {
        if (r.score10 === null || r.score10 === undefined) continue;
        if (!bySem.has(r.semester)) bySem.set(r.semester, []);
        bySem.get(r.semester).push(r);
    }
    return [...bySem.keys()]
        .sort(compareSemesterAsc)
        .map((semester) => ({ semester, ...weightedGPA(bySem.get(semester)) }));
}

// ============================================================
// DỰ ĐOÁN ĐIỂM — KNN
// ============================================================

/**
 * Dự đoán điểm (thang 10) của tôi ở một môn chưa học.
 *
 * Độ giống giữa tôi và một bạn = 1 / (1 + chênh lệch trung bình tuyệt đối
 * trên các môn chung), nhân thêm hệ số tin cậy theo số môn chung.
 *
 * Dự đoán = điểm TB của tôi + trung bình có trọng số của
 *           (điểm môn X của bạn đó − điểm TB của bạn đó trên các môn chung).
 * Trừ trung bình riêng của từng người để bỏ thói quen "ai cũng điểm cao":
 * ta học từ việc môn X cao hay thấp HƠN mức thường ngày của họ.
 *
 * @param {Map<string, number>} mine            mã môn -> điểm của tôi
 * @param {Map<string, Map<string, number>>} peers  sinh viên -> (mã môn -> điểm)
 * @param {string} course
 */
function predictScore(mine, peers, course, opts = {}) {
    const cfg = { ...KNN, ...opts };
    const myCodes = [...mine.keys()].filter((c) => c !== course);
    const myMean = mean(myCodes.map((c) => mine.get(c)));

    const takers = [];
    const neighbors = [];

    for (const scores of peers.values()) {
        const target = scores.get(course);
        if (target === undefined || target === null) continue;
        takers.push(target);
        if (myMean === null) continue;

        const common = myCodes.filter((c) => scores.has(c));
        if (common.length < cfg.minCommon) continue;

        const mad = mean(common.map((c) => Math.abs(mine.get(c) - scores.get(c))));
        const sim = (1 / (1 + mad)) * Math.min(1, common.length / cfg.fullOverlap);
        const peerMean = mean(common.map((c) => scores.get(c)));
        neighbors.push({ sim, target, peerMean, common: common.length });
    }

    const courseAvg = takers.length ? round(mean(takers), 1) : null;
    const passRate = takers.length
        ? round(takers.filter((s) => s >= PASS_THRESHOLD_10).length / takers.length, 2)
        : null;

    neighbors.sort((a, b) => b.sim - a.sim);
    const top = neighbors.slice(0, cfg.k);

    if (top.length >= cfg.minNeighbors) {
        const wSum = top.reduce((a, n) => a + n.sim, 0);
        const dev = top.reduce((a, n) => a + n.sim * (n.target - n.peerMean), 0) / wSum;
        const predicted = round(clamp(myMean + dev, 0, 10), 1);
        const neighborPass = top.filter((n) => n.target >= PASS_THRESHOLD_10).length / top.length;
        return {
            method: 'knn',
            predicted,
            confidence: top.length >= 6 && mean(top.map((n) => n.common)) >= cfg.fullOverlap ? 'high' : 'medium',
            neighbors: top.length,
            neighborPassRate: round(neighborPass, 2),
            courseAvg,
            takers: takers.length,
            passRate,
        };
    }

    // Chưa đủ người giống mình: dùng trung bình của những người đã học
    if (takers.length >= 3) {
        return {
            method: 'average',
            predicted: courseAvg,
            confidence: 'low',
            neighbors: top.length,
            neighborPassRate: null,
            courseAvg,
            takers: takers.length,
            passRate,
        };
    }

    return null;
}

/**
 * Tự chấm độ chính xác của KNN: với mỗi sinh viên, giấu từng môn đã có
 * điểm rồi đoán lại (leave-one-out). So với cách đoán ngây thơ là "lấy
 * điểm trung bình môn". Con số này dùng được trong báo cáo đồ án.
 *
 * @param {Map<string, Map<string, number>>} matrix
 * @param {number} sampleStudents  giới hạn số sinh viên để chạy nhanh
 */
function evaluate(matrix, sampleStudents = 200) {
    let n = 0;
    let errKnn = 0;
    let errAvg = 0;
    let usedKnn = 0;

    const ids = [...matrix.keys()].slice(0, sampleStudents);
    for (const id of ids) {
        const mine = matrix.get(id);
        const others = new Map([...matrix].filter(([k]) => k !== id));
        for (const [course, actual] of mine) {
            const p = predictScore(mine, others, course);
            if (!p || p.courseAvg === null) continue;
            n += 1;
            errKnn += Math.abs(p.predicted - actual);
            errAvg += Math.abs(p.courseAvg - actual);
            if (p.method === 'knn') usedKnn += 1;
        }
    }
    return {
        samples: n,
        knnShare: n ? round(usedKnn / n, 2) : 0,
        maeKnn: n ? round(errKnn / n, 2) : null,
        maeCourseAvg: n ? round(errAvg / n, 2) : null,
    };
}

// ============================================================
// MỤC TIÊU XẾP LOẠI TỐT NGHIỆP
// ============================================================

/**
 * Với mỗi mức xếp loại: các môn CÒN LẠI trong chương trình phải đạt trung
 * bình bao nhiêu (thang 4) thì GPA lúc tốt nghiệp chạm mức đó.
 *
 *   (S + x·R) / (P + R) = mục tiêu
 *   S, P : tổng điểm×TC và tổng TC của các môn ĐÃ QUA
 *   R    : TC còn phải học (chưa học, đang học, hoặc trượt phải học lại)
 */
function graduationGoals(best, curriculum) {
    const program = new Map();
    for (const c of curriculum) {
        const code = upper(c.courseCode);
        if (code && !program.has(code)) program.set(code, Number(c.credits) || 0);
    }
    if (program.size === 0) return null;

    let passedCredits = 0;
    let passedSum4 = 0;
    for (const [code, b] of best) {
        if (b.score10 === null || b.score10 < PASS_THRESHOLD_10) continue;
        const credits = Number(b.credits) || program.get(code) || 0;
        passedCredits += credits;
        passedSum4 += (toPoint4(b.score10) ?? 0) * credits;
    }

    let remainingCredits = 0;
    for (const [code, credits] of program) {
        const b = best.get(code);
        if (!b || b.score10 === null || b.score10 < PASS_THRESHOLD_10) remainingCredits += credits;
    }

    const programCredits = [...program.values()].reduce((a, b) => a + b, 0);
    const currentGpa4 = passedCredits > 0 ? round(passedSum4 / passedCredits, 2) : null;

    const targets = CLASSIFICATIONS.map((cl) => {
        if (remainingCredits === 0) {
            return { ...cl, required4: null, status: currentGpa4 !== null && currentGpa4 >= cl.min ? 'reached' : 'impossible' };
        }
        const x = (cl.min * (passedCredits + remainingCredits) - passedSum4) / remainingCredits;
        const required4 = round(Math.max(0, x), 2);
        let status = 'possible';
        if (x <= 0) status = 'secured';
        else if (x > 4) status = 'impossible';
        const need = x > 0 && x <= 4 ? minScore10For(x) : null;
        return {
            ...cl,
            required4,
            status,
            minLetter: need?.letter ?? null,
            minScore10: need?.score10 ?? null,
        };
    });

    return { programCredits, passedCredits, remainingCredits, currentGpa4, targets };
}

// ============================================================
// SINH GỢI Ý
// ============================================================

/**
 * @param {Object} input
 * @param {Date}   input.now
 * @param {Array}  input.myGrades       [{courseCode, courseName, credits, semester, score10}]
 * @param {Map}    input.peers          sinh viên khác -> (mã môn -> điểm tốt nhất)
 * @param {Array}  input.curriculum     [{courseCode, courseName, credits, semesterKey}]
 * @param {Array}  input.attendance     [{courseCode, courseName, scheduleType, unexcused, threshold, remainingAllowed, shouldBan, totalSessions}]
 * @param {Array}  input.bans           [{courseCode, courseName, status}]
 * @param {Array}  input.invoices       [{code, semester, remaining, dueDate, status}]
 * @param {Array}  input.trainingPoints [{semester, point}]
 */
function buildRecommendations(input) {
    const now = input.now || new Date();
    const today = now.toISOString().slice(0, 10);
    const curSem = input.currentSemester || currentSemester(now);
    const nextSem = nextMainSemester(curSem);

    const myGrades = input.myGrades || [];
    const best = bestAttempts(myGrades);
    const bestRows = [...best.values()];
    const cumulative = weightedGPA(bestRows);
    const series = semesterSeries(myGrades);
    const curriculum = input.curriculum || [];

    const suggestions = [];
    const add = (s) => suggestions.push(s);

    // ---------- 1. Cấm thi và điểm danh (học kỳ hiện tại) ----------
    const bannedCodes = new Set();
    for (const b of input.bans || []) {
        if (b.status !== 'approved' && b.status !== 'pending') continue;
        bannedCodes.add(upper(b.courseCode));
        add({
            id: `ban-${b.courseCode}`,
            type: 'attendance',
            priority: 'high',
            icon: 'ban-outline',
            title: b.status === 'approved' ? `Bị cấm thi môn ${b.courseName}` : `Đang bị đề nghị cấm thi môn ${b.courseName}`,
            detail:
                b.status === 'approved'
                    ? 'Môn này sẽ phải đăng ký học lại. Liên hệ phòng đào tạo nếu bạn có minh chứng vắng có phép.'
                    : 'Giảng viên đã đề nghị cấm thi vì vắng quá số buổi. Nộp đơn kèm minh chứng ngay nếu có lý do chính đáng.',
            action: { label: 'Xem điểm danh', href: '/tabs/AttendanceScreen' },
        });
    }

    for (const a of input.attendance || []) {
        if (bannedCodes.has(upper(a.courseCode))) continue;
        const kind = a.scheduleType === 'practice' ? 'thực hành' : 'lý thuyết';
        if (a.shouldBan) {
            add({
                id: `att-over-${a.courseCode}-${a.scheduleType}`,
                type: 'attendance',
                priority: 'high',
                icon: 'alert-circle-outline',
                title: `Đã vắng quá số buổi môn ${a.courseName}`,
                detail: `Bạn vắng không phép ${a.unexcused} buổi ${kind}, vượt mức cho phép. Gặp giảng viên ngay để tránh bị cấm thi.`,
                action: { label: 'Xem điểm danh', href: '/tabs/AttendanceScreen' },
            });
        } else if (a.unexcused > 0 && a.remainingAllowed <= 1) {
            add({
                id: `att-edge-${a.courseCode}-${a.scheduleType}`,
                type: 'attendance',
                priority: 'high',
                icon: 'warning-outline',
                title: `Vắng thêm 1 buổi ${kind} là bị cấm thi`,
                detail: `Môn ${a.courseName}: đã vắng không phép ${a.unexcused}/${a.totalSessions} buổi. Nếu buộc phải nghỉ, hãy xin phép trước.`,
                action: { label: 'Xem điểm danh', href: '/tabs/AttendanceScreen' },
            });
        }
    }

    // ---------- 2. Học phí ----------
    for (const inv of input.invoices || []) {
        if (!inv || inv.status === 'cancelled' || !(inv.remaining > 0)) continue;
        const left = inv.dueDate ? daysBetween(today, inv.dueDate) : null;
        if (left !== null && left < 0) {
            add({
                id: `fee-overdue-${inv.code || inv.semester}`,
                type: 'tuition',
                priority: 'high',
                icon: 'card-outline',
                title: `Học phí ${inv.semester} đã quá hạn ${-left} ngày`,
                detail: `Còn nợ ${inv.remaining.toLocaleString('vi-VN')}đ. Nợ học phí có thể ảnh hưởng tới việc đăng ký học phần và dự thi.`,
                action: { label: 'Đóng học phí', href: '/tabs/TuitionScreen' },
            });
        } else if (left !== null && left <= TUITION_SOON_DAYS) {
            add({
                id: `fee-soon-${inv.code || inv.semester}`,
                type: 'tuition',
                priority: 'medium',
                icon: 'card-outline',
                title: left === 0 ? `Hôm nay là hạn đóng học phí ${inv.semester}` : `Còn ${left} ngày đến hạn đóng học phí`,
                detail: `${inv.semester}: còn ${inv.remaining.toLocaleString('vi-VN')}đ. Có thể đóng từng phần.`,
                action: { label: 'Đóng học phí', href: '/tabs/TuitionScreen' },
            });
        }
    }

    // ---------- 3. Tình trạng học tập ----------
    if (cumulative.gpa4 !== null && cumulative.gpa4 < GRADUATION_MIN_GPA4) {
        add({
            id: 'gpa-below-graduation',
            type: 'academic',
            priority: 'high',
            icon: 'trending-down-outline',
            title: `GPA tích luỹ ${fmt(cumulative.gpa4)} — dưới mức tốt nghiệp`,
            detail: `Cần GPA tích luỹ từ ${fmt(GRADUATION_MIN_GPA4, 1)} trở lên mới được xét tốt nghiệp. Ưu tiên học lại môn trượt và cải thiện môn điểm D.`,
            action: { label: 'Xem bảng điểm', href: '/tabs/GradeScreen' },
        });
    }

    const last = series[series.length - 1];
    const prev = series[series.length - 2];
    if (last && last.gpa4 !== null && last.gpa4 < WARNING_SEMESTER_GPA4) {
        add({
            id: `sem-warning-${last.semester}`,
            type: 'academic',
            priority: 'high',
            icon: 'warning-outline',
            title: `GPA ${last.semester} chỉ ${fmt(last.gpa4)} — nguy cơ cảnh báo học vụ`,
            detail: 'Điểm trung bình học kỳ dưới 1,0 có thể bị cảnh báo học vụ. Nên gặp cố vấn học tập để lên kế hoạch.',
            action: { label: 'Xem thành tích', href: '/tabs/AchievementScreen' },
        });
    } else if (last && prev && last.gpa4 !== null && prev.gpa4 !== null) {
        const d = round(last.gpa4 - prev.gpa4, 2);
        if (d <= -0.3) {
            add({
                id: `trend-down-${last.semester}`,
                type: 'academic',
                priority: 'medium',
                icon: 'trending-down-outline',
                title: `GPA giảm ${fmt(-d)} so với học kỳ trước`,
                detail: `${prev.semester}: ${fmt(prev.gpa4)} → ${last.semester}: ${fmt(last.gpa4)}. Xem lại môn nào kéo điểm xuống trong trang Thành tích.`,
                action: { label: 'Xem thành tích', href: '/tabs/AchievementScreen' },
            });
        } else if (d >= 0.3) {
            add({
                id: `trend-up-${last.semester}`,
                type: 'praise',
                priority: 'good',
                icon: 'trending-up-outline',
                title: `GPA tăng ${fmt(d)} so với học kỳ trước`,
                detail: `${prev.semester}: ${fmt(prev.gpa4)} → ${last.semester}: ${fmt(last.gpa4)}. Giữ vững phong độ!`,
                action: { label: 'Xem thành tích', href: '/tabs/AchievementScreen' },
            });
        }
    }

    // ---------- 4. Môn trượt chưa học lại ----------
    const failed = bestRows.filter((b) => b.score10 !== null && b.score10 < PASS_THRESHOLD_10);
    if (failed.length) {
        const credits = failed.reduce((a, b) => a + (Number(b.credits) || 0), 0);
        add({
            id: 'retake-failed',
            type: 'academic',
            priority: 'high',
            icon: 'refresh-outline',
            title: `${failed.length} môn chưa đạt cần học lại (${credits} TC)`,
            detail: failed
                .slice(0, 4)
                .map((f) => `${f.courseName} (${fmt(f.score10, 1)})`)
                .join(', ') + (failed.length > 4 ? ` và ${failed.length - 4} môn khác` : '') +
                '. Đăng ký học lại sớm để không bị chậm tiến độ.',
            courses: failed.map((f) => f.courseCode),
            action: { label: 'Xem bảng điểm', href: '/tabs/GradeScreen' },
        });
    }

    // ---------- 5. Học cải thiện: môn nào nâng GPA nhiều nhất ----------
    const graded = bestRows.filter((b) => b.score10 !== null && (Number(b.credits) || 0) > 0);
    const totalCredits = graded.reduce((a, b) => a + Number(b.credits), 0);
    if (totalCredits > 0) {
        const TARGET_4 = 3.5; // giả sử học lại đạt B+ (8,0)
        const improvable = graded
            .filter((b) => b.score10 >= PASS_THRESHOLD_10 && b.score10 < IMPROVE_BELOW_10)
            .map((b) => ({
                ...b,
                gain: round((Number(b.credits) * (TARGET_4 - (toPoint4(b.score10) ?? 0))) / totalCredits, 2),
            }))
            .filter((b) => b.gain >= 0.03)
            .sort((a, b) => b.gain - a.gain)
            .slice(0, 3);

        if (improvable.length) {
            const totalGain = round(improvable.reduce((a, b) => a + b.gain, 0), 2);
            add({
                id: 'improve',
                type: 'academic',
                priority: 'low',
                icon: 'arrow-up-circle-outline',
                title: `Học cải thiện có thể tăng GPA tích luỹ +${fmt(totalGain)}`,
                detail:
                    improvable
                        .map((b) => `${b.courseName}: ${fmt(b.score10, 1)} (${toLetter(b.score10)}), +${fmt(b.gain)}`)
                        .join(' · ') + '. Tính với giả định học lại đạt 8,0 (B+).',
                courses: improvable.map((b) => b.courseCode),
                action: { label: 'Xem bảng điểm', href: '/tabs/GradeScreen' },
            });
        }
    }

    // ---------- 6. Môn theo khung bị bỏ sót ----------
    const curOrder = parseSemester(curSem);
    const isBefore = (semKey) => {
        const p = parseSemester(semKey);
        return p.year < curOrder.year || (p.year === curOrder.year && p.term < curOrder.term);
    };
    const seen = new Set();
    const missed = curriculum.filter((c) => {
        const code = upper(c.courseCode);
        if (seen.has(code)) return false;
        seen.add(code);
        return c.semesterKey && isBefore(c.semesterKey) && !best.has(code);
    });
    if (missed.length) {
        const credits = missed.reduce((a, c) => a + (Number(c.credits) || 0), 0);
        add({
            id: 'curriculum-missed',
            type: 'curriculum',
            priority: 'medium',
            icon: 'git-branch-outline',
            title: `${missed.length} môn theo khung chưa học (${credits} TC)`,
            detail:
                missed
                    .slice(0, 4)
                    .map((c) => `${c.courseName} (${c.semesterKey})`)
                    .join(', ') +
                (missed.length > 4 ? ` và ${missed.length - 4} môn khác` : '') +
                '. Đây là môn lẽ ra đã học ở các học kỳ trước.',
            courses: missed.map((c) => upper(c.courseCode)),
            action: { label: 'Xem chương trình khung', href: '/tabs/CurriculumStudentScreen' },
        });
    }

    // ---------- 7. Điểm rèn luyện ----------
    const tps = [...(input.trainingPoints || [])].sort((a, b) => compareSemesterAsc(a.semester, b.semester));
    const lastTp = tps[tps.length - 1];
    if (lastTp && lastTp.point < TRAINING_LOW) {
        add({
            id: `training-${lastTp.semester}`,
            type: 'training',
            priority: 'low',
            icon: 'ribbon-outline',
            title: `Điểm rèn luyện ${lastTp.semester}: ${lastTp.point} điểm`,
            detail: 'Dưới mức trung bình (50). Tham gia hoạt động Đoàn – Hội, tình nguyện để cải thiện; điểm rèn luyện thấp ảnh hưởng xét học bổng.',
            action: null,
        });
    }

    // ---------- 8. Dự đoán điểm các môn sắp học ----------
    const mine = new Map();
    for (const b of bestRows) if (b.score10 !== null) mine.set(b.courseCode, b.score10);

    const upcomingSeen = new Set();
    const upcoming = curriculum
        .filter((c) => {
            const code = upper(c.courseCode);
            if (upcomingSeen.has(code)) return false;
            upcomingSeen.add(code);
            const b = best.get(code);
            if (b && b.score10 !== null && b.score10 >= PASS_THRESHOLD_10) return false; // đã qua
            // Học kỳ này (đang học, chưa có điểm) và học kỳ chính kế tiếp
            return c.semesterKey === curSem || c.semesterKey === nextSem;
        })
        .sort((a, b) => compareSemesterAsc(a.semesterKey, b.semesterKey));

    const predictions = [];
    if (mine.size >= KNN.minCommon && input.peers) {
        for (const c of upcoming) {
            const code = upper(c.courseCode);
            const p = predictScore(mine, input.peers, code);
            if (!p) continue;
            predictions.push({
                courseCode: code,
                courseName: c.courseName,
                credits: Number(c.credits) || 0,
                semester: c.semesterKey,
                inProgress: best.has(code) && best.get(code).score10 === null,
                ...p,
                letter: toLetter(p.predicted),
            });
        }
    }

    const hard = predictions
        .filter((p) => p.method === 'knn' && p.predicted < HARD_PREDICTION_10)
        .sort((a, b) => a.predicted - b.predicted);
    if (hard.length) {
        add({
            id: 'hard-upcoming',
            type: 'prediction',
            priority: 'medium',
            icon: 'bulb-outline',
            title: `${hard.length} môn sắp tới có thể khó với bạn`,
            detail:
                hard
                    .slice(0, 3)
                    .map((p) => `${p.courseName} (dự đoán ≈${fmt(p.predicted, 1)})`)
                    .join(', ') +
                '. Dựa trên kết quả của các sinh viên có điểm giống bạn — nên ôn kiến thức nền và hỏi tài liệu sớm.',
            courses: hard.map((p) => p.courseCode),
            action: null,
        });
    }

    // ---------- 9. Mục tiêu tốt nghiệp ----------
    const goals = graduationGoals(best, curriculum);
    if (goals && goals.remainingCredits > 0) {
        // Mức cao nhất còn với tới được
        const reachable = goals.targets.find((t) => t.status === 'possible' && t.required4 <= 4);
        if (reachable && goals.currentGpa4 !== null && goals.currentGpa4 < reachable.min) {
            add({
                id: `goal-${reachable.key}`,
                type: 'goal',
                priority: 'low',
                icon: 'flag-outline',
                title: `Vẫn còn kịp tốt nghiệp loại ${reachable.label}`,
                detail: `${goals.remainingCredits} TC còn lại cần trung bình từ ${fmt(reachable.required4)} (thang 4)` +
                    (reachable.minLetter ? ` — tức mỗi môn khoảng ${reachable.minLetter} (${fmt(reachable.minScore10, 1)}) trở lên.` : '.'),
                action: null,
            });
        }
    }

    if (!suggestions.some((s) => s.priority === 'high' || s.priority === 'medium') && cumulative.gpa4 !== null) {
        add({
            id: 'all-good',
            type: 'praise',
            priority: 'good',
            icon: 'checkmark-done-outline',
            title: 'Mọi thứ đang ổn',
            detail: 'Không có môn trượt, không nợ học phí, điểm danh an toàn. Tiếp tục duy trì nhé!',
            action: null,
        });
    }

    suggestions.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);

    return {
        currentSemester: curSem,
        profile: {
            gpa4: cumulative.gpa4,
            gpa10: cumulative.gpa10,
            gradedCredits: cumulative.totalCredits,
            earnedCredits: cumulative.earnedCredits,
            semesters: series.map((s) => ({ semester: s.semester, gpa4: s.gpa4 })),
        },
        suggestions,
        goals,
        predictions,
    };
}

module.exports = {
    CLASSIFICATIONS,
    KNN,
    currentSemester,
    nextMainSemester,
    bestAttempts,
    predictScore,
    evaluate,
    graduationGoals,
    buildRecommendations,
};