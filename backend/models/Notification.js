// models/Notification.js — Một thông báo gửi tới MỘT người
//
// Mỗi người nhận một bản ghi riêng (fan-out): truy vấn "thông báo của tôi"
// và "số chưa đọc" chỉ cần lọc theo userId, có index, rất nhanh. Thông báo
// gửi cả lớp 40 người là 40 bản ghi — nhỏ với MongoDB.
//
// batchId gom các bản ghi của cùng MỘT lần gửi, để admin xem lại lịch sử
// ("đã gửi cho 412 người, 230 người đã đọc") và thu hồi được.

const mongoose = require('mongoose');

const CATEGORIES = ['announcement', 'schedule', 'tuition', 'grade', 'attendance', 'request', 'system'];

const notificationSchema = new mongoose.Schema(
    {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

        category: { type: String, enum: CATEGORIES, default: 'announcement' },
        title: { type: String, required: true, trim: true, maxlength: 150 },
        body: { type: String, trim: true, default: '', maxlength: 2000 },

        // Màn hình trong app mở ra khi bấm vào, vd '/tabs/TuitionScreen'
        link: { type: String, trim: true, default: '' },
        priority: { type: String, enum: ['normal', 'high'], default: 'normal' },

        readAt: { type: Date, default: null },

        batchId: { type: String, default: null },
        // null = hệ thống tự gửi
        sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

        // Chống gửi trùng: cùng người + cùng khoá thì chỉ có một bản.
        // VD 'pay:<paymentId>' — VNPay báo về hai lần vẫn chỉ một thông báo.
        dedupeKey: { type: String, default: undefined },
    },
    { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });
notificationSchema.index({ batchId: 1 });
notificationSchema.index(
    { userId: 1, dedupeKey: 1 },
    { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } }
);

notificationSchema.statics.CATEGORIES = CATEGORIES;

module.exports = mongoose.model('Notification', notificationSchema);
