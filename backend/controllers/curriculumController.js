// controllers/curriculumController.js
//
// Tách từ routes/curriculumRoutes.js. File route giờ chỉ còn khai báo
// đường dẫn và quyền, mọi xử lý nằm ở đây.

const Curriculum = require('../models/Curriculum');
const Course = require('../models/Course');
const Faculty = require('../models/Faculty');
const Department = require('../models/Department');
const Grade = require('../models/Grade');
const User = require('../models/User');

// ============================================================
// DÙNG CHUNG
// ============================================================

const POPULATE = [
    { path: 'courseId', select: 'courseCode courseName credits' },
    { path: 'facultyId', select: 'name code' },
    { path: 'departmentId', select: 'name code' },
    { path: 'createdBy', select: 'username fullName' },
    { path: 'updatedBy', select: 'username fullName' },
];

/** Dựng bộ lọc từ query, dùng chung cho danh sách và thống kê */
const buildFilter = (q = {}) => {
    const f = {};
    if (q.programCode) f.programCode = { $regex: q.programCode, $options: 'i' };
    if (q.facultyId) f.facultyId = q.facultyId;
    if (q.departmentId) f.departmentId = q.departmentId;
    if (q.semester) f.semester = q.semester;
    if (q.academicYear) f.academicYear = q.academicYear;
    if (q.courseCode) f.courseCode = { $regex: q.courseCode, $options: 'i' };
    if (q.courseName) f.courseName = { $regex: q.courseName, $options: 'i' };
    return f;
};

const fail = (res, code, message) => res.status(code).json({ success: false, message });

const serverError = (res, error, message) => {
    console.error(message, error);
    return res.status(500).json({ success: false, message });
};

// ---- Quy đổi điểm, PHẢI khớp constants/grading.ts ----
// (dùng để suy ra môn nào sinh viên đã qua)

const MIDTERM_WEIGHT = 0.4;
const PASS_THRESHOLD_10 = 4.0;

const courseAverage = (m, f) => {
    const fn = Number(f);
    if (f === null || f === undefined || !Number.isFinite(fn)) return null;
    const mn = Number(m);
    if (m === null || m === undefined || !Number.isFinite(mn)) return Math.round(fn * 10) / 10;
    return Math.round((mn * MIDTERM_WEIGHT + fn * (1 - MIDTERM_WEIGHT)) * 10) / 10;
};

// ============================================================
// 1. GET /api/curriculum — danh sách
// ============================================================
exports.getAll = async (req, res) => {
    try {
        const frameworks = await Curriculum.find(buildFilter(req.query))
            .populate(POPULATE)
            .sort({ academicYear: 1, semester: 1, courseCode: 1 })
            .lean({ virtuals: true });

        res.json({ success: true, data: frameworks, total: frameworks.length });
    } catch (error) {
        serverError(res, error, 'Không thể tải danh sách chương trình khung');
    }
};

// ============================================================
// 2. GET /api/curriculum/stats/summary — thống kê
// ============================================================
// Nhận cùng bộ lọc với danh sách, nếu không thì con số thống kê nói về
// cả trường trong khi màn hình đang lọc một ngành.
exports.getStats = async (req, res) => {
    try {
        const filter = buildFilter(req.query);

        const [total, creditsAgg, programs, bySemester] = await Promise.all([
            Curriculum.countDocuments(filter),
            Curriculum.aggregate([
                { $match: filter },
                { $group: { _id: null, total: { $sum: '$credits' } } },
            ]),
            Curriculum.distinct('programCode', filter),
            Curriculum.aggregate([
                { $match: filter },
                {
                    $group: {
                        _id: { semester: '$semester', academicYear: '$academicYear' },
                        courses: { $sum: 1 },
                        credits: { $sum: '$credits' },
                    },
                },
                { $sort: { '_id.academicYear': 1, '_id.semester': 1 } },
            ]),
        ]);

        res.json({
            success: true,
            data: {
                total,
                totalCredits: creditsAgg[0]?.total || 0,
                programCount: programs.length,
                avgCreditsPerCourse:
                    total > 0 ? Math.round(((creditsAgg[0]?.total || 0) / total) * 10) / 10 : 0,
                bySemester: bySemester.map((r) => ({
                    semester: r._id.semester,
                    academicYear: r._id.academicYear,
                    courses: r.courses,
                    credits: r.credits,
                })),
            },
        });
    } catch (error) {
        serverError(res, error, 'Không thể tải thống kê');
    }
};

// ============================================================
// 3. GET /api/curriculum/program/:programCode
// ============================================================
exports.getByProgram = async (req, res) => {
    try {
        const frameworks = await Curriculum.find({
            programCode: String(req.params.programCode).toUpperCase(),
        })
            .populate(POPULATE)
            .sort({ academicYear: 1, semester: 1, courseCode: 1 })
            .lean({ virtuals: true });

        res.json({ success: true, data: frameworks, total: frameworks.length });
    } catch (error) {
        serverError(res, error, 'Không thể tải chương trình');
    }
};

