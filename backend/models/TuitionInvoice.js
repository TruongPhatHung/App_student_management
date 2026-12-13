// models/TuitionInvoice.js — Hoá đơn học phí: một sinh viên, một học kỳ
//
// Tiền lưu bằng SỐ NGUYÊN đồng. Không bao giờ dùng số lẻ cho tiền —
// 0.1 + 0.2 trong JavaScript ra 0.30000000000000004.

const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema(
    {
        courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
        courseCode: String,
        courseName: String,
        credits: { type: Number, min: 0 },
        unitPrice: { type: Number, min: 0 },
        amount: { type: Number, min: 0 },
    },
    { _id: false }
);

const adjustmentSchema = new mongoose.Schema(
    {
        label: { type: String, required: true, trim: true, maxlength: 120 },
        // Âm là giảm (miễn giảm, học bổng), dương là thu thêm
        amount: { type: Number, required: true },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        createdAt: { type: Date, default: Date.now },
    },
    { _id: true }
);

const tuitionInvoiceSchema = new mongoose.Schema(
    {
        code: { type: String, required: true, unique: true }, // HP-HK1-2026-2311001
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        // Chụp lại lúc phát hành — sinh viên đổi lớp sau đó vẫn tra được
        studentCode: String,
        studentName: String,
        targetClass: String,
        departmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', default: null },

        semester: { type: String, required: true, trim: true },
        items: [itemSchema],
        totalCredits: { type: Number, default: 0 },
        subtotal: { type: Number, required: true, min: 0 },
        adjustments: [adjustmentSchema],
        total: { type: Number, required: true, min: 0 },

        paidAmount: { type: Number, default: 0, min: 0 },

        // unpaid | partial | paid tự tính từ paidAmount; cancelled do admin huỷ
        status: {
            type: String,
            enum: ['unpaid', 'partial', 'paid', 'cancelled'],
            default: 'unpaid',
        },

        dueDate: { type: String, required: true }, // 'YYYY-MM-DD'
        issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        note: { type: String, trim: true, default: '' },

        // MSSV + họ tên viết thường, bỏ dấu — để admin gõ "nguyen van an"
        // vẫn ra "Nguyễn Văn An". Tự điền khi lưu, không cần nhập.
        searchText: { type: String, select: false },
    },
    { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

const fold = (s) =>
    String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase();

tuitionInvoiceSchema.statics.fold = fold;

tuitionInvoiceSchema.pre('validate', function () {
    this.searchText = fold(`${this.studentCode || ''} ${this.studentName || ''} ${this.code || ''}`);
});

// Mỗi sinh viên một hoá đơn mỗi học kỳ
tuitionInvoiceSchema.index({ studentId: 1, semester: 1 }, { unique: true });
tuitionInvoiceSchema.index({ semester: 1, targetClass: 1, status: 1 });

tuitionInvoiceSchema.virtual('remaining').get(function () {
    return Math.max(0, (this.total || 0) - (this.paidAmount || 0));
});

/** Trạng thái theo số đã đóng — gọi sau mọi thay đổi total/paidAmount */
tuitionInvoiceSchema.statics.statusFor = (total, paid, current) => {
    if (current === 'cancelled') return 'cancelled';
    if (paid >= total) return 'paid';
    if (paid > 0) return 'partial';
    return 'unpaid';
};

module.exports = mongoose.model('TuitionInvoice', tuitionInvoiceSchema);