// controllers/recommendationController.js — Gợi ý thông minh cho sinh viên
//
// Controller chỉ GOM DỮ LIỆU rồi giao cho utils/recommendEngine.js xử lý.
// Mỗi nguồn dữ liệu (điểm danh, học phí, rèn luyện...) lấy riêng và được
// bọc lại: một nguồn lỗi hay chưa cài thì bỏ qua nguồn đó, các gợi ý khác
// vẫn hiện.
//
// Quyền riêng tư: dự đoán điểm dùng điểm của sinh viên khác cùng ngành,
// nhưng máy sinh viên chỉ nhận con số tổng hợp (điểm dự đoán, số người
// tham chiếu) — không bao giờ nhận tên hay điểm của ai.

const Grade = require('../models/Grade');
const Course = require('../models/Course');
const User = require('../models/User');
const Curriculum = require('../models/Curriculum');
const { courseAverage } = require('../utils/gradeScale');
const engine = require('../utils/recommendEngine');

/** Model nào chưa có trong dự án thì trả về null thay vì làm sập server */
const optional = (path) => {
    try {
        return require(path);
    } catch (e) {
        if (e.code === 'MODULE_NOT_FOUND') return null;
        throw e;
    }
};
const TuitionInvoice = optional('../models/TuitionInvoice');
const TrainingPoint = optional('../models/TrainingPoint');
const ExamBan = optional('../models/ExamBan');
const Schedule = optional('../models/Schedule');
const Attendance = optional('../models/Attendance');
const attendanceRules = optional('../constants/attendance');

const fail = (res, code, message) => res.status(code).json({ success: false, message });

/** Chạy một nguồn dữ liệu; lỗi thì ghi log và dùng giá trị mặc định */
async function safe(label, fn, fallback) {
    try {
        return await fn();
    } catch (error) {
        console.error(`[Gợi ý] Bỏ qua nguồn "${label}":`, error.message);
        return fallback;
    }
}

const upper = (s) => String(s || '').trim().toUpperCase();

/** 'HK1' + '2025-2026' -> 'HK1 2025' (tự tính, không dựa vào virtual khi lean) */
const semesterKeyOf = (c) => {
    const y = String(c.academicYear || '').split('-')[0].trim();
    return /^\d{4}$/.test(y) ? `${c.semester} ${y}` : c.semester;
};

// ============================================================
// MA TRẬN ĐIỂM CỦA NGÀNH — có bộ nhớ đệm
// ============================================================
//
// Ma trận: sinh viên -> (mã môn -> điểm tốt nhất). Cả ngành dùng chung
// một ma trận, nên lưu tạm 10 phút thay vì đọc lại hàng chục nghìn dòng
// điểm mỗi lần một sinh viên mở trang.

const CACHE_MS = 10 * 60 * 1000;
const matrixCache = new Map(); // key -> { at, matrix }

async function courseCodeMap(ids) {
    const courses = await Course.find({ _id: { $in: ids } }).select('courseCode').lean();
    return new Map(courses.map((c) => [String(c._id), upper(c.courseCode)]));
}

async function peerMatrix(scopeFilter, cacheKey) {
    const hit = matrixCache.get(cacheKey);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.matrix;

    const students = await User.find({ role: 'student', ...scopeFilter }).select('_id').lean();
    const grades = await Grade.find({ student: { $in: students.map((s) => s._id) } })
        .select('student course midtermScore finalScore')
        .lean();

    const codes = await courseCodeMap([...new Set(grades.map((g) => String(g.course)))]);

    const matrix = new Map();
    for (const g of grades) {
        const code = codes.get(String(g.course));
        const score = courseAverage(g.midtermScore, g.finalScore);
        if (!code || score === null) continue;
        const sid = String(g.student);
        if (!matrix.has(sid)) matrix.set(sid, new Map());
        const row = matrix.get(sid);
        // Học lại nhiều lần: giữ lần cao nhất
        if (!row.has(code) || score > row.get(code)) row.set(code, score);
    }

    matrixCache.set(cacheKey, { at: Date.now(), matrix });
    return matrix;
}

