// controllers/scheduleController.js
const Schedule = require('../models/Schedule');
const Student = require('../models/Student');
const User = require('../models/User');
const Course = require('../models/Course');
const { checkConflicts } = require('../utils/scheduleConflict');

const MIN_PERIOD = 1;
const MAX_PERIOD = 13;

/** Các field client được phép ghi. Mọi field khác bị bỏ qua. */
const WRITABLE_FIELDS = [
    'courseId', 'lecturerId', 'room', 'specificDate', 'session',
    'startPeriod', 'endPeriod', 'startTime', 'endTime', 'semester',
    'type', 'targetClass', 'targetGroup', 'studentIds', 'maxStudents',
    'invigilatorIds', 'exam',
];

/** Tìm sinh viên ở cả Student lẫn User */
async function findStudent(id) {
    const fromStudent = await Student.findById(id);
    if (fromStudent) return fromStudent;
    return User.findById(id);
}

/** Kiểm tra khoảng tiết, trả về { sp, ep } hoặc ném lỗi có statusCode */
function parsePeriods(startPeriod, endPeriod) {
    const sp = Number(startPeriod);
    const ep = Number(endPeriod);

    if (
        !Number.isInteger(sp) || !Number.isInteger(ep) ||
        sp < MIN_PERIOD || ep > MAX_PERIOD || sp > ep
    ) {
        const err = new Error(
            `Khoảng tiết không hợp lệ (phải từ tiết ${MIN_PERIOD} đến ${MAX_PERIOD})`
        );
        err.statusCode = 400;
        throw err;
    }
    return { sp, ep };
}

// ============================================
// GET /api/schedules — toàn bộ lịch (admin)
// ============================================
exports.getAll = async (req, res) => {
    try {
        const filter = {};
        if (req.query.type) filter.type = req.query.type;
        if (req.query.semester) filter.semester = req.query.semester;
        if (req.query.targetClass) filter.targetClass = req.query.targetClass;

        const schedules = await Schedule.find(filter)
            .populate('courseId', 'courseCode courseName credits')
            .populate('lecturerId', 'fullName degree')
            .populate('invigilatorIds', 'fullName degree')
            .populate('studentId', 'fullName studentId email')
            .populate('studentIds', 'fullName studentId email')
            .sort({ specificDate: 1, startPeriod: 1 });

        res.json({ success: true, count: schedules.length, data: schedules });
    } catch (error) {
        console.error('Lỗi khi tải danh sách lịch học:', error);
        res.status(500).json({ success: false, message: 'Không thể tải danh sách lịch học' });
    }
};

// ============================================
// GET /api/schedules/student/:studentId
// ============================================
exports.getByStudent = async (req, res) => {
    try {
        const { studentId } = req.params;

        if (!studentId || studentId === 'undefined' || studentId === 'null') {
            return res.status(400).json({
                success: false,
                message: 'Mã ID sinh viên không hợp lệ.',
            });
        }

        const student = await findStudent(studentId);

        const queryConditions = [
            { studentId },        // lịch gán riêng cho cá nhân
            { studentIds: studentId },  // lịch gán cho nhóm
        ];

        // Lịch chung của cả lớp
        if (student?.class) {
            queryConditions.push({ targetClass: student.class, targetGroup: 'all' });
        }

        const schedules = await Schedule.find({ $or: queryConditions })
            .populate('courseId', 'courseCode courseName credits')
            .populate('lecturerId', 'fullName degree')
            .populate('invigilatorIds', 'fullName degree')
            .populate('studentId', 'fullName studentId email')
            .populate('studentIds', 'fullName studentId email')
            .sort({ specificDate: 1, startPeriod: 1 });

        res.json({ success: true, count: schedules.length, data: schedules });
    } catch (error) {
        console.error('Lỗi khi tải lịch học của sinh viên:', error);
        res.status(500).json({ success: false, message: 'Không thể tải lịch học của sinh viên' });
    }
};

