// models/TuitionRate.js — Đơn giá học phí theo học kỳ
//
// Mỗi học kỳ một giá mặc định (departmentId = null). Ngành nào học phí
// khác thì thêm một dòng riêng cho ngành đó — dòng riêng thắng dòng mặc định.

const mongoose = require('mongoose');

const tuitionRateSchema = new mongoose.Schema(
    {
        semester: { type: String, required: true, trim: true }, // 'HK1 2026'
        departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },
        pricePerCredit: {
            type: Number,
            required: [true, 'Thiếu đơn giá'],
            min: [1000, 'Đơn giá quá thấp'],
            max: [50000000, 'Đơn giá quá cao'],
        },
        dueDate: { type: String, required: [true, 'Thiếu hạn nộp'] }, // 'YYYY-MM-DD'
        note: { type: String, trim: true, default: '' },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

tuitionRateSchema.index({ semester: 1, departmentId: 1 }, { unique: true });

module.exports = mongoose.model('TuitionRate', tuitionRateSchema);