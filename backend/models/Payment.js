// models/Payment.js — Một lần đóng tiền
//
//   vnpay    : tạo ở trạng thái pending lúc mở cổng thanh toán; VNPay báo
//              về thì thành success/failed
//   transfer : sinh viên báo đã chuyển khoản -> pending; admin đối chiếu
//              sao kê rồi xác nhận (success) hoặc từ chối (rejected)
//   cash     : admin thu tại phòng tài vụ -> success ngay

const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
    {
        invoiceId: { type: mongoose.Schema.Types.ObjectId, ref: 'TuitionInvoice', required: true },
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

        amount: { type: Number, required: true, min: [1, 'Số tiền không hợp lệ'] },

        method: { type: String, enum: ['vnpay', 'transfer', 'cash'], required: true },
        status: {
            type: String,
            enum: ['pending', 'success', 'failed', 'cancelled', 'rejected', 'expired'],
            default: 'pending',
        },

        // Mã giao dịch phía mình: gửi sang VNPay làm vnp_TxnRef, hoặc làm
        // nội dung chuyển khoản. Duy nhất toàn hệ thống.
        ref: { type: String, required: true, unique: true },

        // ---- Do VNPay trả về ----
        gatewayTxnNo: String, // vnp_TransactionNo
        bankCode: String,
        cardType: String,
        payDate: String, // vnp_PayDate yyyyMMddHHmmss
        responseCode: String,
        gatewayRaw: { type: Object, select: false },

        // Trang app quay về sau khi thanh toán xong (web hoặc Expo Go)
        appReturn: { type: String, select: false },

        note: { type: String, trim: true, default: '' },
        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        confirmedAt: Date,
    },
    { timestamps: true }
);

paymentSchema.index({ invoiceId: 1, createdAt: -1 });
paymentSchema.index({ studentId: 1, createdAt: -1 });
paymentSchema.index({ method: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);