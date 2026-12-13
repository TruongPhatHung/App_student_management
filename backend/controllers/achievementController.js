// controllers/achievementController.js
//
// Thành tích học tập của sinh viên: điểm của mình đặt cạnh mặt bằng lớp.
//
// Mọi phép tính làm ở SERVER. Gửi cả bảng điểm của 40 bạn cùng lớp về
// máy sinh viên để máy tự tính là vừa lộ điểm người khác, vừa tốn băng
// thông, vừa dễ lệch giữa các màn.
//
// Máy sinh viên CHỈ nhận: điểm của chính mình, số trung bình của lớp,
// và thứ hạng. Không bao giờ nhận tên hay điểm của bạn cùng lớp.

const Grade = require('../models/Grade');
const User = require('../models/User');
const {
    round,
    courseAverage,
    toPoint4,
    toLetter,
    weightedGPA,
    compareSemesterAsc,
} = require('../utils/gradeScale');

const fail = (res, code, message) => res.status(code).json({ success: false, message });

/** Trung bình cộng đơn giản, bỏ qua giá trị rỗng */
const mean = (arr) => {
    const nums = arr.filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
    if (nums.length === 0) return null;
    return round(nums.reduce((a, b) => a + b, 0) / nums.length, 2);
};

/**
 * Thứ hạng của tôi trong một mảng điểm (cao hơn = hạng tốt hơn).
 * Đồng hạng thì cùng số: 9, 8, 8, 7 -> hạng 1, 2, 2, 4.
 */
const rankOf = (values, mine) => {
    if (mine === null || mine === undefined) return null;
    const better = values.filter((v) => v !== null && v > mine).length;
    return better + 1;
};

// ============================================================
// GET /api/achievements/me?semester=HK1%202026
// ============================================================
exports.getMyAchievement = async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;

        const me = await User.findById(userId).select('fullName studentId class').lean();
        if (!me) return fail(res, 404, 'Không tìm thấy hồ sơ sinh viên');

        if (!me.class) {
            return fail(
                res,
                400,
                'Hồ sơ của bạn chưa được xếp lớp nên chưa so sánh được. Liên hệ phòng đào tạo.'
            );
        }

        // ---- Toàn bộ sinh viên cùng lớp, kể cả mình ----
        const classmates = await User.find({ role: 'student', class: me.class })
            .select('_id')
            .lean();
        const classIds = classmates.map((c) => c._id);

        // ---- Điểm của CẢ LỚP, chỉ dùng để tính trung bình ----
        const grades = await Grade.find({ student: { $in: classIds } })
            .populate('course', 'courseCode courseName credits')
            .lean();

        // Gom: semester -> studentId -> [rows]
        const bySemester = new Map();

        for (const g of grades) {
            const sem = g.semester || 'Chưa rõ';
            const sid = String(g.student);
            const score10 = courseAverage(g.midtermScore, g.finalScore);

            if (!bySemester.has(sem)) bySemester.set(sem, new Map());
            const students = bySemester.get(sem);
            if (!students.has(sid)) students.set(sid, []);

            students.get(sid).push({
                courseCode: g.course?.courseCode || '',
                courseName: g.course?.courseName || '',
                credits: Number(g.course?.credits) || 0,
                score10,
            });
        }

        const meId = String(userId);

        // ---- Từng học kỳ ----
        const semesters = [...bySemester.keys()]
            .sort(compareSemesterAsc)
            .map((sem) => {
                const students = bySemester.get(sem);

                // GPA của từng người trong lớp ở học kỳ này
                const gpaList = [];
                let myGPA = null;

                for (const [sid, rows] of students.entries()) {
                    const s = weightedGPA(rows);
                    if (s.gpa4 === null) continue;
                    gpaList.push({ sid, gpa4: s.gpa4, gpa10: s.gpa10 });
                    if (sid === meId) myGPA = s;
                }

                const all4 = gpaList.map((g) => g.gpa4);
                const all10 = gpaList.map((g) => g.gpa10);

                return {
                    semester: sem,
                    myGpa4: myGPA?.gpa4 ?? null,
                    myGpa10: myGPA?.gpa10 ?? null,
                    myCredits: myGPA?.totalCredits ?? 0,
                    myEarnedCredits: myGPA?.earnedCredits ?? 0,
                    classGpa4: mean(all4),
                    classGpa10: mean(all10),
                    classBest4: all4.length ? Math.max(...all4) : null,
                    classSize: gpaList.length,
                    rank: rankOf(all4, myGPA?.gpa4 ?? null),
                };
            })
            // Học kỳ mà mình chưa có điểm thì không đưa vào biểu đồ
            .filter((s) => s.myGpa4 !== null);

        // ---- Học kỳ đang xem: chi tiết từng môn ----
        const picked =
            req.query.semester && bySemester.has(req.query.semester)
                ? req.query.semester
                : semesters.length
                    ? semesters[semesters.length - 1].semester
                    : null;

        let courses = [];

        if (picked) {
            const students = bySemester.get(picked);
            const myRows = students.get(meId) || [];

            // Gom điểm cả lớp theo mã môn
            const byCourse = new Map();
            for (const rows of students.values()) {
                for (const r of rows) {
                    if (r.score10 === null) continue;
                    if (!byCourse.has(r.courseCode)) byCourse.set(r.courseCode, []);
                    byCourse.get(r.courseCode).push(r.score10);
                }
            }

            courses = myRows.map((r) => {
                const all = byCourse.get(r.courseCode) || [];
                return {
                    courseCode: r.courseCode,
                    courseName: r.courseName,
                    credits: r.credits,
                    myScore10: r.score10,
                    point4: toPoint4(r.score10),
                    letter: toLetter(r.score10),
                    classAvg10: mean(all),
                    classBest10: all.length ? Math.max(...all) : null,
                    classSize: all.length,
                    rank: rankOf(all, r.score10),
                };
            });
        }

        // ---- Tích luỹ toàn khoá ----
        const myAllRows = [];
        for (const students of bySemester.values()) {
            for (const r of students.get(meId) || []) myAllRows.push(r);
        }
        const myCumulative = weightedGPA(myAllRows);

        // GPA tích luỹ của từng bạn, để xếp hạng toàn khoá
        const cumulativeByStudent = new Map();
        for (const students of bySemester.values()) {
            for (const [sid, rows] of students.entries()) {
                if (!cumulativeByStudent.has(sid)) cumulativeByStudent.set(sid, []);
                cumulativeByStudent.get(sid).push(...rows);
            }
        }
        const cumList = [...cumulativeByStudent.values()]
            .map((rows) => weightedGPA(rows).gpa4)
            .filter((v) => v !== null);

        res.json({
            success: true,
            data: {
                student: {
                    fullName: me.fullName,
                    studentCode: me.studentId,
                    class: me.class,
                },
                selectedSemester: picked,
                semesters,
                courses,
                cumulative: {
                    ...myCumulative,
                    classGpa4: mean(cumList),
                    classBest4: cumList.length ? Math.max(...cumList) : null,
                    classSize: cumList.length,
                    rank: rankOf(cumList, myCumulative.gpa4),
                },
            },
        });
    } catch (error) {
        console.error('Lỗi tính thành tích:', error);
        res.status(500).json({ success: false, message: 'Không thể tải thành tích học tập' });
    }
};