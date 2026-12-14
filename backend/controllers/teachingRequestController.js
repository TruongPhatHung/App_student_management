// controllers/teachingRequestController.js
//
// Giảng viên xin nghỉ hoặc đổi một buổi dạy; admin duyệt hoặc từ chối.
//
//   Duyệt XIN NGHỈ  -> buổi học bị XOÁ khỏi lịch. Buổi đã nghỉ không được
//                      tính vào tổng số buổi khi xét chuyên cần — đúng ý.
//   Duyệt ĐỔI LỊCH  -> buổi học được SỬA sang ngày/tiết/phòng mới, sau khi
//                      kiểm tra trùng LẠI (lịch có thể đã đổi kể từ lúc gửi).

const TeachingRequest = require('../models/TeachingRequest');
const Schedule = require('../models/Schedule');
const { AttendanceSession } = require('../models/Attendance');
const {
    slotTimes,
    validatePeriods,
    todayVN,
    dayKey,
    isValidDay,
    findConflicts,
} = require('../utils/scheduleSlot');

const notify = require('../utils/notify');

const LOOKAHEAD_DAYS = 60;

// ---- Nội dung thông báo ----
const dmy = (day) => String(day || '').slice(0, 10).split('-').reverse().join('/');
const slotText = (x) =>
    x ? `${dmy(x.specificDate)}, tiết ${x.startPeriod}–${x.endPeriod}${x.room ? `, phòng ${x.room}` : ''}` : '';
const courseText = (r) => r.original?.courseName || r.original?.courseCode || 'môn học';

const fail = (res, code, message, extra = {}) =>
    res.status(code).json({ success: false, message, ...extra });

const serverError = (res, error, message) => {
    console.error(message, error);
    return fail(res, 500, message);
};

const meId = (req) => req.user._id || req.user.id;