// ============================================================
// TỪNG NGUỒN DỮ LIỆU
// ============================================================

async function loadMyGrades(userId) {
    const grades = await Grade.find({ student: userId })
        .populate('course', 'courseCode courseName credits')
        .lean();
    return grades
        .filter((g) => g.course)
        .map((g) => ({
            courseCode: upper(g.course.courseCode),
            courseName: g.course.courseName,
            credits: Number(g.course.credits) || 0,
            semester: g.semester || '',
            score10: courseAverage(g.midtermScore, g.finalScore),
        }));
}

async function loadCurriculum(me) {
    const filter = me.departmentId
        ? { departmentId: me.departmentId }
        : me.facultyId
            ? { facultyId: me.facultyId }
            : null;
    if (!filter) return [];
    const rows = await Curriculum.find(filter)
        .select('courseCode courseName credits semester academicYear')
        .lean();
    return rows.map((c) => ({
        courseCode: upper(c.courseCode),
        courseName: c.courseName,
        credits: Number(c.credits) || 0,
        semesterKey: semesterKeyOf(c),
    }));
}

/**
 * Điểm danh học kỳ hiện tại, gộp theo môn + loại buổi (lý thuyết / thực
 * hành) — giống cách tính khi giảng viên đề nghị cấm thi.
 */
async function loadAttendance(me, userId, semester) {
    if (!Attendance || !attendanceRules || !me.class) return [];
    const { AttendanceSession, AttendanceRecord } = Attendance;

    const sessions = await AttendanceSession.find({
        targetClass: me.class,
        semester,
        status: 'closed',
        scheduleType: { $ne: 'exam' },
    })
        .select('_id scheduleId courseId scheduleType')
        .lean();
    if (!sessions.length) return [];

    // Lịch thực hành chia nhóm: chỉ tính buổi của nhóm mình
    let allowed = null;
    if (Schedule) {
        const ids = [...new Set(sessions.map((s) => String(s.scheduleId)))];
        const schedules = await Schedule.find({ _id: { $in: ids } }).select('targetGroup studentIds').lean();
        const me_ = String(userId);
        allowed = new Set(
            schedules
                .filter(
                    (s) =>
                        !s.targetGroup ||
                        s.targetGroup === 'all' ||
                        (s.studentIds || []).some((id) => String(id) === me_)
                )
                .map((s) => String(s._id))
        );
    }

    const records = await AttendanceRecord.find({ studentId: userId, semester }).select('sessionId status').lean();
    const recBySession = new Map(records.map((r) => [String(r.sessionId), r]));

    const groups = new Map();
    for (const s of sessions) {
        if (allowed && !allowed.has(String(s.scheduleId))) continue;
        const key = `${s.courseId}|${s.scheduleType}`;
        if (!groups.has(key)) groups.set(key, { courseId: s.courseId, type: s.scheduleType, total: 0, records: [] });
        const g = groups.get(key);
        g.total += 1;
        const r = recBySession.get(String(s._id));
        if (r) g.records.push(r);
    }
    if (!groups.size) return [];

    const courses = await Course.find({ _id: { $in: [...groups.values()].map((g) => g.courseId) } })
        .select('courseCode courseName')
        .lean();
    const courseById = new Map(courses.map((c) => [String(c._id), c]));

    return [...groups.values()].map((g) => {
        const c = courseById.get(String(g.courseId)) || {};
        const sum = attendanceRules.summarizeAttendance({
            totalSessions: g.total,
            records: g.records,
            scheduleType: g.type,
        });
        return {
            courseCode: upper(c.courseCode),
            courseName: c.courseName || 'Môn học',
            scheduleType: g.type,
            totalSessions: sum.totalSessions,
            unexcused: sum.unexcused,
            threshold: sum.threshold,
            remainingAllowed: sum.remainingAllowed,
            shouldBan: sum.shouldBan,
        };
    });
}