// ============================================================
// 4. GET /api/curriculum/my-progress — tiến độ của CHÍNH sinh viên
// ============================================================
//
// Khung chỉ nói "phải học những môn này". Đã học tới đâu thì phải tra
// bảng điểm của từng người — không thể để một cờ `status` chung, vì như
// vậy mọi sinh viên sẽ thấy tiến độ giống hệt nhau.
//
//   qua      : có điểm tổng kết >= 4.0
//   đang học : có bản ghi điểm nhưng chưa đủ điểm cuối kỳ
//   chưa học : không có bản ghi nào
exports.getMyProgress = async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;

        const me = await User.findById(userId)
            .select('departmentId facultyId class')
            .lean();

        // Chỉ lấy khung của ĐÚNG ngành sinh viên, không phải cả trường
        const filter = {};
        if (req.query.programCode) {
            filter.programCode = String(req.query.programCode).toUpperCase();
        } else if (me?.departmentId) {
            filter.departmentId = me.departmentId;
        } else if (me?.facultyId) {
            filter.facultyId = me.facultyId;
        }

        const [frameworks, grades] = await Promise.all([
            Curriculum.find(filter)
                .populate('courseId', 'courseCode courseName credits')
                .sort({ academicYear: 1, semester: 1, courseCode: 1 })
                .lean({ virtuals: true }),
            Grade.find({ student: userId })
                .populate('course', 'courseCode')
                .lean(),
        ]);

        // Tra theo mã môn: khung lưu courseCode dạng chụp, điểm thì populate
        const gradeByCode = new Map();
        for (const g of grades) {
            const code = g.course?.courseCode || g.courseCode;
            if (code) gradeByCode.set(String(code).toUpperCase(), g);
        }

        let totalCredits = 0;
        let earnedCredits = 0;
        let inProgressCredits = 0;

        const data = frameworks.map((f) => {
            const g = gradeByCode.get(String(f.courseCode).toUpperCase());
            const score10 = g ? courseAverage(g.midtermScore, g.finalScore) : null;
            const credits = Number(f.credits) || 0;

            let status = 'not_started';
            if (score10 !== null) {
                status = score10 >= PASS_THRESHOLD_10 ? 'completed' : 'failed';
            } else if (g) {
                status = 'in_progress';
            }

            totalCredits += credits;
            if (status === 'completed') earnedCredits += credits;
            if (status === 'in_progress') inProgressCredits += credits;

            return {
                ...f,
                status,
                score10,
                gradeSemester: g?.semester || null,
            };
        });

        res.json({
            success: true,
            data,
            summary: {
                totalCourses: data.length,
                totalCredits,
                earnedCredits,
                inProgressCredits,
                remainingCredits: totalCredits - earnedCredits,
                completionRate:
                    totalCredits > 0 ? Math.round((earnedCredits / totalCredits) * 100) : 0,
            },
        });
    } catch (error) {
        serverError(res, error, 'Không thể tải tiến độ học tập');
    }
};

// ============================================================
// 5. GET /api/curriculum/:id
// ============================================================
exports.getById = async (req, res) => {
    try {
        const framework = await Curriculum.findById(req.params.id)
            .populate(POPULATE)
            .lean({ virtuals: true });

        if (!framework) return fail(res, 404, 'Không tìm thấy học phần trong chương trình khung');

        res.json({ success: true, data: framework });
    } catch (error) {
        serverError(res, error, 'Không thể tải thông tin chương trình khung');
    }
};

// ============================================================
// 6. POST /api/curriculum
// ============================================================
exports.create = async (req, res) => {
    try {
        const {
            courseId,
            programName,
            programCode,
            facultyId,
            departmentId,
            semester,
            academicYear,
            notes,
        } = req.body;

        if (
            !courseId ||
            !programName ||
            !programCode ||
            !facultyId ||
            !departmentId ||
            !semester ||
            !academicYear
        ) {
            return fail(res, 400, 'Vui lòng điền đầy đủ thông tin bắt buộc');
        }

        const code = String(programCode).trim().toUpperCase();

        // Trùng là (chương trình, môn) — KHÔNG phải mã chương trình. Một
        // chương trình đương nhiên có nhiều môn cùng mã.
        const duplicate = await Curriculum.findOne({ programCode: code, courseId });
        if (duplicate) {
            return fail(res, 400, 'Môn học này đã có trong chương trình khung');
        }

        const [course, faculty, department] = await Promise.all([
            Course.findById(courseId).lean(),
            Faculty.findById(facultyId).lean(),
            Department.findById(departmentId).lean(),
        ]);

        if (!course) return fail(res, 404, 'Không tìm thấy môn học');
        if (!faculty) return fail(res, 404, 'Không tìm thấy khoa');
        if (!department) return fail(res, 404, 'Không tìm thấy ngành');

        const framework = await Curriculum.create({
            courseId,
            courseCode: course.courseCode,
            courseName: course.courseName,
            credits: course.credits,
            programName: String(programName).trim(),
            programCode: code,
            facultyId,
            departmentId,
            semester,
            academicYear,
            notes: notes || '',
            createdBy: req.user._id || req.user.id,
        });

        const populated = await Curriculum.findById(framework._id)
            .populate(POPULATE)
            .lean({ virtuals: true });

        res.status(201).json({
            success: true,
            message: 'Thêm học phần vào chương trình khung thành công',
            data: populated,
        });
    } catch (error) {
        if (error.code === 11000) {
            return fail(res, 400, 'Môn học này đã có trong chương trình khung');
        }
        serverError(res, error, 'Không thể thêm vào chương trình khung');
    }
};

