// utils/vnpay.js — Ký và kiểm chữ ký với cổng VNPay (phiên bản 2.1.0)
//
// Theo tài liệu sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html:
//   1. Sắp xếp tham số theo tên tăng dần
//   2. Mã hoá URL tên và giá trị (khoảng trắng thành '+', giống mẫu Node.js)
//   3. Nối thành key=value&key=value
//   4. HMAC-SHA512 với vnp_HashSecret, bỏ vnp_SecureHash ra khỏi dữ liệu ký
//
// Cấu hình qua biến môi trường trong .env — KHÔNG ghi vào code:
//   VNP_TMN_CODE      mã website VNPay cấp (8 ký tự)
//   VNP_HASH_SECRET   chuỗi bí mật VNPay cấp
//   VNP_URL           https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
//   VNP_RETURN_URL    địa chỉ backend mà TRÌNH DUYỆT truy cập được, ví dụ
//                     http://192.168.1.10:5000/api/payments/vnpay/return

const crypto = require('crypto');

const config = () => ({
    tmnCode: process.env.VNP_TMN_CODE || '',
    hashSecret: process.env.VNP_HASH_SECRET || '',
    url: process.env.VNP_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html',
    returnUrl: process.env.VNP_RETURN_URL || '',
});

const isConfigured = () => {
    const c = config();
    return Boolean(c.tmnCode && c.hashSecret && c.returnUrl);
};

const encode = (v) => encodeURIComponent(String(v)).replace(/%20/g, '+');

/** Chuỗi dữ liệu để ký: sắp xếp theo tên, đã mã hoá, nối bằng & */
function signData(params) {
    // Giữ cả giá trị rỗng: mẫu của VNPay (qs.stringify) ký cả 'key=' — bỏ
    // đi là chữ ký các giao dịch thất bại (vnp_BankTranNo rỗng) không khớp
    return Object.keys(params)
        .filter((k) => params[k] !== undefined && params[k] !== null)
        .map((k) => [encode(k), encode(params[k])])
        .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
        .map(([k, v]) => `${k}=${v}`)
        .join('&');
}

const hmac = (data, secret) =>
    crypto.createHmac('sha512', secret).update(Buffer.from(data, 'utf-8')).digest('hex');

/** Giờ Việt Nam dạng yyyyMMddHHmmss — VNPay yêu cầu GMT+7 */
function vnTime(date = new Date()) {
    const d = new Date(date.getTime() + 7 * 3600 * 1000);
    const p = (n) => String(n).padStart(2, '0');
    return (
        d.getUTCFullYear() +
        p(d.getUTCMonth() + 1) +
        p(d.getUTCDate()) +
        p(d.getUTCHours()) +
        p(d.getUTCMinutes()) +
        p(d.getUTCSeconds())
    );
}

/** VNPay chỉ nhận IPv4; '::1' và '::ffff:1.2.3.4' của Node phải đổi lại */
function clientIp(req) {
    const raw =
        String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
        req.socket?.remoteAddress ||
        '127.0.0.1';
    if (raw === '::1') return '127.0.0.1';
    return raw.replace(/^::ffff:/, '');
}

/** Bỏ dấu tiếng Việt và ký tự đặc biệt — vnp_OrderInfo không nhận */
const plainText = (s) =>
    String(s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9 ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 255);

/**
 * Tạo URL chuyển sang cổng thanh toán.
 * @param {{ txnRef: string, amount: number, orderInfo: string, ipAddr: string, expireMinutes?: number, bankCode?: string }} p
 */
function buildPaymentUrl({ txnRef, amount, orderInfo, ipAddr, expireMinutes = 15, bankCode }) {
    const c = config();
    const now = new Date();

    const params = {
        vnp_Version: '2.1.0',
        vnp_Command: 'pay',
        vnp_TmnCode: c.tmnCode,
        vnp_Amount: Math.round(amount) * 100, // VNPay tính theo đơn vị 1/100 đồng
        vnp_CurrCode: 'VND',
        vnp_TxnRef: txnRef,
        vnp_OrderInfo: plainText(orderInfo),
        vnp_OrderType: 'other',
        vnp_Locale: 'vn',
        vnp_ReturnUrl: c.returnUrl,
        vnp_IpAddr: ipAddr || '127.0.0.1',
        vnp_CreateDate: vnTime(now),
        vnp_ExpireDate: vnTime(new Date(now.getTime() + expireMinutes * 60000)),
    };
    if (bankCode) params.vnp_BankCode = bankCode;

    const data = signData(params);
    return `${c.url}?${data}&vnp_SecureHash=${hmac(data, c.hashSecret)}`;
}

/**
 * Kiểm chữ ký các tham số VNPay gửi về (qua return URL hoặc IPN).
 * Express đã giải mã sẵn query string, nên mã hoá lại y như lúc ký.
 */
function verify(query) {
    const { vnp_SecureHash, vnp_SecureHashType, ...rest } = query || {};
    if (!vnp_SecureHash) return false;

    const vnpOnly = {};
    for (const [k, v] of Object.entries(rest)) {
        if (k.startsWith('vnp_')) vnpOnly[k] = Array.isArray(v) ? v[0] : v;
    }

    const expected = hmac(signData(vnpOnly), config().hashSecret);
    const got = String(vnp_SecureHash).toLowerCase();
    // So sánh thời gian hằng — không để lộ chữ ký qua thời gian phản hồi
    return (
        expected.length === got.length &&
        crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(got))
    );
}

/** Thành công khi CẢ HAI mã đều '00' (theo tài liệu VNPay) */
const isSuccess = (q) => q.vnp_ResponseCode === '00' && q.vnp_TransactionStatus === '00';

const RESPONSE_MESSAGES = {
    '00': 'Giao dịch thành công',
    '07': 'Trừ tiền thành công nhưng giao dịch bị nghi ngờ',
    '09': 'Thẻ/tài khoản chưa đăng ký Internet Banking',
    '10': 'Xác thực thông tin thẻ sai quá 3 lần',
    '11': 'Hết thời gian chờ thanh toán',
    '12': 'Thẻ/tài khoản bị khoá',
    '13': 'Nhập sai mật khẩu OTP',
    '24': 'Bạn đã huỷ giao dịch',
    '51': 'Tài khoản không đủ số dư',
    '65': 'Vượt hạn mức giao dịch trong ngày',
    '75': 'Ngân hàng đang bảo trì',
    '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định',
    '99': 'Lỗi không xác định',
};

const messageFor = (code) => RESPONSE_MESSAGES[code] || `Giao dịch không thành công (mã ${code})`;

module.exports = {
    config,
    isConfigured,
    signData,
    hmac,
    vnTime,
    clientIp,
    plainText,
    buildPaymentUrl,
    verify,
    isSuccess,
    messageFor,
};