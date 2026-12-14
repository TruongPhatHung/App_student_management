// models/ExamBan.js
//
// Cấm thi là một QUYẾT ĐỊNH CÓ NGƯỜI DUYỆT, không phải một cờ boolean.
// Giảng viên đề nghị (pending) → admin duyệt (approved) hoặc từ chối (rejected).
// Lưu cả số liệu tại thời điểm đề nghị để sau này còn đối chiếu được,
// kể cả khi điểm danh bị sửa về sau.

const mongoose = require('mongoose');

const examBanSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    courseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: true,
    },
    scheduleId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Schedule',
        default: null,
    },
    semester: { type: String, required: true, trim: true },
    targetClass: { type: String, required: true, trim: true },

    scheduleType: {
        type: String,
        enum: ['theory', 'practice'],
        required: true,
    },

    // ----- Số liệu chốt tại thời điểm giảng viên đề nghị -----
    totalSessions: { type: Number, required: true, min: 0 },
    presentCount: { type: Number, default: 0, min: 0 },
    lateCount: { type: Number, default: 0, min: 0 },
    excusedCount: { type: Number, default: 0, min: 0 },
    // Số buổi vắng KHÔNG PHÉP — con số quyết định cấm thi.
    // Vắng có phép vẫn hiện trong thống kê nhưng không tính vào đây.
    unexcusedCount: { type: Number, required: true, min: 0 },
    // Ngưỡng áp dụng lúc đề nghị (1 với thực hành, 3 với lý thuyết)
    threshold: { type: Number, required: true, min: 0 },

    reason: { type: String, trim: true, default: '' },

    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'cancelled'],
        default: 'pending',
    },

    proposedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    proposedAt: { type: Date, default: Date.now },

    reviewedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
    reviewedAt: { type: Date, default: null },
    reviewNote: { type: String, trim: true, default: '' },
}, { timestamps: true });

// Một sinh viên chỉ có một đề nghị đang chờ cho mỗi môn mỗi học kỳ.
// Đề nghị đã duyệt / từ chối thì không chặn, để còn đề nghị lại được
// nếu sinh viên bổ sung đơn xin phép.
examBanSchema.index(
    { studentId: 1, courseId: 1, semester: 1, status: 1 },
    { unique: true, partialFilterExpression: { status: 'pending' } }
);

examBanSchema.index({ status: 1, proposedAt: -1 });
examBanSchema.index({ semester: 1, targetClass: 1 });

/** Sinh viên này có đang bị cấm thi môn đó không */
examBanSchema.statics.isBanned = function (studentId, courseId, semester) {
    return this.exists({ studentId, courseId, semester, status: 'approved' });
};

module.exports = mongoose.model('ExamBan', examBanSchema);