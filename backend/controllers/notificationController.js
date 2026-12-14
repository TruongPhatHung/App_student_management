// controllers/notificationController.js — Thông báo trong app

const mongoose = require('mongoose');
const Notification = require('../models/Notification');
const User = require('../models/User');
const notify = require('../utils/notify');

const optional = (path) => {
    try {
        return require(path);
    } catch (e) {
        if (e.code === 'MODULE_NOT_FOUND') return null;
        throw e;
    }
};
const Department = optional('../models/Department');

const fail = (res, code, message, extra = {}) => res.status(code).json({ success: false, message, ...extra });
const serverError = (res, error, message) => {
    console.error(message, error);
    return fail(res, 500, message);
};
const meId = (req) => req.user._id || req.user.id;
const isId = (v) => mongoose.Types.ObjectId.isValid(String(v || ''));

// ============================================================
// NGƯỜI DÙNG — thông báo của chính mình
// ============================================================

// GET /api/notifications?before=<id>&limit=20&unread=1&category=tuition
exports.getMine = async (req, res) => {
    try {
        const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
        const filter = { userId: meId(req) };
        if (req.query.unread === '1') filter.readAt = null;
        if (req.query.category && Notification.CATEGORIES.includes(req.query.category)) {
            filter.category = req.query.category;
        }
        // Phân trang theo _id: ổn định kể cả khi có thông báo mới chen vào đầu
        if (isId(req.query.before)) filter._id = { $lt: new mongoose.Types.ObjectId(String(req.query.before)) };

        const [rows, unread] = await Promise.all([
            Notification.find(filter)
                .sort({ _id: -1 })
                .limit(limit + 1)
                .select('-dedupeKey -userId')
                .populate('sender', 'fullName role')
                .lean(),
            Notification.countDocuments({ userId: meId(req), readAt: null }),
        ]);

        const hasMore = rows.length > limit;
        const data = rows.slice(0, limit);
        res.json({
            success: true,
            data,
            unread,
            nextCursor: hasMore ? String(data[data.length - 1]._id) : null,
        });
    } catch (error) {
        serverError(res, error, 'Không tải được thông báo');
    }
};

// GET /api/notifications/unread-count — gọi thường xuyên, nên thật nhẹ
exports.unreadCount = async (req, res) => {
    try {
        const count = await Notification.countDocuments({ userId: meId(req), readAt: null });
        res.json({ success: true, count });
    } catch (error) {
        serverError(res, error, 'Không đếm được thông báo');
    }
};

// PATCH /api/notifications/:id/read
exports.markRead = async (req, res) => {
    try {
        if (!isId(req.params.id)) return fail(res, 400, 'Mã thông báo không hợp lệ');
        await Notification.updateOne(
            { _id: req.params.id, userId: meId(req), readAt: null },
            { $set: { readAt: new Date() } }
        );
        res.json({ success: true });
    } catch (error) {
        serverError(res, error, 'Không cập nhật được');
    }
};

// PATCH /api/notifications/read-all
exports.markAllRead = async (req, res) => {
    try {
        const r = await Notification.updateMany({ userId: meId(req), readAt: null }, { $set: { readAt: new Date() } });
        res.json({ success: true, updated: r.modifiedCount ?? 0 });
    } catch (error) {
        serverError(res, error, 'Không cập nhật được');
    }
};

// DELETE /api/notifications/:id
exports.removeMine = async (req, res) => {
    try {
        if (!isId(req.params.id)) return fail(res, 400, 'Mã thông báo không hợp lệ');
        await Notification.deleteOne({ _id: req.params.id, userId: meId(req) });
        res.json({ success: true });
    } catch (error) {
        serverError(res, error, 'Không xoá được');
    }
};

// ============================================================
// ADMIN — gửi thông báo
// ============================================================

const AUDIENCE_TYPES = ['all', 'role', 'class', 'department', 'users'];

function readAudience(body = {}) {
    const a = body.audience || {};
    if (!AUDIENCE_TYPES.includes(a.type)) return { error: 'Chọn đối tượng nhận' };
    const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => String(x).trim()).filter(Boolean);
    return {
        audience: {
            type: a.type,
            roles: list(a.roles),
            classes: list(a.classes),
            departmentIds: list(a.departmentIds).filter(isId),
            userIds: list(a.userIds).filter(isId),
        },
    };
}

