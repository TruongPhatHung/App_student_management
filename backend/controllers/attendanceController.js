// controllers/attendanceController.js
const crypto = require('crypto');
const { AttendanceSession, AttendanceRecord } = require('../models/Attendance');
const ExamBan = require('../models/ExamBan');
const Schedule = require('../models/Schedule');
const User = require('../models/User');
const Student = require('../models/Student');
const { summarizeAttendance, BAN_THRESHOLD } = require('../constants/attendance');

// Bỏ các ký tự dễ nhìn nhầm: 0/O, 1/I/L
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

/** Sinh mã ngẫu nhiên bằng crypto, không dùng Math.random */
function generateCode() {
    const bytes = crypto.randomBytes(CODE_LENGTH);
    let out = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
        out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    return out;
}

function nextExpiry(seconds) {
    return new Date(Date.now() + (seconds > 0 ? seconds : 3600) * 1000);
}

/** Tìm sinh viên ở cả Student lẫn User */
async function findStudent(id) {
    const s = await Student.findById(id);
    if (s) return s;
    return User.findById(id);
}

/** Danh sách sinh viên thuộc một lịch học */
async function studentsOfSchedule(schedule) {
    // Lịch nhóm / thực hành: chỉ những người được gán
    if (schedule.isGroupSchedule || (schedule.studentIds || []).length > 0) {
        return User.find({ _id: { $in: schedule.studentIds } })
            .select('fullName studentId email class')
            .sort({ fullName: 1 })
            .lean();
    }
    // Lịch cả lớp
    return User.find({ role: 'student', class: schedule.targetClass })
        .select('fullName studentId email class')
        .sort({ fullName: 1 })
        .lean();
}

// ============================================================
// GIẢNG VIÊN
// ============================================================

// POST /api/attendance/sessions — mở phiên điểm danh
exports.openSession = async (req, res) => {
    try {
        const { scheduleId, allowLateMinutes = 15, codeRotateSeconds = 45 } = req.body;

        const schedule = await Schedule.findOne({
            _id: scheduleId,
            lecturerId: req.user._id,
        }).populate('courseId', 'courseCode courseName');

        if (!schedule) {
            return res.status(403).json({
                success: false,
                message: 'Bạn không phụ trách lịch học này',
            });
        }

        if (schedule.type === 'exam') {
            return res.status(400).json({
                success: false,
                message: 'Không điểm danh cho ca thi',
            });
        }

        // Đã có phiên đang mở thì trả lại chính nó, không tạo phiên thứ hai
        const existing = await AttendanceSession.findOne({
            scheduleId,
            status: 'active',
        });

        if (existing) {
            return res.json({
                success: true,
                message: 'Phiên điểm danh đang mở',
                data: existing,
            });
        }

        const students = await studentsOfSchedule(schedule);

        const session = await AttendanceSession.create({
            scheduleId: schedule._id,
            courseId: schedule.courseId._id,
            lecturerId: req.user._id,
            targetClass: schedule.targetClass,
            semester: schedule.semester,
            specificDate: schedule.specificDate,
            startPeriod: schedule.startPeriod,
            endPeriod: schedule.endPeriod,
            scheduleType: schedule.type,
            code: generateCode(),
            codeExpiresAt: nextExpiry(codeRotateSeconds),
            codeRotateSeconds,
            allowLateMinutes,
            expectedStudents: students.length,
            openedAt: new Date(),
        });

        res.status(201).json({
            success: true,
            message: 'Đã mở phiên điểm danh',
            data: session,
        });
    } catch (error) {
        // Index unique chặn hai phiên cùng mở
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Lịch này đã có phiên điểm danh đang mở',
            });
        }
        res.status(500).json({ success: false, message: error.message });
    }
};