async function loadBans(userId, semester) {
    if (!ExamBan) return [];
    const bans = await ExamBan.find({ studentId: userId, semester, status: { $in: ['pending', 'approved'] } })
        .populate('courseId', 'courseCode courseName')
        .lean();
    return bans.map((b) => ({
        courseCode: upper(b.courseId?.courseCode),
        courseName: b.courseId?.courseName || 'Môn học',
        status: b.status,
    }));
}

async function loadInvoices(userId) {
    if (!TuitionInvoice) return [];
    const rows = await TuitionInvoice.find({ studentId: userId, status: { $in: ['unpaid', 'partial'] } })
        .select('code semester total paidAmount dueDate status')
        .lean();
    return rows.map((r) => ({
        code: r.code,
        semester: r.semester,
        remaining: Math.max(0, (r.total || 0) - (r.paidAmount || 0)),
        dueDate: r.dueDate,
        status: r.status,
    }));
}

async function loadTraining(userId) {
    if (!TrainingPoint) return [];
    const rows = await TrainingPoint.find({ studentId: userId }).select('semester point').lean();
    return rows.map((r) => ({ semester: r.semester, point: r.point }));
}

// ============================================================
// GET /api/recommendations/me
// ============================================================
exports.getMine = async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const me = await User.findById(userId).select('departmentId facultyId class role').lean();
        if (!me) return fail(res, 404, 'Không tìm thấy hồ sơ');
        if (me.role !== 'student') return fail(res, 403, 'Chức năng dành cho sinh viên');

        const now = new Date();
        const semester = engine.currentSemester(now);

        // Phạm vi so sánh: cùng ngành; chưa xếp ngành thì cùng lớp
        const scope = me.departmentId
            ? { filter: { departmentId: me.departmentId }, key: `dept:${me.departmentId}` }
            : me.class
                ? { filter: { class: me.class }, key: `class:${me.class}` }
                : null;

        const [myGrades, curriculum, attendance, bans, invoices, trainingPoints, matrix] = await Promise.all([
            loadMyGrades(userId),
            safe('chương trình khung', () => loadCurriculum(me), []),
            safe('điểm danh', () => loadAttendance(me, userId, semester), []),
            safe('cấm thi', () => loadBans(userId, semester), []),
            safe('học phí', () => loadInvoices(userId), []),
            safe('rèn luyện', () => loadTraining(userId), []),
            scope ? safe('ma trận điểm', () => peerMatrix(scope.filter, scope.key), new Map()) : new Map(),
        ]);

        // Bỏ chính mình khỏi danh sách tham chiếu
        const peers = new Map(matrix);
        peers.delete(String(userId));

        const result = engine.buildRecommendations({
            now,
            currentSemester: semester,
            myGrades,
            peers,
            curriculum,
            attendance,
            bans,
            invoices,
            trainingPoints,
        });

        res.json({ success: true, data: { ...result, peerCount: peers.size } });
    } catch (error) {
        console.error('Lỗi tạo gợi ý:', error);
        fail(res, 500, 'Không tạo được gợi ý');
    }
};

// ============================================================
// GET /api/recommendations/evaluate?departmentId=   (admin)
// Đo độ chính xác của dự đoán điểm — số liệu cho báo cáo đồ án
// ============================================================
exports.evaluate = async (req, res) => {
    try {
        const departmentId = req.query.departmentId;
        const filter = departmentId ? { departmentId } : {};
        const matrix = await peerMatrix(filter, `eval:${departmentId || 'all'}`);
        const result = engine.evaluate(matrix, Math.min(500, Number(req.query.sample) || 200));
        res.json({
            success: true,
            data: {
                students: matrix.size,
                ...result,
                note:
                    'MAE = sai số tuyệt đối trung bình (thang 10). So sánh dự đoán KNN với cách đoán bằng điểm trung bình môn; MAE càng nhỏ càng chính xác.',
            },
        });
    } catch (error) {
        console.error('Lỗi đánh giá dự đoán:', error);
        fail(res, 500, 'Không đánh giá được');
    }
};