// POST /api/notifications/send
// body: { title, body, category, priority, link, audience, dryRun }
exports.send = async (req, res) => {
    try {
        const title = String(req.body.title || '').trim();
        const body = String(req.body.body || '').trim();
        if (title.length < 3) return fail(res, 400, 'Tiêu đề ít nhất 3 ký tự');
        if (title.length > 150) return fail(res, 400, 'Tiêu đề tối đa 150 ký tự');
        if (body.length > 2000) return fail(res, 400, 'Nội dung tối đa 2000 ký tự');

        const { audience, error } = readAudience(req.body);
        if (error) return fail(res, 400, error);

        const recipients = await notify.resolveAudience(audience);
        if (req.body.dryRun) {
            return res.json({ success: true, dryRun: true, recipients: recipients.length });
        }
        if (!recipients.length) return fail(res, 400, 'Không có ai thuộc đối tượng đã chọn');

        const category = Notification.CATEGORIES.includes(req.body.category) ? req.body.category : 'announcement';
        const link = String(req.body.link || '').trim();
        // Chỉ cho mở màn hình trong app, không cho dán đường dẫn ra ngoài
        if (link && !link.startsWith('/')) return fail(res, 400, 'Liên kết phải là một màn hình trong app, bắt đầu bằng /');

        const r = await notify.toUsers(recipients, {
            category,
            title,
            body,
            link,
            priority: req.body.priority === 'high' ? 'high' : 'normal',
            senderId: meId(req),
        });

        res.status(201).json({
            success: true,
            message: `Đã gửi tới ${r.count} người`,
            data: { batchId: r.batchId, recipients: r.count },
        });
    } catch (error) {
        serverError(res, error, 'Không gửi được thông báo');
    }
};

// GET /api/notifications/sent — lịch sử các lần admin gửi
exports.listSent = async (req, res) => {
    try {
        const rows = await Notification.aggregate([
            { $match: { sender: { $ne: null }, batchId: { $ne: null } } },
            {
                $group: {
                    _id: '$batchId',
                    title: { $first: '$title' },
                    body: { $first: '$body' },
                    category: { $first: '$category' },
                    priority: { $first: '$priority' },
                    sender: { $first: '$sender' },
                    createdAt: { $min: '$createdAt' },
                    recipients: { $sum: 1 },
                    read: { $sum: { $cond: [{ $ne: ['$readAt', null] }, 1, 0] } },
                },
            },
            { $sort: { createdAt: -1 } },
            { $limit: 100 },
        ]);

        const senders = await User.find({ _id: { $in: rows.map((r) => r.sender) } }).select('fullName').lean();
        const nameOf = new Map(senders.map((s) => [String(s._id), s.fullName]));

        res.json({
            success: true,
            data: rows.map((r) => ({ ...r, batchId: r._id, senderName: nameOf.get(String(r.sender)) || '' })),
        });
    } catch (error) {
        serverError(res, error, 'Không tải được lịch sử gửi');
    }
};

// DELETE /api/notifications/sent/:batchId — thu hồi một lần gửi
exports.recall = async (req, res) => {
    try {
        const batchId = String(req.params.batchId || '');
        if (!/^[a-f0-9]{16}$/.test(batchId)) return fail(res, 400, 'Mã lần gửi không hợp lệ');
        const r = await Notification.deleteMany({ batchId, sender: { $ne: null } });
        res.json({ success: true, message: `Đã thu hồi ${r.deletedCount ?? 0} thông báo` });
    } catch (error) {
        serverError(res, error, 'Không thu hồi được');
    }
};

// GET /api/notifications/audience-options — danh sách lớp, ngành để chọn
exports.audienceOptions = async (req, res) => {
    try {
        const [classes, departments, students] = await Promise.all([
            User.distinct('class', { role: 'student', class: { $nin: ['', null] } }),
            Department ? Department.find().select('name code').sort({ name: 1 }).lean() : [],
            User.countDocuments({ role: 'student', isActive: { $ne: false } }),
        ]);
        res.json({
            success: true,
            data: { classes: classes.sort(), departments, students },
        });
    } catch (error) {
        serverError(res, error, 'Không tải được danh sách');
    }
};
