// controllers/gradeController.js
//
// MỘT bộ hàm tính dùng chung cho mọi endpoint trong file.
// Trước đây file có hai bộ song song (calculateTotalScore/calculateGrade
// và GRADE_BANDS/courseAverage) cho ra kết quả khác nhau: điểm 8,0 ra
// 'B' ở endpoint này nhưng 'B+' ở endpoint kia.
//
// ⚠️ Thang quy đổi bên dưới PHẢI khớp constants/grading.ts của frontend.
// Lệch một mốc là cả app hiện hai con số khác nhau.

const Grade = require('../models/Grade');
const Course = require('../models/Course');
const User = require('../models/User');
const TrainingPoint = require('../models/TrainingPoint');

// ============================================================
// THANG QUY ĐỔI VÀ HÀM TÍNH — khai một lần, dùng cho tất cả
// ============================================================

/** Điểm tổng kết = 40% giữa kỳ + 60% cuối kỳ */
const MIDTERM_WEIGHT = 0.4;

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

/** Dưới mức này là không đạt, phải học lại */
const PASS_THRESHOLD_10 = 4.0;

/** Làm tròn n chữ số, tránh lỗi dấu phẩy động của JS */
const round = (v, d = 2) => {
    const f = 10 ** d;
    return Math.round((v + Number.EPSILON) * f) / f;
};

/** '8,5' -> 8.5. null nếu trống, NaN nếu không phải số. */
const parseScore = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(String(v).replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
};

const bandOf = (s) =>
    s === null || s === undefined || Number.isNaN(s)
        ? null
        : GRADE_BANDS.find((b) => s >= b.min) || GRADE_BANDS[GRADE_BANDS.length - 1];

/**
 * Điểm tổng kết môn.
 *
 * Môn KHÔNG có điểm giữa kỳ — đồ án, thực tập, môn thi một lần — thì
 * điểm cuối kỳ chính là điểm tổng kết. Nhân 0.6 vào sẽ biến 8,0 thành
 * 4,8 và đánh rớt oan cả môn.
 *
 * Chưa có điểm cuối kỳ thì chưa tính được, trả null. KHÔNG coi ô trống
 * là 0 — sinh viên sẽ thấy mình đang rớt trong khi thầy chỉ chưa nhập.
 */
const courseAverage = (midterm, final) => {
    const f = parseScore(final);
    if (f === null || Number.isNaN(f)) return null;

    const m = parseScore(midterm);
    if (m === null || Number.isNaN(m)) return round(f, 1);

    return round(m * MIDTERM_WEIGHT + f * (1 - MIDTERM_WEIGHT), 1);
};

const toPoint4 = (s) => bandOf(s)?.point4 ?? null;
const toLetter = (s) => bandOf(s)?.letter ?? null;
const isPassed = (s) => s !== null && !Number.isNaN(s) && s >= PASS_THRESHOLD_10;

/** Sắp học kỳ mới nhất trước: 'HK1 2026' */
const parseSemester = (s) => {
    const m = /^HK(\d+)\s+(\d{4})/.exec(String(s || '').trim());
    return m ? { hk: Number(m[1]), year: Number(m[2]) } : { hk: 0, year: 0 };
};

const compareSemesterDesc = (a, b) => {
    const A = parseSemester(a);
    const B = parseSemester(b);
    return B.year - A.year || B.hk - A.hk;
};

/**
 * Tổng kết một danh sách môn: điểm trung bình hệ 10, hệ 4, tín chỉ.
 * Dùng chung cho tổng kết học kỳ, bảng điểm sinh viên và GPA lớp.
 *
 * Môn chưa đủ điểm hoặc không có tín chỉ bị loại khỏi CẢ tử lẫn mẫu —
 * tính vào mẫu sẽ kéo điểm trung bình xuống oan.
 */
