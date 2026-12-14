// controllers/paymentController.js — Sinh viên đóng học phí
//
//   VNPay       : tạo giao dịch chờ -> chuyển sang cổng VNPay -> VNPay báo
//                 kết quả qua HAI đường: trình duyệt quay về (return) và máy
//                 chủ VNPay gọi thẳng (IPN). Cả hai đều kiểm chữ ký rồi đi qua
//                 cùng một hàm settlePayment — về hai lần vẫn chỉ cộng một lần.
//
//                 Vì sao xử lý cả ở return? IPN cần địa chỉ công khai có
//                 HTTPS mà VNPay gọi tới được. Chạy trên máy (localhost/LAN)
//                 thì IPN không tới, chỉ return tới. Chữ ký HMAC bảo đảm
//                 tham số return là do VNPay tạo — giả không được nếu không
//                 có khoá bí mật.
//
//   Chuyển khoản: sinh mã nội dung + QR -> sinh viên chuyển -> admin đối
//                 chiếu sao kê rồi xác nhận.

const TuitionInvoice = require('../models/TuitionInvoice');
const Payment = require('../models/Payment');
const vnpay = require('../utils/vnpay');
const S = require('../utils/tuitionService');

const fail = (res, code, message, extra = {}) =>
    res.status(code).json({ success: false, message, ...extra });

const meId = (req) => req.user._id || req.user.id;

/**
 * Chỉ cho quay về những địa chỉ của chính app — nhận bừa địa chỉ từ máy
 * khách là lỗ hổng chuyển hướng mở (open redirect).
 *   FRONTEND_URL : http://localhost:8081 hoặc tên miền web đã triển khai
 *   APP_SCHEME   : scheme trong app.json (vd 'slms'), cho bản build thật
 *   exp://       : Expo Go khi đang phát triển
 */
function safeReturn(url) {
    const s = String(url || '');
    if (!s) return '';
    const allowed = [
        process.env.FRONTEND_URL,
        process.env.APP_SCHEME && `${process.env.APP_SCHEME}://`,
        'exp://',
        'exps://',
    ].filter(Boolean);
    return allowed.some((p) => s.startsWith(p)) ? s : '';
}

const withQuery = (url, params) => {
    const qs = Object.entries(params)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&');
    return `${url}${url.includes('?') ? '&' : '?'}${qs}`;
};

/** Mã giao dịch duy nhất; thử lại nếu trùng (rất hiếm) */
async function newRef(prefix) {
    for (let i = 0; i < 5; i++) {
        const ref = `${prefix}${vnpay.vnTime().slice(2)}${S.randomCode(4)}`;
        if (!(await Payment.exists({ ref }))) return ref;
    }
    throw new Error('Không sinh được mã giao dịch');
}

// ============================================================
// POST /api/payments/vnpay   { invoiceId, amount, appReturn }
// ============================================================
exports.createVnpay = async (req, res) => {
    try {
        if (!vnpay.isConfigured()) {
            return fail(res, 503, 'Thanh toán VNPay chưa được cấu hình trên máy chủ');
        }

        const amount = S.toInt(req.body.amount);
        const invoice = await TuitionInvoice.findOne({ _id: req.body.invoiceId, studentId: meId(req) }).lean();
        const err = S.validateAmount(invoice, amount);
        if (err) return fail(res, 400, err);

        const ref = await newRef('VNP');
        await Payment.create({
            invoiceId: invoice._id,
            studentId: invoice.studentId,
            amount,
            method: 'vnpay',
            status: 'pending',
            ref,
            appReturn: safeReturn(req.body.appReturn),
            createdBy: meId(req),
        });

        const paymentUrl = vnpay.buildPaymentUrl({
            txnRef: ref,
            amount,
            orderInfo: `Thanh toan hoc phi ${invoice.semester} MSSV ${invoice.studentCode}`,
            ipAddr: vnpay.clientIp(req),
        });

        res.status(201).json({ success: true, data: { paymentUrl, ref } });
    } catch (error) {
        console.error('Lỗi tạo thanh toán VNPay:', error);
        fail(res, 500, 'Không tạo được giao dịch');
    }
};