// ============================================
// POST /api/schedules — tạo lịch mới
// ============================================
exports.create = async (req, res) => {
    try {
        const {
            courseId, studentIds, lecturerId, room, dayOfWeek,
            startTime, endTime, semester, maxStudents, isGroupSchedule,
            specificDate, session, type = 'theory', targetClass, targetGroup = 'all',
            startPeriod, endPeriod, invigilatorIds = [], exam,
        } = req.body;

        const { sp, ep } = parsePeriods(startPeriod, endPeriod);

        if (!startTime || !endTime || startTime >= endTime) {
            return res.status(400).json({
                success: false,
                message: 'Thời gian bắt đầu và kết thúc không hợp lệ',
            });
        }

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy môn học' });
        }

        if (type === 'exam' && invigilatorIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Lịch thi phải có ít nhất 1 cán bộ coi thi',
            });
        }

        // Trùng phòng / giảng viên / lớp / người gác — một chỗ duy nhất
        const conflicts = await checkConflicts({
            specificDate, startPeriod: sp, endPeriod: ep,
            room, lecturerId, targetClass, targetGroup, type, invigilatorIds,
        });

        if (conflicts.length > 0) {
            return res.status(409).json({ success: false, message: 'Lịch bị trùng', conflicts });
        }

        const baseScheduleData = {
            courseId,
            lecturerId: lecturerId || null,
            room,
            startPeriod: sp,
            endPeriod: ep,
            startTime, endTime, semester, type,
            targetGroup: type === 'practice' ? targetGroup : 'all',
            invigilatorIds: type === 'exam' ? invigilatorIds : [],
            exam: type === 'exam' ? exam : undefined,
            maxStudents: maxStudents || 50,
            createdBy: req.user._id,
            specificDate, session, targetClass, dayOfWeek,
        };

        // Lịch nhóm / thực hành — cảnh báo sinh viên nào bị trùng
        const isGroup = (isGroupSchedule || type === 'practice')
            && Array.isArray(studentIds) && studentIds.length > 0;

        let studentWarnings = [];

        if (isGroup) {
            for (const sId of studentIds) {
                const student = await findStudent(sId);

                if (!student) {
                    studentWarnings.push(`Sinh viên ID ${sId} không tồn tại`);
                    continue;
                }

                const name = student.fullName || student.name || 'Sinh viên';
                const code = student.studentId || student.code || sId;

                const busy = await Schedule.findOne({
                    specificDate,
                    startPeriod: { $lte: ep },
                    endPeriod: { $gte: sp },
                    status: { $ne: 'inactive' },
                    $or: [{ studentId: sId }, { studentIds: sId }],
                });

                if (busy) {
                    studentWarnings.push(`${name} (${code}) đã có lịch vào khoảng tiết này`);
                }
            }

            if (studentWarnings.length === studentIds.length) {
                return res.status(409).json({
                    success: false,
                    message: 'Tất cả sinh viên đều bị trùng lịch',
                    conflicts: studentWarnings,
                });
            }
        }

        const schedule = new Schedule({
            ...baseScheduleData,
            studentIds: isGroup ? studentIds : [],
            isGroupSchedule: isGroup,
        });

        await schedule.save();

        const populated = await Schedule.findById(schedule._id)
            .populate('courseId', 'courseCode courseName credits')
            .populate('lecturerId', 'fullName degree')
            .populate('invigilatorIds', 'fullName degree');

        res.status(201).json({
            success: true,
            message: isGroup ? 'Tạo lịch nhóm thành công' : 'Tạo lịch học thành công',
            data: populated,
            conflicts: studentWarnings,
        });
    } catch (error) {
        const code = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
        res.status(code).json({
            success: false,
            message: error.message || 'Không thể tạo lịch học',
        });
    }
};