const summarize = (rows) => {
    let sum10 = 0;
    let sum4 = 0;
    let credits = 0;
    let earned = 0;
    let graded = 0;

    for (const r of rows) {
        const score10 = r.score10;
        const c = Number(r.credits) || 0;
        if (score10 === null || Number.isNaN(score10) || c <= 0) continue;

        sum10 += score10 * c;
        sum4 += (toPoint4(score10) ?? 0) * c;
        credits += c;
        graded += 1;
        if (isPassed(score10)) earned += c;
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

/** Chuẩn hoá một bản ghi Grade đã populate course thành dòng hiển thị */
const toCourseRow = (g) => {
    const score10 = courseAverage(g.midtermScore, g.finalScore);
    return {
        courseCode: g.course?.courseCode || '',
        courseName: g.course?.courseName || 'Môn học',
        credits: Number(g.course?.credits) || 0,
        midtermScore: g.midtermScore ?? null,
        finalScore: g.finalScore ?? null,
        score10,
        point4: toPoint4(score10),
        letter: toLetter(score10),
        passed: isPassed(score10),
    };
};

// ============================================================
// 1. [ADMIN] GET /api/grades/admin?semester=
// ============================================================
exports.getGradesBySemester = async (req, res) => {
    try {
        const { semester } = req.query;

        if (!semester) {
            return res.status(400).json({ success: false, message: 'Vui lòng cung cấp học kỳ' });
        }

        const grades = await Grade.find({ semester })
            .populate('student', 'studentId fullName class')
            .populate('course', 'courseCode courseName credits')
            .lean();

        const data = grades.map((g) => ({
            ...g,
            ...toCourseRow(g),
            // Giữ tên cũ để màn hình đang dùng không vỡ
            totalScore: courseAverage(g.midtermScore, g.finalScore),
            grade: toLetter(courseAverage(g.midtermScore, g.finalScore)),
        }));

        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 2. [ADMIN] POST /api/grades/admin — lưu điểm một sinh viên
// ============================================================
exports.updateGrade = async (req, res) => {
    try {
        const { studentCode, courseCode, semester, midtermScore, finalScore } = req.body;

        if (!studentCode || !courseCode || !semester) {
            return res.status(400).json({
                success: false,
                message: 'Thiếu studentCode, courseCode hoặc semester',
            });
        }

        const m = parseScore(midtermScore);
        const f = parseScore(finalScore);

        const bad = [m, f].some((s) => s !== null && (Number.isNaN(s) || s < 0 || s > 10));
        if (bad) {
            return res.status(400).json({
                success: false,
                message: 'Điểm phải là số từ 0 đến 10',
            });
        }

        const [student, course] = await Promise.all([
            User.findOne({ studentId: studentCode, role: 'student' }),
            Course.findOne({ courseCode }),
        ]);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: `Không tìm thấy sinh viên ${studentCode}`,
            });
        }
        if (!course) {
            return res.status(404).json({
                success: false,
                message: `Không tìm thấy môn học ${courseCode}`,
            });
        }

        const grade = await Grade.findOneAndUpdate(
            { student: student._id, course: course._id, semester },
            { $set: { midtermScore: m, finalScore: f } },
            { new: true, upsert: true, runValidators: true }
        );

        const score10 = courseAverage(m, f);

        res.json({
            success: true,
            message: 'Cập nhật điểm thành công',
            data: {
                ...grade.toObject(),
                score10,
                totalScore: score10,
                point4: toPoint4(score10),
                letter: toLetter(score10),
                grade: toLetter(score10),
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 3. [ADMIN] POST /api/grades/admin/bulk — lưu điểm cả lớp
// ============================================================
exports.updateGradesBulk = async (req, res) => {
    try {
        const { courseCode, semester, rows = [] } = req.body;

        if (!courseCode || !semester) {
            return res.status(400).json({
                success: false,
                message: 'Thiếu mã môn học hoặc học kỳ',
            });
        }
        if (!Array.isArray(rows) || rows.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Không có dòng điểm nào để lưu',
            });
        }
        if (rows.length > 200) {
            return res.status(400).json({
                success: false,
                message: 'Tối đa 200 sinh viên mỗi lần lưu',
            });
        }

        const course = await Course.findOne({ courseCode });
        if (!course) {
            return res.status(404).json({
                success: false,
                message: `Không tìm thấy môn học ${courseCode}`,
            });
        }

        // Lấy hết sinh viên trong MỘT truy vấn thay vì tìm từng người
        const codes = rows.map((r) => r.studentCode).filter(Boolean);
        const students = await User.find({ studentId: { $in: codes }, role: 'student' })
            .select('_id studentId fullName')
            .lean();
        const byCode = new Map(students.map((s) => [s.studentId, s]));

        const ops = [];
        const failed = [];

        for (const row of rows) {
            const student = byCode.get(row.studentCode);
            if (!student) {
                failed.push({
                    studentCode: row.studentCode,
                    reason: 'Không tìm thấy sinh viên',
                });
                continue;
            }

            const m = parseScore(row.midtermScore);
            const f = parseScore(row.finalScore);

            const bad = [m, f].some((s) => s !== null && (Number.isNaN(s) || s < 0 || s > 10));
            if (bad) {
                failed.push({
                    studentCode: row.studentCode,
                    reason: `${student.fullName}: điểm phải là số từ 0 đến 10`,
                });
                continue;
            }

            ops.push({
                updateOne: {
                    filter: { student: student._id, course: course._id, semester },
                    update: { $set: { midtermScore: m, finalScore: f } },
                    upsert: true,
                },
            });
        }

        let savedCount = 0;
        if (ops.length > 0) {
            const result = await Grade.bulkWrite(ops, { ordered: false });
            savedCount = (result.upsertedCount || 0) + (result.modifiedCount || 0);
        }

        res.json({
            success: true,
            message:
                failed.length > 0
                    ? `Đã lưu ${ops.length} dòng, ${failed.length} dòng bị bỏ qua`
                    : `Đã lưu điểm cho ${ops.length} sinh viên`,
            requested: rows.length,
            accepted: ops.length,
            savedCount,
            failed,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 4. [ADMIN] GET /api/grades/summary?semester=&targetClass=
//    Tổng kết học kỳ của cả lớp, kèm điểm rèn luyện
// ============================================================
exports.getSemesterSummary = async (req, res) => {
    try {
        const { semester, targetClass, facultyId, departmentId } = req.query;

        if (!semester) {
            return res.status(400).json({ success: false, message: 'Thiếu học kỳ' });
        }

        const studentFilter = { role: 'student' };
        if (targetClass) studentFilter.class = targetClass;
        if (facultyId) studentFilter.facultyId = facultyId;
        if (departmentId) studentFilter.departmentId = departmentId;

        const students = await User.find(studentFilter)
            .select('_id fullName studentId class')
            .sort({ studentId: 1 })
            .lean();

        if (students.length === 0) {
            return res.json({ success: true, count: 0, data: [] });
        }

        const studentIds = students.map((s) => s._id);

        const [grades, conducts] = await Promise.all([
            Grade.find({ semester, student: { $in: studentIds } })
                .populate('course', 'courseCode courseName credits')
                .lean(),
            // Điểm rèn luyện ở collection riêng, tra theo (sinh viên, học kỳ)
            TrainingPoint.find({ semester, studentId: { $in: studentIds } }).lean(),
        ]);

        const byStudent = new Map();
        for (const g of grades) {
            const key = String(g.student);
            if (!byStudent.has(key)) byStudent.set(key, []);
            byStudent.get(key).push(g);
        }

        const conductByStudent = new Map(conducts.map((c) => [String(c.studentId), c]));

        const data = students.map((s) => {
            const courses = (byStudent.get(String(s._id)) || []).map(toCourseRow);
            const conduct = conductByStudent.get(String(s._id));

            return {
                studentId: s._id,
                studentCode: s.studentId,
                fullName: s.fullName,
                class: s.class,
                ...summarize(courses),
                trainingPoint: conduct?.point ?? null,
                conductNote: conduct?.note || '',
                courses,
            };
        });

        res.json({ success: true, count: data.length, semester, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 5. [SINH VIÊN] GET /api/grades/my-transcript
//    Toàn bộ kết quả học tập trong một lần gọi
// ============================================================
exports.getMyTranscript = async (req, res) => {
    try {
        const me = await User.findById(req.user._id || req.user.id)
            .select('_id fullName studentId class cohort requiredCredits')
            .lean();

        if (!me) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy tài khoản' });
        }

        const [grades, conducts] = await Promise.all([
            Grade.find({ student: me._id })
                .populate('course', 'courseCode courseName credits')
                .lean(),
            TrainingPoint.find({ studentId: me._id }).lean(),
        ]);

        const conductBySemester = new Map(conducts.map((c) => [c.semester, c]));

        const bySemester = new Map();
        for (const g of grades) {
            if (!bySemester.has(g.semester)) bySemester.set(g.semester, []);
            bySemester.get(g.semester).push(g);
        }

        // Học kỳ chỉ có điểm rèn luyện, chưa có điểm môn nào, vẫn phải hiện
        for (const c of conducts) {
            if (!bySemester.has(c.semester)) bySemester.set(c.semester, []);
        }

        const allCourses = [];

        const semesters = Array.from(bySemester.keys())
            .sort(compareSemesterDesc)
            .map((semester) => {
                const courses = bySemester
                    .get(semester)
                    .map(toCourseRow)
                    .sort((a, b) => a.courseName.localeCompare(b.courseName, 'vi'));

                allCourses.push(...courses);
                const conduct = conductBySemester.get(semester);

                return {
                    semester,
                    courses,
                    ...summarize(courses),
                    trainingPoint: conduct?.point ?? null,
                    conductNote: conduct?.note || '',
                };
            });

        // Điểm tích lũy tính trên TOÀN BỘ môn, không phải trung bình của
        // các GPA học kỳ — hai cách cho ra số khác nhau khi số tín chỉ
        // mỗi kỳ chênh lệch
        const cumulative = summarize(allCourses);

        res.json({
            success: true,
            data: {
                profile: {
                    fullName: me.fullName,
                    studentCode: me.studentId,
                    class: me.class,
                    cohort: me.cohort || null,
                    requiredCredits: me.requiredCredits || null,
                },
                cumulative: { ...cumulative, semesterCount: semesters.length },
                semesters,
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 6. [SINH VIÊN] GET /api/grades/student/me?semester=
// ============================================================
exports.getMyGrades = async (req, res) => {
    try {
        const { semester } = req.query;

        const filter = { student: req.user._id || req.user.id };
        if (semester) filter.semester = semester;

        const grades = await Grade.find(filter)
            .populate('course', 'courseCode courseName credits')
            .lean();

        const data = grades.map((g) => {
            const row = toCourseRow(g);
            return {
                ...g,
                ...row,
                totalScore: row.score10,
                grade: row.letter,
                status: row.score10 !== null ? 'completed' : 'in-progress',
            };
        });

        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 7. [SINH VIÊN] GET /api/grades/student/gpa?semester=
// ============================================================
exports.getMyGPA = async (req, res) => {
    try {
        const { semester } = req.query;

        const filter = { student: req.user._id || req.user.id };
        if (semester) filter.semester = semester;

        const grades = await Grade.find(filter).populate('course', 'credits').lean();
        const summary = summarize(grades.map(toCourseRow));

        res.json({
            success: true,
            data: {
                ...summary,
                // Tên cũ, giữ cho màn hình đang dùng không vỡ
                gpa: summary.gpa10 ?? 0,
                courses: summary.gradedCount,
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 8. GET /api/grades/class/average?semester=
//    Điểm trung bình của từng môn trong học kỳ
// ============================================================
exports.getClassAverage = async (req, res) => {
    try {
        const { semester, targetClass } = req.query;

        if (!semester) {
            return res.status(400).json({ success: false, message: 'Thiếu học kỳ' });
        }

        const filter = { semester };

        // Giới hạn trong một lớp nếu có yêu cầu — không thì đang lấy
        // điểm trung bình của TOÀN TRƯỜNG, không phải của lớp
        if (targetClass) {
            const ids = await User.find({ role: 'student', class: targetClass })
                .select('_id')
                .lean();
            filter.student = { $in: ids.map((s) => s._id) };
        }

        const grades = await Grade.find(filter).populate('course', 'courseCode courseName credits').lean();

        const byCourse = new Map();

        for (const g of grades) {
            const code = g.course?.courseCode;
            const score10 = courseAverage(g.midtermScore, g.finalScore);
            if (!code || score10 === null) continue;

            if (!byCourse.has(code)) {
                byCourse.set(code, {
                    courseCode: code,
                    courseName: g.course?.courseName || '',
                    credits: Number(g.course?.credits) || 0,
                    scores: [],
                });
            }
            byCourse.get(code).scores.push(score10);
        }

        const data = Array.from(byCourse.values()).map((c) => {
            const n = c.scores.length;
            const sum = c.scores.reduce((a, b) => a + b, 0);
            const passed = c.scores.filter(isPassed).length;

            return {
                courseCode: c.courseCode,
                courseName: c.courseName,
                credits: c.credits,
                studentCount: n,
                averageScore: round(sum / n, 2),
                minScore: round(Math.min(...c.scores), 2),
                maxScore: round(Math.max(...c.scores), 2),
                passedCount: passed,
                passRate: round(passed / n, 4),
            };
        });

        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// 9. GET /api/grades/class/gpa-summary?semester=&targetClass=
//    Xếp hạng GPA trong lớp
// ============================================================
exports.getClassGPASummary = async (req, res) => {
    try {
        const { semester, targetClass } = req.query;

        if (!semester) {
            return res.status(400).json({ success: false, message: 'Thiếu học kỳ' });
        }

        const filter = { semester };

        if (targetClass) {
            const ids = await User.find({ role: 'student', class: targetClass })
                .select('_id')
                .lean();
            filter.student = { $in: ids.map((s) => s._id) };
        }

        const grades = await Grade.find(filter)
            .populate('course', 'credits')
            .populate('student', 'studentId fullName class')
            .lean();

        const byStudent = new Map();
        for (const g of grades) {
            const key = String(g.student?._id || g.student);
            if (!key || key === 'undefined') continue;
            if (!byStudent.has(key)) {
                byStudent.set(key, { student: g.student, rows: [] });
            }
            byStudent.get(key).rows.push(g);
        }

        const students = Array.from(byStudent.values())
            .map(({ student, rows }) => {
                const summary = summarize(rows.map(toCourseRow));
                return {
                    studentId: student?.studentId || '',
                    fullName: student?.fullName || '',
                    class: student?.class || '',
                    ...summary,
                    gpa: summary.gpa10 ?? 0,
                    courses: summary.gradedCount,
                };
            })
            // Xếp hạng theo hệ 4, vì đó mới là thang xét học lực
            .sort((a, b) => (b.gpa4 ?? 0) - (a.gpa4 ?? 0));

        students.forEach((s, i) => {
            s.rank = i + 1;
        });

        const withGpa = students.filter((s) => s.gpa4 !== null);
        const classAverage4 =
            withGpa.length > 0
                ? round(withGpa.reduce((a, s) => a + s.gpa4, 0) / withGpa.length, 2)
                : null;
        const classAverage10 =
            withGpa.length > 0
                ? round(withGpa.reduce((a, s) => a + (s.gpa10 ?? 0), 0) / withGpa.length, 2)
                : null;

        res.json({
            success: true,
            data: {
                classAverageGPA: classAverage10,
                classAverageGPA4: classAverage4,
                totalStudents: students.length,
                students,
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