const addDays = (day, n) =>
    new Date(new Date(`${day}T00:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);

/** Buổi học đã có điểm danh thì coi như đã diễn ra — không xin nghỉ/đổi được nữa */
const hasAttendance = (scheduleId) => AttendanceSession.exists({ scheduleId });

const populateRequest = (q) =>
    q
        .populate('lecturerId', 'fullName lecturerId email')
        .populate('reviewedBy', 'fullName')
        .sort({ createdAt: -1 })
        .lean();

// ============================================================
// [GIẢNG VIÊN] GET /api/teaching-requests/my-sessions
// Các buổi dạy sắp tới, kèm cờ đã có đề nghị đang chờ chưa
// ============================================================
exports.getMySessions = async (req, res) => {
    try {
        const today = todayVN();
        const until = addDays(today, LOOKAHEAD_DAYS);

        const sessions = await Schedule.find({
            lecturerId: meId(req),
            type: { $ne: 'exam' },
        })
            .populate('courseId', 'courseCode courseName')
            .select('courseId specificDate startPeriod endPeriod room targetClass targetGroup type semester')
            .lean();

        // Lọc ngày ở JS: specificDate có thể là String hoặc Date tuỳ schema
        const upcoming = sessions
            .map((s) => ({ ...s, day: dayKey(s.specificDate) }))
            .filter((s) => s.day >= today && s.day <= until)
            .sort((a, b) => a.day.localeCompare(b.day) || (a.startPeriod || 0) - (b.startPeriod || 0));

        const pending = await TeachingRequest.find({
            scheduleId: { $in: upcoming.map((s) => s._id) },
            status: 'pending',
        })
            .select('scheduleId type')
            .lean();
        const pendingBy = new Map(pending.map((p) => [String(p.scheduleId), p.type]));

        res.json({
            success: true,
            data: upcoming.map((s) => ({
                _id: s._id,
                courseCode: s.courseId?.courseCode || '',
                courseName: s.courseId?.courseName || 'Môn học',
                specificDate: s.day,
                startPeriod: s.startPeriod,
                endPeriod: s.endPeriod,
                room: s.room,
                targetClass: s.targetClass,
                targetGroup: s.targetGroup,
                type: s.type,
                semester: s.semester,
                pendingType: pendingBy.get(String(s._id)) || null,
            })),
        });
    } catch (error) {
        serverError(res, error, 'Không tải được lịch dạy');
    }
};

// ============================================================
// [GIẢNG VIÊN] POST /api/teaching-requests
// body: { scheduleId, type, reason, proposed?: { specificDate, startPeriod, endPeriod, room } }
// ============================================================
exports.createRequest = async (req, res) => {
    try {
        const { scheduleId, type, reason = '', proposed = {} } = req.body;

        if (!['leave', 'reschedule'].includes(type)) return fail(res, 400, 'Loại đề nghị không hợp lệ');
        if (String(reason).trim().length < 5) return fail(res, 400, 'Vui lòng nêu lý do (ít nhất 5 ký tự)');

        // Chỉ buổi CỦA MÌNH — không nhận lecturerId từ máy khách
        const schedule = await Schedule.findOne({ _id: scheduleId, lecturerId: meId(req) })
            .populate('courseId', 'courseCode courseName')
            .lean();
        if (!schedule) return fail(res, 403, 'Bạn không phụ trách buổi học này');
        if (schedule.type === 'exam') {
            return fail(res, 400, 'Lịch thi do phòng đào tạo điều phối, không đổi qua đây được');
        }

        const day = dayKey(schedule.specificDate);
        if (day < todayVN()) return fail(res, 400, 'Buổi học này đã qua');
        if (await hasAttendance(schedule._id)) {
            return fail(res, 400, 'Buổi này đã điểm danh, coi như đã dạy — không xin nghỉ/đổi được nữa');
        }

        let proposedSlot;

        if (type === 'reschedule') {
            const sp = Number(proposed.startPeriod);
            const ep = Number(proposed.endPeriod);
            const newDay = String(proposed.specificDate || '');
            const room = String(proposed.room || schedule.room || '').trim();

            if (!isValidDay(newDay)) return fail(res, 400, 'Ngày đề xuất không hợp lệ');
            if (newDay < todayVN()) return fail(res, 400, 'Không đổi sang ngày đã qua');
            const periodError = validatePeriods(sp, ep);
            if (periodError) return fail(res, 400, periodError);
            if (!room) return fail(res, 400, 'Thiếu phòng học');

            if (
                newDay === day &&
                sp === schedule.startPeriod &&
                ep === schedule.endPeriod &&
                room === schedule.room
            ) {
                return fail(res, 400, 'Lịch đề xuất giống hệt lịch hiện tại');
            }

            // Kiểm tra trùng ngay lúc gửi, để admin không nhận đề nghị bất khả thi
            const conflicts = await findConflicts({
                day: newDay,
                startPeriod: sp,
                endPeriod: ep,
                room,
                lecturerId: meId(req),
                targetClass: schedule.targetClass,
                targetGroup: schedule.targetGroup,
                excludeId: schedule._id,
            });
            if (conflicts.length > 0) {
                return fail(res, 409, 'Lịch đề xuất bị trùng', { conflicts });
            }

            proposedSlot = { specificDate: newDay, startPeriod: sp, endPeriod: ep, room };
        }

        const request = await TeachingRequest.create({
            lecturerId: meId(req),
            scheduleId: schedule._id,
            type,
            reason: String(reason).trim(),
            original: {
                courseCode: schedule.courseId?.courseCode || '',
                courseName: schedule.courseId?.courseName || '',
                targetClass: schedule.targetClass,
                targetGroup: schedule.targetGroup,
                semester: schedule.semester,
                type: schedule.type,
                specificDate: day,
                startPeriod: schedule.startPeriod,
                endPeriod: schedule.endPeriod,
                room: schedule.room,
            },
            proposed: proposedSlot,
        });

        // Báo admin có đề nghị mới (không chờ — gửi lỗi cũng không ảnh hưởng)
        notify.toAdmins({
            category: 'request',
            title: type === 'leave' ? 'Đề nghị xin nghỉ dạy mới' : 'Đề nghị đổi lịch dạy mới',
            body: `${req.user.fullName || 'Giảng viên'} — ${courseText(request)} lớp ${request.original.targetClass}, ${slotText(request.original)}. Lý do: ${request.reason}`,
            link: '/admin/teaching-requests',
            dedupeKey: `treq:${request._id}`,
        });

        res.status(201).json({ success: true, message: 'Đã gửi đề nghị', data: request });
    } catch (error) {
        if (error.code === 11000) {
            return fail(res, 400, 'Buổi này đã có một đề nghị đang chờ duyệt');
        }
        if (error.name === 'ValidationError') {
            return fail(res, 400, Object.values(error.errors)[0]?.message || 'Dữ liệu không hợp lệ');
        }
        serverError(res, error, 'Không gửi được đề nghị');
    }
};

// ============================================================
// [GIẢNG VIÊN] GET /api/teaching-requests/mine
// ============================================================
exports.getMyRequests = async (req, res) => {
    try {
        const data = await populateRequest(TeachingRequest.find({ lecturerId: meId(req) }).limit(100));
        res.json({ success: true, data });
    } catch (error) {
        serverError(res, error, 'Không tải được đề nghị');
    }
};

// ============================================================
// [GIẢNG VIÊN] PATCH /api/teaching-requests/:id/cancel
// ============================================================
exports.cancelRequest = async (req, res) => {
    try {
        const updated = await TeachingRequest.findOneAndUpdate(
            { _id: req.params.id, lecturerId: meId(req), status: 'pending' },
            { $set: { status: 'cancelled' } },
            { new: true }
        );
        if (!updated) return fail(res, 400, 'Đề nghị không còn ở trạng thái chờ duyệt');
        res.json({ success: true, message: 'Đã huỷ đề nghị' });
    } catch (error) {
        serverError(res, error, 'Không huỷ được đề nghị');
    }
};

// ============================================================
// [ADMIN] GET /api/teaching-requests?status=pending
// ============================================================
exports.getAll = async (req, res) => {
    try {
        const { status } = req.query;
        const filter = {};
        if (status && status !== 'all') filter.status = status;

        const [data, counts] = await Promise.all([
            populateRequest(TeachingRequest.find(filter).limit(300)),
            TeachingRequest.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
        ]);

        const countBy = Object.fromEntries(counts.map((c) => [c._id, c.n]));
        res.json({
            success: true,
            data,
            counts: {
                pending: countBy.pending || 0,
                approved: countBy.approved || 0,
                rejected: countBy.rejected || 0,
                cancelled: countBy.cancelled || 0,
            },
        });
    } catch (error) {
        serverError(res, error, 'Không tải được danh sách đề nghị');
    }
};

// ============================================================
// [ADMIN] PATCH /api/teaching-requests/:id/approve
// body: { note?, room? }  — room: admin đổi sang phòng khác nếu phòng đề xuất bận
// ============================================================
exports.approve = async (req, res) => {
    const { note = '', room: overrideRoom } = req.body || {};

    // Giành quyền xử lý trước: đổi pending -> approved trong MỘT lệnh.
    // Hai admin bấm duyệt cùng lúc thì chỉ một người giành được, người kia
    // nhận thông báo "đã được xử lý" — không bao giờ sửa lịch hai lần.
    const request = await TeachingRequest.findOneAndUpdate(
        { _id: req.params.id, status: 'pending' },
        {
            $set: {
                status: 'approved',
                reviewedBy: meId(req),
                reviewedAt: new Date(),
                reviewNote: String(note).trim(),
            },
        },
        { new: true }
    ).catch(() => null);

    if (!request) return fail(res, 400, 'Đề nghị không còn chờ duyệt (có thể người khác vừa xử lý)');

    // Có lỗi ở bước sau thì trả đề nghị về trạng thái chờ
    const rollback = () =>
        TeachingRequest.updateOne(
            { _id: request._id },
            { $set: { status: 'pending' }, $unset: { reviewedBy: 1, reviewedAt: 1 } }
        ).catch(() => { });

    try {
        const schedule = await Schedule.findById(request.scheduleId);
        if (!schedule) {
            await rollback();
            return fail(res, 404, 'Buổi học gốc không còn trong lịch — hãy từ chối đề nghị này');
        }
        if (await hasAttendance(schedule._id)) {
            await rollback();
            return fail(res, 400, 'Buổi này đã được điểm danh — không nghỉ/đổi được nữa. Hãy từ chối đề nghị.');
        }

        // ---------- Xin nghỉ: xoá buổi ----------
        if (request.type === 'leave') {
            await Schedule.deleteOne({ _id: schedule._id });

            notify.toSchedule(schedule, {
                category: 'schedule',
                priority: 'high',
                title: `Nghỉ học: ${courseText(request)}`,
                body: `Buổi ${slotText(request.original)} được nghỉ theo đề nghị của giảng viên.`,
                link: '/tabs/ScheduleScreen',
                dedupeKey: `treq:${request._id}:class`,
            });
            notify.toUsers([request.lecturerId], {
                category: 'request',
                title: 'Đề nghị xin nghỉ đã được duyệt',
                body: `${courseText(request)} — ${slotText(request.original)}. Sinh viên đã được báo nghỉ.${request.reviewNote ? ` Ghi chú: ${request.reviewNote}` : ''}`,
                link: '/lecturer/LE_TeachingRequestScreen',
                dedupeKey: `treq:${request._id}:lec`,
            });
            return res.json({ success: true, message: 'Đã duyệt — buổi học được huỷ khỏi lịch' });
        }

        // ---------- Đổi lịch: kiểm tra trùng LẠI rồi sửa ----------
        const p = request.proposed;
        const room = String(overrideRoom || p.room || '').trim();

        const conflicts = await findConflicts({
            day: p.specificDate,
            startPeriod: p.startPeriod,
            endPeriod: p.endPeriod,
            room,
            lecturerId: schedule.lecturerId,
            targetClass: schedule.targetClass,
            targetGroup: schedule.targetGroup,
            excludeId: schedule._id,
        });
        if (conflicts.length > 0) {
            await rollback();
            return fail(res, 409, 'Lịch mới bị trùng — có thể đổi sang phòng khác rồi duyệt lại', {
                conflicts,
            });
        }

        schedule.specificDate = p.specificDate;
        schedule.startPeriod = p.startPeriod;
        schedule.endPeriod = p.endPeriod;
        schedule.room = room;
        // Các trường giờ cũ của mô hình ca học — màn nào còn đọc chúng vẫn đúng
        const times = slotTimes(p.startPeriod, p.endPeriod);
        if ('startTime' in schedule.toObject()) schedule.startTime = times.startTime;
        if ('endTime' in schedule.toObject()) schedule.endTime = times.endTime;
        if ('session' in schedule.toObject()) schedule.session = times.session;
        await schedule.save();

        await TeachingRequest.updateOne(
            { _id: request._id },
            { $set: { final: { ...(p.toObject ? p.toObject() : p), room } } }
        );

        const finalSlot = { ...(p.toObject ? p.toObject() : p), room };
        notify.toSchedule(schedule, {
            category: 'schedule',
            priority: 'high',
            title: `Đổi lịch: ${courseText(request)}`,
            body: `Buổi ${slotText(request.original)} chuyển sang ${slotText(finalSlot)}.`,
            link: '/tabs/ScheduleScreen',
            dedupeKey: `treq:${request._id}:class`,
        });
        notify.toUsers([request.lecturerId], {
            category: 'request',
            title: 'Đề nghị đổi lịch đã được duyệt',
            body: `${courseText(request)}: lịch mới ${slotText(finalSlot)}.${room !== p.room ? ' Admin đã đổi sang phòng khác.' : ''}`,
            link: '/lecturer/LE_TeachingRequestScreen',
            dedupeKey: `treq:${request._id}:lec`,
        });
        res.json({ success: true, message: 'Đã duyệt — buổi học đã chuyển sang lịch mới' });
    } catch (error) {
        await rollback();
        serverError(res, error, 'Không duyệt được đề nghị');
    }
};

// ============================================================
// [ADMIN] PATCH /api/teaching-requests/:id/reject
// body: { note } — bắt buộc, giảng viên cần biết vì sao
// ============================================================
exports.reject = async (req, res) => {
    try {
        const note = String(req.body?.note || '').trim();
        if (note.length < 3) return fail(res, 400, 'Vui lòng ghi lý do từ chối');

        const updated = await TeachingRequest.findOneAndUpdate(
            { _id: req.params.id, status: 'pending' },
            {
                $set: {
                    status: 'rejected',
                    reviewedBy: meId(req),
                    reviewedAt: new Date(),
                    reviewNote: note,
                },
            },
            { new: true }
        );
        if (!updated) return fail(res, 400, 'Đề nghị không còn chờ duyệt');

        notify.toUsers([updated.lecturerId], {
            category: 'request',
            title: updated.type === 'leave' ? 'Đề nghị xin nghỉ bị từ chối' : 'Đề nghị đổi lịch bị từ chối',
            body: `${courseText(updated)} — ${slotText(updated.original)}. Lý do: ${note}`,
            link: '/lecturer/LE_TeachingRequestScreen',
            dedupeKey: `treq:${updated._id}:lec`,
        });

        res.json({ success: true, message: 'Đã từ chối đề nghị' });
    } catch (error) {
        serverError(res, error, 'Không từ chối được đề nghị');
    }
};