// ============================================
// PUT /api/schedules/:id — cập nhật lịch
// ============================================
exports.update = async (req, res) => {
    try {
        const schedule = await Schedule.findById(req.params.id);
        if (!schedule) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy lịch học' });
        }

        // Chỉ nhận field trong whitelist — chặn client ghi đè createdBy, status, _id
        WRITABLE_FIELDS.forEach((key) => {
            if (req.body[key] !== undefined) schedule[key] = req.body[key];
        });

        const { sp, ep } = parsePeriods(schedule.startPeriod, schedule.endPeriod);
        schedule.startPeriod = sp;
        schedule.endPeriod = ep;

        if (schedule.type === 'exam' && (schedule.invigilatorIds || []).length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Lịch thi phải có ít nhất 1 cán bộ coi thi',
            });
        }

        // Bỏ qua chính bản ghi này khi kiểm tra trùng
        const conflicts = await checkConflicts(
            {
                specificDate: schedule.specificDate,
                startPeriod: sp,
                endPeriod: ep,
                room: schedule.room,
                lecturerId: schedule.lecturerId,
                targetClass: schedule.targetClass,
                targetGroup: schedule.targetGroup,
                type: schedule.type,
                invigilatorIds: schedule.invigilatorIds,
            },
            schedule._id
        );

        if (conflicts.length > 0) {
            return res.status(409).json({ success: false, message: 'Lịch bị trùng', conflicts });
        }

        await schedule.save();

        const updated = await Schedule.findById(schedule._id)
            .populate('courseId', 'courseCode courseName credits')
            .populate('lecturerId', 'fullName degree')
            .populate('invigilatorIds', 'fullName degree');

        res.json({ success: true, message: 'Cập nhật thành công', data: updated });
    } catch (error) {
        const code = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
        res.status(code).json({
            success: false,
            message: error.message || 'Lỗi cập nhật lịch học',
        });
    }
};

// ============================================
// DELETE /api/schedules/bulk — xóa nhiều
// ============================================
exports.removeMany = async (req, res) => {
    try {
        const { ids } = req.body;

        if (!Array.isArray(ids) || ids.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Chưa chọn lịch nào để xóa',
            });
        }

        const result = await Schedule.deleteMany({ _id: { $in: ids } });
        res.json({
            success: true,
            message: `Đã xóa thành công ${result.deletedCount} lịch học`,
            deletedCount: result.deletedCount,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Lỗi khi xóa nhiều lịch học' });
    }
};

// ============================================
// DELETE /api/schedules/:id — xóa một lịch
// ============================================
exports.remove = async (req, res) => {
    try {
        const deleted = await Schedule.findByIdAndDelete(req.params.id);

        if (!deleted) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy lịch học' });
        }

        res.json({ success: true, message: 'Xóa lịch học thành công' });
    } catch (error) {
        res.status(500).json({ success: false, message: 'Lỗi xóa lịch học' });
    }
};

// ============================================================
// THÊM VÀO controllers/scheduleController.js
// ============================================================
//
// POST /api/schedules/bulk — tạo MỘT môn cho NHIỀU ngày trong một lần gọi.
//
// Client tính sẵn danh sách ngày (xem constants/recurrence.ts) rồi gửi lên.
// Server kiểm tra trùng cho từng ngày, tạo những ngày hợp lệ, và trả về
// danh sách ngày bị bỏ qua kèm lý do.
//
// Nguyên tắc: KHÔNG dừng ở ngày đầu tiên bị trùng. Xếp lịch cả học kỳ mà
// một ngày trùng là hỏng cả loạt thì rất bực. Tạo hết những ngày được,
// rồi báo rõ ngày nào không được và vì sao.

const MAX_BULK_DATES = 60;