/**
 * Xử lý kết quả VNPay gửi về — dùng chung cho return và IPN.
 * @returns {{ rsp: string, message: string, payment?: object, success?: boolean }}
 */
async function handleVnpayResult(query) {
    if (!vnpay.verify(query)) return { rsp: '97', message: 'Invalid signature' };

    const payment = await Payment.findOne({ ref: query.vnp_TxnRef }).select('+appReturn').lean();
    if (!payment) return { rsp: '01', message: 'Order not found' };

    if (Number(query.vnp_Amount) !== payment.amount * 100) {
        return { rsp: '04', message: 'Invalid amount', payment };
    }

    const set = {
        gatewayTxnNo: query.vnp_TransactionNo,
        bankCode: query.vnp_BankCode,
        cardType: query.vnp_CardType,
        payDate: query.vnp_PayDate,
        responseCode: query.vnp_ResponseCode,
        gatewayRaw: query,
    };

    if (payment.status !== 'pending') {
        // Đã xử lý ở lần gọi trước (hoặc đã hết hạn rồi mới về)
        if (payment.status === 'expired' && vnpay.isSuccess(query)) {
            // Hiếm: người dùng trả tiền xong sau mốc hết hạn của mình. Tiền đã
            // bị trừ thật -> mở lại giao dịch rồi ghi nhận, không được bỏ.
            await Payment.updateOne({ _id: payment._id, status: 'expired' }, { $set: { status: 'pending' } });
            const r = await S.settlePayment(payment._id, set);
            return { rsp: '00', message: 'Confirm Success', payment, success: r.ok || r.alreadyDone };
        }
        return { rsp: '02', message: 'Order already confirmed', payment, success: payment.status === 'success' };
    }

    if (vnpay.isSuccess(query)) {
        const r = await S.settlePayment(payment._id, set);
        return { rsp: r.ok ? '00' : '02', message: 'Confirm Success', payment, success: true };
    }

    await S.closePending(payment._id, query.vnp_ResponseCode === '24' ? 'cancelled' : 'failed', set);
    return { rsp: '00', message: 'Confirm Success', payment, success: false };
}

// ============================================================
// GET /api/payments/vnpay/ipn — máy chủ VNPay gọi
// ============================================================
exports.vnpayIpn = async (req, res) => {
    try {
        const r = await handleVnpayResult(req.query);
        res.status(200).json({ RspCode: r.rsp, Message: r.message });
    } catch (error) {
        console.error('Lỗi IPN VNPay:', error);
        res.status(200).json({ RspCode: '99', Message: 'Unknown error' });
    }
};

// ============================================================
// GET /api/payments/vnpay/return — trình duyệt của sinh viên quay về
// ============================================================
exports.vnpayReturn = async (req, res) => {
    let r;
    try {
        r = await handleVnpayResult(req.query);
    } catch (error) {
        console.error('Lỗi return VNPay:', error);
        r = { rsp: '99', message: 'error' };
    }

    const ok = r.rsp !== '97' && r.rsp !== '01' && r.rsp !== '04' && r.success === true;
    const message = r.rsp === '97' ? 'Chữ ký không hợp lệ' : vnpay.messageFor(req.query.vnp_ResponseCode);
    const back = r.payment?.appReturn || (process.env.FRONTEND_URL ? `${process.env.FRONTEND_URL}/tabs/TuitionScreen` : '');

    if (back) {
        return res.redirect(
            withQuery(back, { payment: ok ? 'success' : 'failed', ref: req.query.vnp_TxnRef || '', message })
        );
    }

    // Không biết quay về đâu — hiện trang kết quả đơn giản
    res.status(200).send(`<!doctype html><html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Kết quả thanh toán</title>
<style>body{font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f2f4f8}
.c{background:#fff;padding:32px;border-radius:16px;text-align:center;max-width:360px;box-shadow:0 4px 20px rgba(0,0,0,.08)}
h1{font-size:20px;color:${ok ? '#237804' : '#a8071a'}}p{color:#5b6b85}</style></head>
<body><div class="c"><h1>${ok ? 'Thanh toán thành công' : 'Thanh toán không thành công'}</h1>
<p>${message.replace(/</g, '&lt;')}</p><p>Quay lại ứng dụng để xem học phí.</p></div></body></html>`);
};

