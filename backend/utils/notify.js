// utils/notify.js — Gửi thông báo trong app
//
// Dùng ở bất cứ controller nào:
//
//   const notify = require('../utils/notify');
//   await notify.toUsers([studentId], {
//       category: 'tuition',
//       title: 'Đã nhận 1.000.000đ học phí',
//       body: '...',
//       link: '/tabs/TuitionScreen',
//       dedupeKey: `pay:${payment._id}`,
//   });
//
// Gửi thông báo KHÔNG BAO GIỜ được làm hỏng việc chính: duyệt đổi lịch,
// ghi nhận tiền... đã xong thì thông báo lỗi cũng chỉ ghi log. Mọi hàm ở đây
// tự bắt lỗi và trả về số thông báo đã tạo.

const crypto = require('crypto');
const Notification = require('../models/Notification');
const User = require('../models/User');

const CHUNK = 1000;

const newBatchId = () => crypto.randomBytes(8).toString('hex');

const activeUser = { isActive: { $ne: false }, status: { $ne: 'inactive' } };

/**
 * Tạo thông báo cho danh sách người nhận.
 * @returns {Promise<{ count: number, batchId: string }>}
 */
async function toUsers(userIds, payload = {}) {
    const batchId = payload.batchId || newBatchId();
    const ids = [...new Set((userIds || []).filter(Boolean).map(String))];
    if (!ids.length || !payload.title) return { count: 0, batchId };

    const base = {
        category: payload.category || 'announcement',
        title: String(payload.title).slice(0, 150),
        body: String(payload.body || '').slice(0, 2000),
        link: payload.link || '',
        priority: payload.priority === 'high' ? 'high' : 'normal',
        batchId,
        sender: payload.senderId || null,
        ...(payload.dedupeKey ? { dedupeKey: payload.dedupeKey } : {}),
    };

    let count = 0;
    for (let i = 0; i < ids.length; i += CHUNK) {
        const docs = ids.slice(i, i + CHUNK).map((userId) => ({ ...base, userId }));
        try {
            const r = await Notification.insertMany(docs, { ordered: false });
            count += r.length;
        } catch (error) {
            // Trùng dedupeKey: bản đã có thì bỏ qua, các bản khác vẫn được ghi
            if (error.code === 11000 || error.writeErrors) {
                count += error.insertedDocs?.length ?? error.result?.insertedCount ?? 0;
            } else {
                console.error('[Thông báo] Không ghi được:', error.message);
            }
        }
    }
    return { count, batchId };
}

/**
 * Tìm danh sách người nhận theo đối tượng.
 *   { type: 'all' }                              mọi sinh viên
 *   { type: 'role', roles: ['lecturer'] }
 *   { type: 'class', classes: ['KTPM2311'] }
 *   { type: 'department', departmentIds: [...] }
 *   { type: 'users', userIds: [...] }
 */
async function resolveAudience(audience = {}) {
    const type = audience.type || 'all';
    let filter;
    switch (type) {
        case 'all':
            filter = { role: 'student' };
            break;
        case 'role': {
            const roles = (audience.roles || []).filter((r) => ['student', 'lecturer', 'admin'].includes(r));
            if (!roles.length) return [];
            filter = { role: { $in: roles } };
            break;
        }
        case 'class': {
            const classes = (audience.classes || []).map((c) => String(c).trim()).filter(Boolean);
            if (!classes.length) return [];
            filter = { role: 'student', class: { $in: classes } };
            break;
        }
        case 'department': {
            const ids = (audience.departmentIds || []).filter(Boolean);
            if (!ids.length) return [];
            filter = { role: 'student', departmentId: { $in: ids } };
            break;
        }
        case 'users':
            filter = { _id: { $in: (audience.userIds || []).filter(Boolean) } };
            break;
        default:
            return [];
    }
    const users = await User.find({ ...filter, ...activeUser }).select('_id').lean();
    return users.map((u) => String(u._id));
}

/**
 * Sinh viên học MỘT buổi học: lịch chia nhóm thì lấy đúng danh sách nhóm,
 * còn lại lấy cả lớp.
 */
async function studentsOfSchedule(schedule) {
    if (!schedule) return [];
    const group = schedule.targetGroup;
    if (group && group !== 'all' && Array.isArray(schedule.studentIds) && schedule.studentIds.length) {
        return schedule.studentIds.map(String);
    }
    if (!schedule.targetClass) return [];
    return resolveAudience({ type: 'class', classes: [schedule.targetClass] });
}

/** Bọc mọi hàm gửi: lỗi chỉ ghi log, trả về { count: 0 } */
const safe = (fn) => async (...args) => {
    try {
        return await fn(...args);
    } catch (error) {
        console.error('[Thông báo] Lỗi:', error.message);
        return { count: 0, batchId: null };
    }
};

module.exports = {
    newBatchId,
    resolveAudience,
    studentsOfSchedule,
    toUsers: safe(toUsers),
    toAudience: safe(async (audience, payload) => toUsers(await resolveAudience(audience), payload)),
    toAdmins: safe(async (payload) => toUsers(await resolveAudience({ type: 'role', roles: ['admin'] }), payload)),
    toSchedule: safe(async (schedule, payload) => toUsers(await studentsOfSchedule(schedule), payload)),
};
