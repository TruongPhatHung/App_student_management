// models/TrainingPoint.js
//
// Điểm rèn luyện của MỘT sinh viên trong MỘT học kỳ.
//
// Trước đây điểm rèn luyện là một trường duy nhất trên User, nên chấm
// điểm HK2 sẽ ghi đè mất điểm HK1 — cùng loại lỗi với startPeriod hồi
// trước: một ô nhớ dùng cho nhiều kỳ. Tách ra collection riêng để mỗi
// học kỳ có bản ghi của nó, và còn tra lại được lịch sử.

const mongoose = require('mongoose');

const trainingPointSchema = new mongoose.Schema({
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },

    // Định dạng 'HK1 2026' — GIỐNG semester của Schedule và Grade.
    // Ba nơi lệch định dạng là không bao giờ ghép được dữ liệu với nhau.
    semester: {
        type: String,
        required: true,
        trim: true,
    },

    point: {
        type: Number,
        required: [true, 'Thiếu điểm rèn luyện'],
        min: [0, 'Điểm rèn luyện không được âm'],
        max: [100, 'Điểm rèn luyện tối đa là 100'],
    },

    // Ghi chú của admin: lý do trừ điểm, khen thưởng...
    note: {
        type: String,
        trim: true,
        default: '',
    },

    // Ai chấm — cần khi sinh viên khiếu nại
    gradedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
}, {
    timestamps: true,
});

// Một sinh viên chỉ có MỘT điểm rèn luyện cho mỗi học kỳ.
// Để database chặn, không dựa vào kiểm tra ở tầng ứng dụng —
// hai request tới cùng lúc sẽ lọt qua findOne rồi tạo hai bản ghi.
trainingPointSchema.index({ studentId: 1, semester: 1 }, { unique: true });

// Phục vụ màn tổng kết: lấy điểm cả lớp trong một học kỳ
trainingPointSchema.index({ semester: 1 });

/** Điểm rèn luyện của một sinh viên qua các kỳ, mới nhất trước */
trainingPointSchema.statics.historyOf = function (studentId) {
    return this.find({ studentId }).sort({ semester: -1 }).lean();
};

module.exports = mongoose.model('TrainingPoint', trainingPointSchema);