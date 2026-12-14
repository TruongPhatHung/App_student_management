// utils/scheduleSlot.js
//
// Tiện ích cho một "ô lịch" (ngày + khoảng tiết + phòng):
//   - Giờ của từng tiết (PHẢI khớp constants/periods.ts bên frontend)
//   - Ngày theo giờ Việt Nam
//   - Tìm trùng lịch, có loại trừ chính buổi đang đổi

const Schedule = require('../models/Schedule');

// ---- Bảng tiết: sao y constants/periods.ts. Sửa một bên thì sửa cả hai. ----
const PERIODS = {
    1: ['07:00', '07:50'], 2: ['07:50', '08:40'], 3: ['08:40', '09:30'],
    4: ['09:45', '10:35'], 5: ['10:35', '11:25'],
    6: ['13:20', '14:10'], 7: ['14:10', '15:00'], 8: ['15:00', '15:50'],
    9: ['16:05', '16:55'], 10: ['16:55', '17:45'],
    11: ['18:20', '19:05'], 12: ['19:05', '19:55'], 13: ['19:55', '20:45'],
};
const MIN_PERIOD = 1;
const MAX_PERIOD = 13;

const sessionOf = (p) => (p <= 5 ? 'morning' : p <= 10 ? 'afternoon' : 'evening');

/** Giờ bắt đầu/kết thúc và buổi — để cập nhật cả các trường cũ của Schedule */
const slotTimes = (sp, ep) => ({
    startTime: PERIODS[sp]?.[0],
    endTime: PERIODS[ep]?.[1],
    // Khoảng tiết vắt qua hai buổi thì lấy buổi bắt đầu
    session: sessionOf(sp),
});

/** Kiểm tra khoảng tiết. Trả về chuỗi lỗi, hoặc null nếu hợp lệ. */
const validatePeriods = (sp, ep) => {
    if (!Number.isInteger(sp) || !Number.isInteger(ep)) return 'Tiết học không hợp lệ';
    if (sp < MIN_PERIOD || ep > MAX_PERIOD) return `Tiết phải từ ${MIN_PERIOD} đến ${MAX_PERIOD}`;
    if (sp > ep) return 'Tiết bắt đầu phải nhỏ hơn hoặc bằng tiết kết thúc';
    return null;
};

/** 'YYYY-MM-DD' hôm nay theo giờ Việt Nam — máy chủ thuê thường chạy UTC */
const todayVN = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

/**
 * Ngày của một buổi học về 'YYYY-MM-DD'.
 * Giữ đúng cách cả app đang đọc: 10 ký tự đầu của chuỗi ISO.
 */
const dayKey = (v) => {
    if (!v) return '';
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v).slice(0, 10);
};

const isValidDay = (s) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return false;
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

/**
 * Điều kiện "cùng ngày" cho truy vấn, chạy được dù specificDate trong
 * schema là String hay Date. Không biết chắc kiểu trong models/Schedule.js
 * thì hỏi cả hai — Mongoose tự ép kiểu theo schema, vế không hợp bỏ qua.
 */
const sameDayQuery = (day) => {
    const start = new Date(`${day}T00:00:00Z`);
    const end = new Date(start.getTime() + 24 * 3600 * 1000);
    return { $or: [{ specificDate: day }, { specificDate: { $gte: start, $lt: end } }] };
};

const idStr = (v) => String(v?._id || v || '');

/**
 * Tìm các buổi trùng với một ô lịch.
 *
 * Trùng khi cùng ngày, khoảng tiết giao nhau, VÀ một trong:
 *   - cùng phòng
 *   - cùng giảng viên (dạy hoặc coi thi)
 *   - cùng lớp, trừ khi hai buổi là hai nhóm thực hành khác nhau
 *
 * @returns {Promise<string[]>} danh sách lý do, rỗng nếu không trùng
 */
async function findConflicts({
    day,
    startPeriod,
    endPeriod,
    room,
    lecturerId,
    targetClass,
    targetGroup = 'all',
    excludeId,
}) {
    const who = [];
    if (room) who.push({ room });
    if (lecturerId) who.push({ lecturerId }, { invigilatorIds: lecturerId });
    if (targetClass) who.push({ targetClass });

    const filter = {
        $and: [
            sameDayQuery(day),
            // Công thức giao khoảng: aFrom <= bTo && bFrom <= aTo
            { startPeriod: { $lte: endPeriod } },
            { endPeriod: { $gte: startPeriod } },
            { $or: who },
        ],
    };
    if (excludeId) filter._id = { $ne: excludeId };

    const hits = await Schedule.find(filter)
        .populate('courseId', 'courseCode courseName')
        .select('room lecturerId invigilatorIds targetClass targetGroup startPeriod endPeriod type courseId')
        .lean();

    const reasons = [];
    for (const h of hits) {
        const label = `${h.courseId?.courseName || 'một buổi khác'} (tiết ${h.startPeriod}-${h.endPeriod})`;

        if (room && h.room === room) reasons.push(`Phòng ${room} đã có ${label}`);

        if (lecturerId) {
            if (idStr(h.lecturerId) === idStr(lecturerId)) {
                reasons.push(`Giảng viên đã dạy ${label}`);
            } else if ((h.invigilatorIds || []).some((x) => idStr(x) === idStr(lecturerId))) {
                reasons.push(`Giảng viên đang coi thi ${label}`);
            }
        }

        if (targetClass && h.targetClass === targetClass) {
            const a = targetGroup || 'all';
            const b = h.targetGroup || 'all';
            // Hai nhóm thực hành khác nhau của cùng lớp học song song được
            if (a === 'all' || b === 'all' || a === b) {
                reasons.push(`Lớp ${targetClass} đã có ${label}`);
            }
        }
    }
    return [...new Set(reasons)];
}

module.exports = {
    PERIODS,
    MIN_PERIOD,
    MAX_PERIOD,
    slotTimes,
    validatePeriods,
    todayVN,
    dayKey,
    isValidDay,
    sameDayQuery,
    findConflicts,
};