// ============================================================
// POST /api/payments/transfer   { invoiceId, amount }
// ============================================================
exports.createTransfer = async (req, res) => {
    try {
        const bin = process.env.BANK_BIN;
        const accountNo = process.env.BANK_ACCOUNT_NO;
        const accountName = process.env.BANK_ACCOUNT_NAME;
        if (!bin || !accountNo || !accountName) {
            return fail(res, 503, 'Chưa cấu hình tài khoản nhận chuyển khoản');
        }

        const amount = S.toInt(req.body.amount);
        const invoice = await TuitionInvoice.findOne({ _id: req.body.invoiceId, studentId: meId(req) }).lean();
        const err = S.validateAmount(invoice, amount);
        if (err) return fail(res, 400, err);

        // Một hoá đơn chỉ một lệnh chuyển khoản đang chờ — admin khỏi phải đoán
        const pending = await Payment.findOne({ invoiceId: invoice._id, method: 'transfer', status: 'pending' }).lean();
        if (pending) {
            return fail(res, 400, 'Bạn đang có một lệnh chuyển khoản chờ xác nhận cho hoá đơn này. Huỷ lệnh cũ nếu muốn tạo lại.');
        }

        // Nội dung chuyển khoản NGẮN, không dấu, không khoảng trắng — dễ gõ tay,
        // ngân hàng nào cũng giữ nguyên: HP + MSSV + 5 ký tự ngẫu nhiên
        let ref = '';
        for (let i = 0; i < 5 && !ref; i++) {
            const candidate = `HP${invoice.studentCode || ''}${S.randomCode(5)}`;
            if (!(await Payment.exists({ ref: candidate }))) ref = candidate;
        }
        if (!ref) throw new Error('Không sinh được mã chuyển khoản');
        const payment = await Payment.create({
            invoiceId: invoice._id,
            studentId: invoice.studentId,
            amount,
            method: 'transfer',
            status: 'pending',
            ref,
            note: String(req.body.note || '').trim().slice(0, 200),
            createdBy: meId(req),
        });

        // Ảnh QR theo chuẩn VietQR — app ngân hàng quét là điền sẵn số tiền và nội dung
        const qrUrl =
            `https://img.vietqr.io/image/${encodeURIComponent(bin)}-${encodeURIComponent(accountNo)}-compact2.png` +
            `?amount=${amount}&addInfo=${encodeURIComponent(ref)}&accountName=${encodeURIComponent(accountName)}`;

        res.status(201).json({
            success: true,
            data: {
                paymentId: payment._id,
                ref,
                amount,
                qrUrl,
                bankName: process.env.BANK_NAME || bin,
                accountNo,
                accountName,
            },
        });
    } catch (error) {
        console.error('Lỗi tạo chuyển khoản:', error);
        fail(res, 500, 'Không tạo được lệnh chuyển khoản');
    }
};

// ============================================================
// PATCH /api/payments/:id/cancel — sinh viên huỷ lệnh chuyển khoản đang chờ
// ============================================================
exports.cancelMine = async (req, res) => {
    try {
        const p = await Payment.findOneAndUpdate(
            { _id: req.params.id, studentId: meId(req), method: 'transfer', status: 'pending' },
            { $set: { status: 'cancelled' } },
            { new: true }
        );
        if (!p) return fail(res, 400, 'Lệnh này không còn huỷ được');
        res.json({ success: true, message: 'Đã huỷ lệnh chuyển khoản' });
    } catch (error) {
        fail(res, 500, 'Không huỷ được');
    }
};