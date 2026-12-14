// utils/tuitionService.js — Nghiệp vụ học phí dùng chung cho các controller

const Course = require('../models/Course');
const Schedule = require('../models/Schedule');
const TuitionInvoice = require('../models/TuitionInvoice');
const Payment = require('../models/Payment');

const MIN_PAYMENT = 10000; // VNPay không nhận giao dịch quá nhỏ
const VNPAY_PENDING_TTL_MIN = 30; // quá thời gian này coi như bỏ dở

const toInt = (v) => Math.round(Number(v) || 0);

/** 'YYYY-MM-DD' hôm nay theo giờ Việt Nam */
const todayVN = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

const isValidDay = (s) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return false;
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

// ============================================================
// Đơn giá & môn học
// ============================================================

/** Đơn giá áp dụng cho một ngành: dòng riêng của ngành thắng dòng mặc định */
function rateFor(rates, departmentId) {
    const own = departmentId && rates.find((r) => String(r.departmentId) === String(departmentId));
    return own || rates.find((r) => !r.departmentId) || null;
}

/**
 * Các môn một lớp học trong học kỳ — suy ra từ LỊCH HỌC (không tính lịch thi).
 * Trả về Map: targetClass -> [{ _id, courseCode, courseName, credits }]
 */
async function coursesByClass(semester, classes) {
    const schedules = await Schedule.find({
        semester,
        targetClass: { $in: classes },
        type: { $ne: 'exam' },
    })
        .select('courseId targetClass')
        .lean();

    const idsByClass = new Map();
    const allIds = new Set();
    for (const s of schedules) {
        if (!s.courseId) continue;
        const id = String(s.courseId);
        if (!idsByClass.has(s.targetClass)) idsByClass.set(s.targetClass, new Set());
        idsByClass.get(s.targetClass).add(id);
        allIds.add(id);
    }

    const courses = await Course.find({ _id: { $in: [...allIds] } })
        .select('courseCode courseName credits')
        .lean();
    const byId = new Map(courses.map((c) => [String(c._id), c]));

    const out = new Map();
    for (const [cls, ids] of idsByClass) {
        out.set(
            cls,
            [...ids]
                .map((id) => byId.get(id))
                .filter(Boolean)
                .sort((a, b) => String(a.courseCode).localeCompare(String(b.courseCode)))
        );
    }
    return out;
}

/** Dòng hoá đơn + tổng từ danh sách môn và đơn giá */
function buildItems(courses, pricePerCredit) {
    const items = courses.map((c) => {
        const credits = Number(c.credits) || 0;
        return {
            courseId: c._id,
            courseCode: c.courseCode,
            courseName: c.courseName,
            credits,
            unitPrice: pricePerCredit,
            amount: credits * pricePerCredit,
        };
    });
    return {
        items,
        totalCredits: items.reduce((s, i) => s + i.credits, 0),
        subtotal: items.reduce((s, i) => s + i.amount, 0),
    };
}

const sumAdjustments = (adjs = []) => adjs.reduce((s, a) => s + toInt(a.amount), 0);
const computeTotal = (subtotal, adjs) => Math.max(0, toInt(subtotal) + sumAdjustments(adjs));

// ============================================================
// Cộng tiền vào hoá đơn — chỗ duy nhất làm việc này
// ============================================================

/**
 * Tính lại trạng thái ngay trong lệnh cập nhật của MongoDB (pipeline update),
 * để paidAmount và status không bao giờ lệch nhau dù hai lệnh chạy cùng lúc.
 */
const STATUS_EXPR = {
    $cond: [
        { $eq: ['$status', 'cancelled'] },
        'cancelled',
        {
            $cond: [
                { $gte: ['$paidAmount', '$total'] },
                'paid',
                { $cond: [{ $gt: ['$paidAmount', 0] }, 'partial', 'unpaid'] },
            ],
        },
    ],
};

/** Cộng (hoặc trừ, nếu âm) tiền đã đóng của hoá đơn, tính lại trạng thái */
async function addToInvoice(invoiceId, delta) {
    return TuitionInvoice.findOneAndUpdate(
        { _id: invoiceId },
        [
            { $set: { paidAmount: { $max: [0, { $add: ['$paidAmount', toInt(delta)] }] } } },
            { $set: { status: STATUS_EXPR } },
        ],
        { new: true, updatePipeline: true }
    );
}

/** Tính lại trạng thái sau khi total đổi (thêm/bớt miễn giảm) */
async function refreshStatus(invoiceId) {
    return TuitionInvoice.findOneAndUpdate({ _id: invoiceId }, [{ $set: { status: STATUS_EXPR } }], {
        new: true,
        updatePipeline: true,
    });
}

