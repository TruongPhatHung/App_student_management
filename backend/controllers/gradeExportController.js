// controllers/gradeExportController.js
//
// Xuất bảng điểm một lớp học phần ra Excel.
//   - Giảng viên: chỉ xuất được lớp MÌNH phụ trách
//   - Admin     : xuất được mọi lớp (khi giảng viên nghỉ, khi cần in lưu hồ sơ)
//
// Quyền kiểm tra qua scheduleId, giống màn nhập điểm: không bao giờ nhận
// courseId/semester thẳng từ máy khách.

const Grade = require('../models/Grade');
const Schedule = require('../models/Schedule');
const User = require('../models/User');
const ExamBan = require('../models/ExamBan');
const { buildGradeSheet, safeFileName } = require('../utils/gradeSheetExcel');

const SCHOOL_NAME = 'Trường Đại học Kỹ thuật - Công nghệ Cần Thơ';

const fail = (res, code, message) => res.status(code).json({ success: false, message });

/** Danh sách sinh viên của một lịch — cùng quy tắc với màn nhập điểm */
async function studentsOfSchedule(schedule) {
    if (schedule.isGroupSchedule || (schedule.studentIds || []).length > 0) {
        return User.find({ _id: { $in: schedule.studentIds } })
            .select('_id fullName studentId')
            .lean();
    }
    return User.find({ role: 'student', class: schedule.targetClass })
        .select('_id fullName studentId')
        .lean();
}

/**
 * Xếp theo TÊN rồi mới tới họ — kiểu danh sách lớp ở Việt Nam.
 * "Nguyễn Văn An" đứng trước "Lê Thị Bình" vì An < Bình.
 */
const vnNameCompare = (a, b) => {
    const split = (s) => {
        const parts = String(s || '').trim().split(/\s+/);
        return [parts[parts.length - 1] || '', parts.slice(0, -1).join(' ')];
    };
    const [fa, la] = split(a.fullName);
    const [fb, lb] = split(b.fullName);
    return fa.localeCompare(fb, 'vi') || la.localeCompare(lb, 'vi');
};

// ============================================================
// GET /api/grade-export/class/:scheduleId
// ============================================================
exports.exportClassGrades = async (req, res) => {
    try {
        const isAdmin = req.user.role === 'admin';
        const filter = { _id: req.params.scheduleId };
        if (!isAdmin) filter.lecturerId = req.user._id;

        const schedule = await Schedule.findOne(filter)
            .populate('courseId', 'courseCode courseName credits')
            .populate('lecturerId', 'fullName')
            .lean();

        if (!schedule) {
            return fail(res, isAdmin ? 404 : 403, isAdmin
                ? 'Không tìm thấy lớp học phần'
                : 'Bạn không phụ trách lớp học phần này');
        }
        if (!schedule.courseId) return fail(res, 404, 'Môn học của lớp này đã bị xoá');

        const students = (await studentsOfSchedule(schedule)).sort(vnNameCompare);
        const ids = students.map((s) => s._id);

        const [grades, bans] = await Promise.all([
            Grade.find({
                course: schedule.courseId._id,
                semester: schedule.semester,
                student: { $in: ids },
            }).lean(),
            ExamBan.find({
                courseId: schedule.courseId._id,
                semester: schedule.semester,
                status: 'approved',
                studentId: { $in: ids },
            }).lean(),
        ]);

        const gradeBy = new Map(grades.map((g) => [String(g.student), g]));
        const banned = new Set(bans.map((b) => String(b.studentId)));

        const rows = students.map((s) => {
            const g = gradeBy.get(String(s._id));
            return {
                studentCode: s.studentId,
                fullName: s.fullName,
                midtermScore: g?.midtermScore ?? null,
                finalScore: g?.finalScore ?? null,
                banned: banned.has(String(s._id)),
            };
        });

        const buffer = await buildGradeSheet(
            {
                schoolName: SCHOOL_NAME,
                courseCode: schedule.courseId.courseCode,
                courseName: schedule.courseId.courseName,
                credits: schedule.courseId.credits,
                targetClass: schedule.targetClass,
                targetGroup: schedule.targetGroup,
                semester: schedule.semester,
                lecturerName: schedule.lecturerId?.fullName || '',
            },
            rows
        );

        const fileName = safeFileName(
            `bang-diem-${schedule.courseId.courseCode}-${schedule.targetClass}-${schedule.semester}`
        ) + '.xlsx';

        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
        // Cho trình duyệt đọc được tên file khi gọi qua fetch (CORS)
        res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
        res.send(buffer);
    } catch (error) {
        console.error('Lỗi xuất bảng điểm:', error);
        fail(res, 500, 'Không xuất được bảng điểm');
    }
};