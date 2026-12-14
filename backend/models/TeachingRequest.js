// models/TeachingRequest.js — Đề nghị xin nghỉ / đổi lịch dạy
//
// Giảng viên gửi, admin duyệt. Cùng mô hình "đề nghị – duyệt" với cấm thi.
//
// `original` chụp lại buổi học tại lúc gửi. Duyệt xin nghỉ sẽ XOÁ buổi học
// khỏi lịch, duyệt đổi lịch sẽ SỬA buổi học — nên không thể dựa vào
// scheduleId để xem lại lịch sử. Bản chụp giữ nguyên dù lịch đã đổi.

const mongoose = require('mongoose');

const slotSchema = new mongoose.Schema(
    {
        specificDate: { type: String }, // 'YYYY-MM-DD'
        startPeriod: { type: Number, min: 1, max: 13 },
        endPeriod: { type: Number, min: 1, max: 13 },
        room: { type: String, trim: true },
    },
    { _id: false }
);

const teachingRequestSchema = new mongoose.Schema(
    {
        lecturerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        scheduleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Schedule', required: true },

        type: { type: String, enum: ['leave', 'reschedule'], required: true },

        reason: {
            type: String,
            required: [true, 'Vui lòng nêu lý do'],
            trim: true,
            minlength: [5, 'Lý do quá ngắn'],
            maxlength: [500, 'Lý do không quá 500 ký tự'],
        },

        // Buổi học gốc, chụp lúc gửi
        original: {
            courseCode: String,
            courseName: String,
            targetClass: String,
            targetGroup: String,
            semester: String,
            // ⚠️ PHẢI viết { type: String }, không được viết `type: String`.
            // Trong object lồng nhau, khoá tên `type` bị Mongoose hiểu là
            // khai báo kiểu cho CẢ object -> `original` thành một String và
            // mọi lần lưu báo "Cast to string failed".
            type: { type: String },
            specificDate: String,
            startPeriod: Number,
            endPeriod: Number,
            room: String,
        },

        // Chỉ có khi type = 'reschedule'
        proposed: { type: slotSchema, default: undefined },

        status: {
            type: String,
            enum: ['pending', 'approved', 'rejected', 'cancelled'],
            default: 'pending',
        },

        reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        reviewedAt: Date,
        reviewNote: { type: String, trim: true, maxlength: 500, default: '' },

        // Lịch cuối cùng sau khi duyệt đổi lịch — admin có thể đổi phòng
        // khác với đề xuất, nên lưu riêng thay vì hiểu ngầm = proposed
        final: { type: slotSchema, default: undefined },
    },
    { timestamps: true }
);

// Mỗi buổi học chỉ có MỘT đề nghị đang chờ. Gửi hai lần là admin phải
// đoán cái nào mới đúng.
teachingRequestSchema.index(
    { scheduleId: 1 },
    { unique: true, partialFilterExpression: { status: 'pending' } }
);
teachingRequestSchema.index({ lecturerId: 1, createdAt: -1 });
teachingRequestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('TeachingRequest', teachingRequestSchema);