/**
 * Chuyển một giao dịch đang chờ sang thành công và cộng tiền.
 *
 * Bước 1 "giành" giao dịch bằng điều kiện status: 'pending' trong CÙNG một
 * lệnh cập nhật. Gọi lần hai (VNPay gọi IPN lại, admin bấm xác nhận hai lần,
 * return URL và IPN về cùng lúc) thì không còn bản ghi pending nào khớp —
 * hàm trả về alreadyDone, tiền không bị cộng hai lần.
 *
 * @returns {Promise<{ ok: boolean, alreadyDone?: boolean, payment?: object, invoice?: object }>}
 */
async function settlePayment(paymentId, set = {}) {
    const payment = await Payment.findOneAndUpdate(
        { _id: paymentId, status: 'pending' },
        { $set: { ...set, status: 'success' } },
        { new: true }
    );
    if (!payment) {
        const existing = await Payment.findById(paymentId).lean();
        return { ok: false, alreadyDone: existing?.status === 'success', payment: existing };
    }
    const invoice = await addToInvoice(payment.invoiceId, payment.amount);

    // Báo sinh viên. Khoá chống trùng theo giao dịch: VNPay báo hai lần,
    // admin bấm hai lần... vẫn chỉ một thông báo.
    const notify = require('./notify');
    const METHOD = { vnpay: 'qua VNPay', transfer: 'chuyển khoản', cash: 'tiền mặt' };
    const left = invoice ? Math.max(0, invoice.total - invoice.paidAmount) : null;
    notify.toUsers([payment.studentId], {
        category: 'tuition',
        title: `Đã nhận ${payment.amount.toLocaleString('vi-VN')}đ học phí`,
        body:
            `Thanh toán ${METHOD[payment.method] || ''} mã ${payment.ref} thành công.` +
            (left === null ? '' : left > 0 ? ` Còn nợ ${left.toLocaleString('vi-VN')}đ.` : ' Bạn đã đóng đủ học phí học kỳ này.'),
        link: '/tabs/TuitionScreen',
        dedupeKey: `pay:${payment._id}`,
    });

    return { ok: true, payment, invoice };
}

/** Đánh dấu thất bại / huỷ / từ chối — chỉ áp dụng cho giao dịch còn chờ */
async function closePending(paymentId, status, set = {}) {
    return Payment.findOneAndUpdate(
        { _id: paymentId, status: 'pending' },
        { $set: { ...set, status } },
        { new: true }
    );
}

/** Giao dịch VNPay mở cổng rồi bỏ dở quá lâu -> hết hạn */
async function expireStaleVnpay(filter = {}) {
    const before = new Date(Date.now() - VNPAY_PENDING_TTL_MIN * 60000);
    await Payment.updateMany(
        { ...filter, method: 'vnpay', status: 'pending', createdAt: { $lt: before } },
        { $set: { status: 'expired' } }
    );
}

/** Mã giao dịch ngẫu nhiên, chỉ chữ in hoa và số (khỏi nhầm O/0, I/1) */
function randomCode(n = 4) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < n; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
}

/**
 * Kiểm số tiền định đóng cho một hoá đơn.
 * @returns {string|null} lỗi, hoặc null nếu hợp lệ
 */
function validateAmount(invoice, amount) {
    if (!invoice) return 'Không tìm thấy hoá đơn';
    if (invoice.status === 'cancelled') return 'Hoá đơn đã bị huỷ';
    const remaining = Math.max(0, invoice.total - invoice.paidAmount);
    if (remaining <= 0) return 'Hoá đơn đã đóng đủ';
    if (!Number.isInteger(amount) || amount <= 0) return 'Số tiền không hợp lệ';
    // Còn nợ ít hơn mức tối thiểu thì cho đóng nốt phần còn lại
    if (amount < Math.min(MIN_PAYMENT, remaining)) {
        return `Số tiền tối thiểu là ${MIN_PAYMENT.toLocaleString('vi-VN')}đ`;
    }
    if (amount > remaining) {
        return `Số tiền vượt quá số còn nợ (${remaining.toLocaleString('vi-VN')}đ)`;
    }
    return null;
}

module.exports = {
    MIN_PAYMENT,
    VNPAY_PENDING_TTL_MIN,
    toInt,
    todayVN,
    isValidDay,
    rateFor,
    coursesByClass,
    buildItems,
    sumAdjustments,
    computeTotal,
    addToInvoice,
    refreshStatus,
    settlePayment,
    closePending,
    expireStaleVnpay,
    randomCode,
    validateAmount,
};