// ============================================================
// 7. PUT /api/curriculum/:id
// ============================================================
exports.update = async (req, res) => {
    try {
        const framework = await Curriculum.findById(req.params.id);
        if (!framework) return fail(res, 404, 'Không tìm thấy học phần trong chương trình khung');

        // Chỉ nhận đúng các trường được phép. Nhận thẳng req.body thì người
        // gọi sửa được cả createdBy, createdAt hay _id.
        const allowed = [
            'programName',
            'programCode',
            'facultyId',
            'departmentId',
            'semester',
            'academicYear',
            'notes',
        ];

        for (const key of allowed) {
            if (req.body[key] === undefined) continue;
            framework[key] =
                key === 'programCode'
                    ? String(req.body[key]).trim().toUpperCase()
                    : req.body[key];
        }

        // Đổi môn thì chụp lại thông tin môn mới
        if (req.body.courseId && String(req.body.courseId) !== String(framework.courseId)) {
            const course = await Course.findById(req.body.courseId).lean();
            if (!course) return fail(res, 404, 'Không tìm thấy môn học');

            framework.courseId = course._id;
            framework.courseCode = course.courseCode;
            framework.courseName = course.courseName;
            framework.credits = course.credits;
        }

        framework.updatedBy = req.user._id || req.user.id;
        await framework.save();

        const populated = await Curriculum.findById(framework._id)
            .populate(POPULATE)
            .lean({ virtuals: true });

        res.json({ success: true, message: 'Cập nhật thành công', data: populated });
    } catch (error) {
        if (error.code === 11000) {
            return fail(res, 400, 'Môn học này đã có trong chương trình khung');
        }
        serverError(res, error, 'Không thể cập nhật chương trình khung');
    }
};

// ============================================================
// 8. DELETE /api/curriculum/:id
// ============================================================
exports.remove = async (req, res) => {
    try {
        const framework = await Curriculum.findByIdAndDelete(req.params.id);
        if (!framework) return fail(res, 404, 'Không tìm thấy học phần trong chương trình khung');

        res.json({ success: true, message: 'Xóa thành công' });
    } catch (error) {
        serverError(res, error, 'Không thể xóa khỏi chương trình khung');
    }
};

// ============================================================
// 9. POST /api/curriculum/bulk — thêm nhiều môn một lần
// ============================================================
// Nhập khung 140 môn bằng tay từng môn thì mất cả buổi.
exports.createBulk = async (req, res) => {
    try {
        const { programName, programCode, facultyId, departmentId, items } = req.body;

        if (!programName || !programCode || !facultyId || !departmentId) {
            return fail(res, 400, 'Thiếu thông tin chương trình');
        }
        if (!Array.isArray(items) || items.length === 0) {
            return fail(res, 400, 'Danh sách môn trống');
        }

        const code = String(programCode).trim().toUpperCase();
        const courseIds = items.map((i) => i.courseId).filter(Boolean);

        const courses = await Course.find({ _id: { $in: courseIds } }).lean();
        const courseById = new Map(courses.map((c) => [String(c._id), c]));

        const docs = [];
        const skipped = [];

        for (const it of items) {
            const course = courseById.get(String(it.courseId));
            if (!course) {
                skipped.push({ courseId: it.courseId, reason: 'Không tìm thấy môn học' });
                continue;
            }
            if (!it.semester || !it.academicYear) {
                skipped.push({ courseCode: course.courseCode, reason: 'Thiếu học kỳ/năm học' });
                continue;
            }

            docs.push({
                courseId: course._id,
                courseCode: course.courseCode,
                courseName: course.courseName,
                credits: course.credits,
                programName: String(programName).trim(),
                programCode: code,
                facultyId,
                departmentId,
                semester: it.semester,
                academicYear: it.academicYear,
                notes: it.notes || '',
                createdBy: req.user._id || req.user.id,
            });
        }

        // ordered:false — môn nào trùng thì bỏ qua môn đó, không dừng cả mẻ
        let inserted = 0;
        try {
            const r = await Curriculum.insertMany(docs, { ordered: false });
            inserted = r.length;
        } catch (e) {
            inserted = e.insertedDocs?.length || e.result?.nInserted || 0;
            for (const we of e.writeErrors || []) {
                skipped.push({
                    courseCode: docs[we.index]?.courseCode,
                    reason: we.code === 11000 ? 'Đã có trong chương trình' : we.errmsg,
                });
            }
        }

        res.status(201).json({
            success: true,
            message: `Đã thêm ${inserted} môn${skipped.length ? `, bỏ qua ${skipped.length} môn` : ''}`,
            inserted,
            skipped,
        });
    } catch (error) {
        serverError(res, error, 'Không thể thêm hàng loạt');
    }
};