exports.createBulk = async (req, res) => {
    try {
        const {
            courseId, lecturerId, room, semester, type = 'theory',
            targetClass, targetGroup = 'all', studentIds = [],
            startPeriod, endPeriod, startTime, endTime, session,
            dates = [],                 // ['2026-09-10', '2026-09-17', ...]
            invigilatorIds = [], exam,
            skipConflicts = true,       // false = gặp trùng thì huỷ toàn bộ
        } = req.body;

        // ---------- Kiểm tra đầu vào ----------

        if (!Array.isArray(dates) || dates.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Chưa có ngày nào để tạo lịch',
            });
        }

        if (dates.length > MAX_BULK_DATES) {
            return res.status(400).json({
                success: false,
                message: `Tối đa ${MAX_BULK_DATES} buổi trong một lần tạo`,
            });
        }

        // Loại ngày trùng lặp do client gửi nhầm, và giữ thứ tự tăng dần
        const uniqueDates = [...new Set(dates.map((d) => String(d).substring(0, 10)))].sort();

        const badFormat = uniqueDates.find((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d));
        if (badFormat) {
            return res.status(400).json({
                success: false,
                message: `Ngày không đúng định dạng YYYY-MM-DD: ${badFormat}`,
            });
        }

        // parsePeriods đã có sẵn ở đầu scheduleController.js
        const { sp, ep } = parsePeriods(startPeriod, endPeriod);

        if (!startTime || !endTime || startTime >= endTime) {
            return res.status(400).json({
                success: false,
                message: 'Thời gian bắt đầu và kết thúc không hợp lệ',
            });
        }

        if (!targetClass) {
            return res.status(400).json({ success: false, message: 'Thiếu lớp học' });
        }

        const course = await Course.findById(courseId);
        if (!course) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy môn học' });
        }

        if (type === 'exam' && invigilatorIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Lịch thi phải có ít nhất 1 cán bộ coi thi',
            });
        }

        // ---------- Bước 1: kiểm tra trùng cho TẤT CẢ các ngày, trước khi ghi ----------
        //
        // Làm hết một lượt rồi mới ghi, để chế độ "huỷ toàn bộ nếu có trùng"
        // không để lại nửa vời trong DB.

        const checked = [];
        for (const specificDate of uniqueDates) {
            const conflicts = await checkConflicts({
                specificDate,
                startPeriod: sp,
                endPeriod: ep,
                room,
                lecturerId,
                targetClass,
                targetGroup,
                type,
                invigilatorIds,
            });
            checked.push({ specificDate, conflicts });
        }

        const blocked = checked.filter((c) => c.conflicts.length > 0);
        const free = checked.filter((c) => c.conflicts.length === 0);

        const skipped = blocked.map((b) => ({
            date: b.specificDate,
            reasons: b.conflicts,
        }));

        // Chế độ nghiêm ngặt: một ngày trùng là huỷ cả loạt
        if (!skipConflicts && blocked.length > 0) {
            return res.status(409).json({
                success: false,
                message: `${blocked.length}/${uniqueDates.length} buổi bị trùng lịch — chưa tạo buổi nào`,
                skipped,
            });
        }

        if (free.length === 0) {
            return res.status(409).json({
                success: false,
                message: 'Tất cả các buổi đều bị trùng lịch',
                skipped,
            });
        }

        // ---------- Bước 2: tạo những ngày hợp lệ ----------

        const isGroup = type === 'practice' && Array.isArray(studentIds) && studentIds.length > 0;

        const docs = free.map((f) => ({
            courseId,
            lecturerId: lecturerId || null,
            room,
            startPeriod: sp,
            endPeriod: ep,
            startTime,
            endTime,
            session,
            semester,
            type,
            targetClass,
            targetGroup: type === 'practice' ? targetGroup : 'all',
            studentIds: isGroup ? studentIds : [],
            isGroupSchedule: isGroup,
            invigilatorIds: type === 'exam' ? invigilatorIds : [],
            exam: type === 'exam' ? exam : undefined,
            maxStudents: 50,
            createdBy: req.user._id,
            specificDate: f.specificDate,
        }));

        // ordered: false — một document lỗi không chặn các document còn lại
        let created = [];
        try {
            created = await Schedule.insertMany(docs, { ordered: false });
        } catch (bulkErr) {
            // insertMany với ordered:false vẫn ném lỗi nếu có document hỏng,
            // nhưng những document hợp lệ ĐÃ được ghi. Lấy số thật từ kết quả.
            created = bulkErr.insertedDocs || [];
            if (created.length === 0) throw bulkErr;
        }

        res.status(201).json({
            success: true,
            message:
                skipped.length > 0
                    ? `Đã tạo ${created.length}/${uniqueDates.length} buổi — ${skipped.length} buổi bị trùng`
                    : `Đã tạo ${created.length} buổi học`,
            createdCount: created.length,
            requestedCount: uniqueDates.length,
            skipped,
        });
    } catch (error) {
        const code = error.statusCode || (error.name === 'ValidationError' ? 400 : 500);
        res.status(code).json({
            success: false,
            message: error.message || 'Không thể tạo lịch hàng loạt',
        });
    }
};

// ============================================================
// THÊM VÀO routes/scheduleRoutes.js
// ============================================================
//
// Đặt TRƯỚC router.put('/:id') và router.delete('/:id'):
//
//   router.post('/bulk', protect, isAdmin, schedule.createBulk);
//
// Nếu để sau, Express vẫn khớp đúng vì đây là POST và '/:id' là PUT/DELETE,
// nhưng đặt cạnh router.post('/') cho dễ đọc.