// GET /api/attendance/sessions/:id/code — lấy mã hiện tại, xoay nếu hết hạn
exports.getCurrentCode = async (req, res) => {
    try {
        const session = await AttendanceSession.findOne({
            _id: req.params.id,
            lecturerId: req.user._id,
        });

        if (!session) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy phiên' });
        }
        if (session.status !== 'active') {
            return res.status(400).json({ success: false, message: 'Phiên đã đóng' });
        }

        // Mã hết hạn thì sinh mã mới
        if (session.codeRotateSeconds > 0 && session.codeExpiresAt < new Date()) {
            session.code = generateCode();
            session.codeExpiresAt = nextExpiry(session.codeRotateSeconds);
            await session.save();
        }

        res.json({
            success: true,
            data: {
                sessionId: session._id,
                code: session.code,
                expiresAt: session.codeExpiresAt,
                rotateSeconds: session.codeRotateSeconds,
                // Chuỗi để mã hóa thành QR — sinh viên quét hay gõ tay
                // đều gửi lên cùng một mã
                qrPayload: JSON.stringify({ s: String(session._id), c: session.code }),
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// GET /api/attendance/sessions/:id — trạng thái phiên + danh sách sinh viên
exports.getSessionDetail = async (req, res) => {
    try {
        const session = await AttendanceSession.findById(req.params.id)
            .populate('courseId', 'courseCode courseName')
            .lean();

        if (!session) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy phiên' });
        }

        // Giảng viên phụ trách hoặc admin
        const isOwner = String(session.lecturerId) === String(req.user._id);
        if (!isOwner && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Không có quyền xem phiên này' });
        }

        const schedule = await Schedule.findById(session.scheduleId);
        const students = await studentsOfSchedule(schedule);

        const records = await AttendanceRecord.find({ sessionId: session._id }).lean();
        const byStudent = new Map(records.map((r) => [String(r.studentId), r]));

        // Sinh viên không có bản ghi = vắng
        const roster = students.map((s) => {
            const r = byStudent.get(String(s._id));
            return {
                _id: s._id,
                fullName: s.fullName,
                studentId: s.studentId,
                status: r?.status || 'absent',
                method: r?.method || null,
                checkedAt: r?.checkedAt || null,
                note: r?.note || '',
            };
        });

        const counts = {
            present: roster.filter((r) => r.status === 'present').length,
            late: roster.filter((r) => r.status === 'late').length,
            excused: roster.filter((r) => r.status === 'excused').length,
            absent: roster.filter((r) => r.status === 'absent').length,
            total: roster.length,
        };

        res.json({ success: true, data: { session, roster, counts } });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// PUT /api/attendance/sessions/:id/manual — giảng viên sửa tay
exports.markManual = async (req, res) => {
    try {
        const { studentId, status, note = '' } = req.body;

        const session = await AttendanceSession.findOne({
            _id: req.params.id,
            lecturerId: req.user._id,
        });

        if (!session) {
            return res.status(403).json({
                success: false,
                message: 'Bạn không phụ trách phiên này',
            });
        }

        // 'absent' nghĩa là xóa bản ghi — vắng là trạng thái không có bản ghi
        if (status === 'absent') {
            await AttendanceRecord.deleteOne({ sessionId: session._id, studentId });
            return res.json({ success: true, message: 'Đã đánh dấu vắng' });
        }

        if (!['present', 'late', 'excused'].includes(status)) {
            return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ' });
        }

        const record = await AttendanceRecord.findOneAndUpdate(
            { sessionId: session._id, studentId },
            {
                $set: {
                    status,
                    note,
                    method: 'manual',
                    editedBy: req.user._id,
                    checkedAt: new Date(),
                },
                $setOnInsert: {
                    scheduleId: session.scheduleId,
                    courseId: session.courseId,
                    semester: session.semester,
                },
            },
            { new: true, upsert: true, runValidators: true }
        );

        res.json({ success: true, message: 'Đã cập nhật', data: record });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// PUT /api/attendance/sessions/:id/close — đóng phiên
exports.closeSession = async (req, res) => {
    try {
        const session = await AttendanceSession.findOne({
            _id: req.params.id,
            lecturerId: req.user._id,
        });

        if (!session) {
            return res.status(403).json({ success: false, message: 'Bạn không phụ trách phiên này' });
        }
        if (session.status === 'closed') {
            return res.json({ success: true, message: 'Phiên đã đóng trước đó', data: session });
        }

        session.status = 'closed';
        session.closedAt = new Date();
        await session.save();

        res.json({ success: true, message: 'Đã đóng phiên điểm danh', data: session });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
async function siblingScheduleIds(schedule) {
    const siblings = await Schedule.find({
        courseId: schedule.courseId,
        targetClass: schedule.targetClass,
        semester: schedule.semester,
        type: schedule.type,
        // Lịch thực hành tách nhóm thì mỗi nhóm là một lớp riêng
        targetGroup: schedule.targetGroup,
    })
        .select('_id')
        .lean();

    return siblings.map((s) => s._id);
}
// GET /api/attendance/schedules/:scheduleId/stats — thống kê cả lớp
exports.getScheduleStats = async (req, res) => {
    try {
        const schedule = await Schedule.findById(req.params.scheduleId);
        if (!schedule) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy lịch học' });
        }

        const isOwner = String(schedule.lecturerId) === String(req.user._id);
        if (!isOwner && req.user.role !== 'admin') {
            return res.status(403).json({ success: false, message: 'Không có quyền xem' });
        }

        // Toàn bộ buổi học của lớp học phần này, không chỉ buổi được bấm vào
        const scheduleIds = await siblingScheduleIds(schedule);

        // Chỉ đếm phiên ĐÃ ĐÓNG — phiên đang mở chưa chốt được số liệu
        const totalSessions = await AttendanceSession.countDocuments({
            scheduleId: { $in: scheduleIds },
            status: 'closed',
        });

        const students = await studentsOfSchedule(schedule);

        const allRecords = await AttendanceRecord.find({
            scheduleId: { $in: scheduleIds },
        }).lean();

        const grouped = new Map();
        for (const r of allRecords) {
            const key = String(r.studentId);
            if (!grouped.has(key)) grouped.set(key, []);
            grouped.get(key).push(r);
        }

        const bans = await ExamBan.find({
            courseId: schedule.courseId,
            semester: schedule.semester,
            status: { $in: ['pending', 'approved'] },
        }).lean();
        const banByStudent = new Map(bans.map((b) => [String(b.studentId), b]));

        const rows = students.map((s) => {
            const summary = summarizeAttendance({
                totalSessions,
                records: grouped.get(String(s._id)) || [],
                scheduleType: schedule.type,
            });
            const ban = banByStudent.get(String(s._id));

            return {
                studentId: s._id,
                fullName: s.fullName,
                code: s.studentId,
                ...summary,
                banStatus: ban?.status || null,
            };
        });

        res.json({
            success: true,
            data: {
                schedule: {
                    _id: schedule._id,
                    targetClass: schedule.targetClass,
                    semester: schedule.semester,
                    type: schedule.type,
                },
                // Số buổi của cả lớp học phần, để frontend hiện cho đúng
                sessionCount: scheduleIds.length,
                totalSessions,
                threshold: BAN_THRESHOLD[schedule.type] ?? BAN_THRESHOLD.theory,
                rows,
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// POST /api/attendance/exam-bans — giảng viên đề nghị cấm thi
exports.proposeBan = async (req, res) => {
    try {
        const { scheduleId, studentId, reason = '' } = req.body;

        const schedule = await Schedule.findOne({
            _id: scheduleId,
            lecturerId: req.user._id,
        });

        if (!schedule) {
            return res.status(403).json({ success: false, message: 'Bạn không phụ trách lịch này' });
        }

        // Cùng phạm vi với thống kê — nếu không, con số trên màn hình
        // và con số lúc kiểm tra ngưỡng sẽ khác nhau
        const scheduleIds = await siblingScheduleIds(schedule);

        const totalSessions = await AttendanceSession.countDocuments({
            scheduleId: { $in: scheduleIds },
            status: 'closed',
        });

        const records = await AttendanceRecord.find({
            scheduleId: { $in: scheduleIds },
            studentId,
        }).lean();

        const summary = summarizeAttendance({
            totalSessions,
            records,
            scheduleType: schedule.type,
        });

        if (!summary.shouldBan) {
            return res.status(400).json({
                success: false,
                message: `Sinh viên chưa vượt ngưỡng (vắng không phép ${summary.unexcused}/${summary.threshold})`,
            });
        }

        const ban = await ExamBan.create({
            studentId,
            courseId: schedule.courseId,
            scheduleId: schedule._id,
            semester: schedule.semester,
            targetClass: schedule.targetClass,
            scheduleType: schedule.type,
            totalSessions: summary.totalSessions,
            presentCount: summary.present,
            lateCount: summary.late,
            excusedCount: summary.excused,
            unexcusedCount: summary.unexcused,
            threshold: summary.threshold,
            reason,
            proposedBy: req.user._id,
        });

        res.status(201).json({
            success: true,
            message: 'Đã gửi đề nghị cấm thi cho quản trị viên',
            data: ban,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Sinh viên này đã có đề nghị cấm thi đang chờ duyệt',
            });
        }
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// SINH VIÊN
// ============================================================

// POST /api/attendance/check-in — gửi mã hoặc payload QR
exports.checkIn = async (req, res) => {
    try {
        const { code, sessionId } = req.body;

        if (!code) {
            return res.status(400).json({ success: false, message: 'Vui lòng nhập mã điểm danh' });
        }

        const normalized = String(code).trim().toUpperCase();

        // Quét QR thì có sessionId, gõ tay thì tra theo mã
        const session = sessionId
            ? await AttendanceSession.findById(sessionId)
            : await AttendanceSession.findOne({ code: normalized, status: 'active' });

        if (!session) {
            return res.status(404).json({ success: false, message: 'Mã không đúng hoặc phiên đã đóng' });
        }
        if (session.status !== 'active') {
            return res.status(400).json({ success: false, message: 'Phiên điểm danh đã đóng' });
        }
        if (!session.isCodeValid(normalized)) {
            return res.status(400).json({ success: false, message: 'Mã đã hết hạn, xin lấy mã mới' });
        }

        // Sinh viên phải thuộc lớp / nhóm của lịch này
        const schedule = await Schedule.findById(session.scheduleId);
        const me = await findStudent(req.user._id);

        const inGroup = (schedule.studentIds || []).some(
            (id) => String(id) === String(req.user._id)
        );
        const inClass = me?.class && me.class === schedule.targetClass
            && schedule.targetGroup === 'all';

        if (!inGroup && !inClass) {
            return res.status(403).json({
                success: false,
                message: 'Bạn không thuộc lớp của buổi học này',
            });
        }

        const status = session.statusForNow();

        const record = await AttendanceRecord.create({
            sessionId: session._id,
            scheduleId: session.scheduleId,
            courseId: session.courseId,
            studentId: req.user._id,
            semester: session.semester,
            status,
            method: sessionId ? 'qr' : 'code',
            checkedAt: new Date(),
        });

        res.status(201).json({
            success: true,
            message: status === 'late' ? 'Đã điểm danh (đi trễ)' : 'Điểm danh thành công',
            data: record,
        });
    } catch (error) {
        // Index unique chặn điểm danh hai lần
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: 'Bạn đã điểm danh buổi này rồi',
            });
        }
        res.status(500).json({ success: false, message: error.message });
    }
};

// GET /api/attendance/my-attendance — thống kê của chính sinh viên
exports.getMyAttendance = async (req, res) => {
    try {
        const { semester } = req.query;

        const recordFilter = { studentId: req.user._id };
        if (semester) recordFilter.semester = semester;

        const records = await AttendanceRecord.find(recordFilter).lean();

        // Gom theo lịch học
        const scheduleIds = [...new Set(records.map((r) => String(r.scheduleId)))];

        // Thêm cả lịch chưa điểm danh buổi nào — vắng hết vẫn phải hiện
        const me = await findStudent(req.user._id);
        const scheduleFilter = {
            type: { $ne: 'exam' },
            $or: [
                { studentIds: req.user._id },
                { targetClass: me?.class, targetGroup: 'all' },
            ],
        };
        if (semester) scheduleFilter.semester = semester;

        const schedules = await Schedule.find(scheduleFilter)
            .populate('courseId', 'courseCode courseName credits')
            .lean();

        const byStudent = new Map();
        for (const r of records) {
            const key = String(r.scheduleId);
            if (!byStudent.has(key)) byStudent.set(key, []);
            byStudent.get(key).push(r);
        }

        const rows = [];
        for (const s of schedules) {
            const totalSessions = await AttendanceSession.countDocuments({
                scheduleId: s._id,
                status: 'closed',
            });

            // Chưa có buổi nào đóng thì chưa có gì để thống kê
            if (totalSessions === 0 && !byStudent.has(String(s._id))) continue;

            const summary = summarizeAttendance({
                totalSessions,
                records: byStudent.get(String(s._id)) || [],
                scheduleType: s.type,
            });

            const banned = await ExamBan.exists({
                studentId: req.user._id,
                courseId: s.courseId?._id || s.courseId,
                semester: s.semester,
                status: 'approved',
            });

            rows.push({
                scheduleId: s._id,
                courseCode: s.courseId?.courseCode,
                courseName: s.courseId?.courseName,
                scheduleType: s.type,
                semester: s.semester,
                ...summary,
                // shouldBan chỉ là cảnh báo; banned mới là quyết định đã duyệt
                banned: !!banned,
            });
        }

        res.json({ success: true, count: rows.length, data: rows });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================================
// ADMIN
// ============================================================

// GET /api/attendance/exam-bans — danh sách đề nghị cấm thi
exports.listBans = async (req, res) => {
    try {
        const { status = 'pending', semester } = req.query;
        const filter = {};
        if (status !== 'all') filter.status = status;
        if (semester) filter.semester = semester;

        const data = await ExamBan.find(filter)
            .populate('studentId', 'fullName studentId email class')
            .populate('courseId', 'courseCode courseName')
            .populate('proposedBy', 'fullName degree')
            .populate('reviewedBy', 'fullName')
            .sort({ proposedAt: -1 })
            .lean();

        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// PUT /api/attendance/exam-bans/:id/review — admin duyệt hoặc từ chối
exports.reviewBan = async (req, res) => {
    try {
        const { decision, reviewNote = '' } = req.body;

        if (!['approved', 'rejected'].includes(decision)) {
            return res.status(400).json({
                success: false,
                message: 'Quyết định phải là approved hoặc rejected',
            });
        }

        const ban = await ExamBan.findById(req.params.id);
        if (!ban) {
            return res.status(404).json({ success: false, message: 'Không tìm thấy đề nghị' });
        }
        if (ban.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: 'Đề nghị này đã được xử lý',
            });
        }

        ban.status = decision;
        ban.reviewedBy = req.user._id;
        ban.reviewedAt = new Date();
        ban.reviewNote = reviewNote;
        await ban.save();

           if (decision === 'approved') {
       require('../utils/notify').toUsers([ban.studentId], {
           category: 'attendance', priority: 'high',
           title: 'Bạn bị cấm thi một môn',
           body: `Vắng không phép ${ban.unexcusedCount}/${ban.totalSessions} buổi. ${reviewNote}`,
           link: '/tabs/AttendanceScreen', dedupeKey: `ban:${ban._id}`,
       });
   }

        res.json({
            success: true,
            message: decision === 'approved' ? 'Đã duyệt cấm thi' : 'Đã từ chối đề nghị',
            data: ban,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// GET /api/attendance/overview — tổng quan cho admin
exports.getOverview = async (req, res) => {
    try {
        const { semester } = req.query;
        const filter = semester ? { semester } : {};

        const [activeSessions, closedSessions, pendingBans, approvedBans] = await Promise.all([
            AttendanceSession.countDocuments({ ...filter, status: 'active' }),
            AttendanceSession.countDocuments({ ...filter, status: 'closed' }),
            ExamBan.countDocuments({ ...filter, status: 'pending' }),
            ExamBan.countDocuments({ ...filter, status: 'approved' }),
        ]);

        res.json({
            success: true,
            data: { activeSessions, closedSessions, pendingBans, approvedBans },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};