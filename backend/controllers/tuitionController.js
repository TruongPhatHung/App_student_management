// controllers/tuitionController.js — Học phí: đơn giá, phát hành, công nợ
//
// Phần thanh toán (VNPay, chuyển khoản) nằm ở paymentController.js.

const ExcelJS = require('exceljs');
const mongoose = require('mongoose');
const User = require('../models/User');
const TuitionRate = require('../models/TuitionRate');
const TuitionInvoice = require('../models/TuitionInvoice');
const Payment = require('../models/Payment');
const vnpay = require('../utils/vnpay');
const S = require('../utils/tuitionService');
const notify = require('../utils/notify');

const fail = (res, code, message, extra = {}) =>
    res.status(code).json({ success: false, message, ...extra });

const serverError = (res, error, message) => {
    console.error(message, error);
    return fail(res, 500, message);
};

const meId = (req) => req.user._id || req.user.id;
const isId = (v) => mongoose.Types.ObjectId.isValid(String(v || ''));

const withRemaining = (inv) => {
    const remaining = Math.max(0, (inv.total || 0) - (inv.paidAmount || 0));
    return {
        ...inv,
        remaining,
        overdue:
            inv.status !== 'cancelled' && remaining > 0 && Boolean(inv.dueDate) && inv.dueDate < S.todayVN(),
    };
};

/** Thông tin chuyển khoản lấy từ .env — không có thì tắt lựa chọn chuyển khoản */
const transferConfig = () => {
    const bin = process.env.BANK_BIN;
    const accountNo = process.env.BANK_ACCOUNT_NO;
    const accountName = process.env.BANK_ACCOUNT_NAME;
    if (!bin || !accountNo || !accountName) return { enabled: false };
    return {
        enabled: true,
        bankName: process.env.BANK_NAME || bin,
        accountNo,
        accountName,
    };
};

// ================================================================
// SINH VIÊN
// ================================================================

// GET /api/tuition/my
exports.getMyTuition = async (req, res) => {
    try {
        const me = meId(req);
        await S.expireStaleVnpay({ studentId: me });

        const [invoices, payments] = await Promise.all([
            TuitionInvoice.find({ studentId: me }).sort({ createdAt: -1 }).lean(),
            Payment.find({ studentId: me, status: { $in: ['success', 'pending', 'rejected'] } })
                .sort({ createdAt: -1 })
                .lean(),
        ]);

        const payBy = new Map();
        for (const p of payments) {
            const k = String(p.invoiceId);
            if (!payBy.has(k)) payBy.set(k, []);
            payBy.get(k).push(p);
        }

        const data = invoices.map((inv) => ({
            ...withRemaining(inv),
            payments: payBy.get(String(inv._id)) || [],
        }));

        const open = data.filter((i) => i.status !== 'cancelled');
        const nextDue = open
            .filter((i) => i.remaining > 0)
            .map((i) => i.dueDate)
            .sort()[0];

        res.json({
            success: true,
            data,
            summary: {
                totalDue: open.reduce((s, i) => s + i.total, 0),
                totalPaid: open.reduce((s, i) => s + i.paidAmount, 0),
                totalRemaining: open.reduce((s, i) => s + i.remaining, 0),
                overdueCount: open.filter((i) => i.overdue).length,
                nextDue: nextDue || null,
            },
            methods: {
                vnpay: vnpay.isConfigured(),
                transfer: transferConfig(),
                minAmount: S.MIN_PAYMENT,
            },
        });
    } catch (error) {
        serverError(res, error, 'Không tải được học phí');
    }
};

// ================================================================
// ADMIN — ĐƠN GIÁ
// ================================================================

// GET /api/tuition/rates?semester=
exports.getRates = async (req, res) => {
    try {
        const filter = req.query.semester ? { semester: req.query.semester } : {};
        const rates = await TuitionRate.find(filter)
            .populate('departmentId', 'name code')
            .sort({ semester: -1, departmentId: 1 })
            .lean();
        const semesters = await TuitionRate.distinct('semester');
        res.json({ success: true, data: rates, semesters });
    } catch (error) {
        serverError(res, error, 'Không tải được đơn giá');
    }
};

// POST /api/tuition/rates  { semester, departmentId?, pricePerCredit, dueDate, note? }
// Có rồi thì cập nhật, chưa có thì tạo — cùng (học kỳ, ngành) chỉ một giá
exports.saveRate = async (req, res) => {
    try {
        const semester = String(req.body.semester || '').trim();
        const departmentId = req.body.departmentId || null;
        const pricePerCredit = S.toInt(req.body.pricePerCredit);
        const dueDate = String(req.body.dueDate || '');

        if (!/^HK\d\s\d{4}$/.test(semester)) return fail(res, 400, 'Học kỳ phải có dạng "HK1 2026"');
        if (departmentId && !isId(departmentId)) return fail(res, 400, 'Ngành không hợp lệ');
        if (pricePerCredit < 1000) return fail(res, 400, 'Đơn giá phải từ 1.000đ trở lên');
        if (!S.isValidDay(dueDate)) return fail(res, 400, 'Hạn nộp không hợp lệ');

        const rate = await TuitionRate.findOneAndUpdate(
            { semester, departmentId },
            {
                $set: {
                    pricePerCredit,
                    dueDate,
                    note: String(req.body.note || '').trim(),
                    updatedBy: meId(req),
                },
            },
            { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
        );
        res.json({ success: true, message: 'Đã lưu đơn giá', data: rate });
    } catch (error) {
        serverError(res, error, 'Không lưu được đơn giá');
    }
};

// DELETE /api/tuition/rates/:id
exports.deleteRate = async (req, res) => {
    try {
        await TuitionRate.deleteOne({ _id: req.params.id });
        res.json({ success: true, message: 'Đã xoá đơn giá' });
    } catch (error) {
        serverError(res, error, 'Không xoá được đơn giá');
    }
};

// ================================================================
// ADMIN — PHÁT HÀNH HỌC PHÍ
// ================================================================

// POST /api/tuition/generate  { semester, targetClass?, dryRun }
//
// Tạo hoá đơn cho mọi sinh viên (hoặc một lớp) từ lịch học của học kỳ.
// Chạy lại được nhiều lần: hoá đơn CHƯA có thanh toán nào thì cập nhật theo
// lịch/đơn giá mới; hoá đơn đã có tiền đóng thì giữ nguyên, chỉnh tay.
exports.generateInvoices = async (req, res) => {
    try {
        const semester = String(req.body.semester || '').trim();
        const targetClass = String(req.body.targetClass || '').trim();
        const dryRun = req.body.dryRun !== false;

        if (!/^HK\d\s\d{4}$/.test(semester)) return fail(res, 400, 'Học kỳ phải có dạng "HK1 2026"');

        const rates = await TuitionRate.find({ semester }).lean();
        if (rates.length === 0) {
            return fail(res, 400, `Chưa đặt đơn giá cho ${semester}. Đặt đơn giá trước rồi phát hành.`);
        }

        const studentFilter = { role: 'student', isActive: { $ne: false }, class: { $nin: [null, ''] } };
        if (targetClass) studentFilter.class = targetClass;

        const students = await User.find(studentFilter)
            .select('_id studentId fullName class departmentId')
            .lean();
        if (students.length === 0) return fail(res, 400, 'Không có sinh viên nào phù hợp');

        const classes = [...new Set(students.map((s) => s.class))];
        const [byClass, existing] = await Promise.all([
            S.coursesByClass(semester, classes),
            TuitionInvoice.find({ semester, studentId: { $in: students.map((s) => s._id) } }).lean(),
        ]);
        const existingBy = new Map(existing.map((i) => [String(i.studentId), i]));

        // Hoá đơn có giao dịch đang chờ cũng không được tự sửa
        const pendingInv = new Set(
            (
                await Payment.find({
                    invoiceId: { $in: existing.map((i) => i._id) },
                    status: 'pending',
                })
                    .select('invoiceId')
                    .lean()
            ).map((p) => String(p.invoiceId))
        );

        const creates = [];
        const updatedStudents = [];
        const updates = [];
        const skipped = [];
        let unchanged = 0;

        for (const st of students) {
            const courses = byClass.get(st.class) || [];
            if (courses.length === 0) {
                skipped.push({ studentCode: st.studentId, class: st.class, reason: 'Lớp chưa có lịch học kỳ này' });
                continue;
            }
            const rate = S.rateFor(rates, st.departmentId);
            if (!rate) {
                skipped.push({ studentCode: st.studentId, class: st.class, reason: 'Ngành chưa có đơn giá' });
                continue;
            }

            const { items, totalCredits, subtotal } = S.buildItems(courses, rate.pricePerCredit);
            const old = existingBy.get(String(st._id));

            if (!old) {
                creates.push({
                    code: `HP-${semester.replace(/\s+/g, '-')}-${st.studentId || st._id}`,
                    studentId: st._id,
                    studentCode: st.studentId,
                    studentName: st.fullName,
                    targetClass: st.class,
                    departmentId: st.departmentId || null,
                    semester,
                    items,
                    totalCredits,
                    subtotal,
                    adjustments: [],
                    total: subtotal,
                    paidAmount: 0,
                    status: subtotal > 0 ? 'unpaid' : 'paid',
                    dueDate: rate.dueDate,
                    issuedBy: meId(req),
                    searchText: TuitionInvoice.fold(`${st.studentId || ''} ${st.fullName || ''}`),
                });
                continue;
            }

            if (old.status === 'cancelled') {
                skipped.push({ studentCode: st.studentId, class: st.class, reason: 'Hoá đơn đã huỷ' });
                continue;
            }

            const sameItems =
                old.subtotal === subtotal &&
                old.dueDate === rate.dueDate &&
                (old.items || []).map((i) => `${i.courseCode}:${i.amount}`).join('|') ===
                items.map((i) => `${i.courseCode}:${i.amount}`).join('|');
            if (sameItems) {
                unchanged += 1;
                continue;
            }

            if (old.paidAmount > 0 || pendingInv.has(String(old._id))) {
                skipped.push({
                    studentCode: st.studentId,
                    class: st.class,
                    reason: 'Lịch/đơn giá đã đổi nhưng hoá đơn đã có thanh toán — chỉnh tay bằng miễn giảm/thu thêm',
                });
                continue;
            }

            const total = S.computeTotal(subtotal, old.adjustments);
            updatedStudents.push(st._id);
            updates.push({
                updateOne: {
                    // Điều kiện paidAmount: 0 chặn trường hợp sinh viên vừa
                    // đóng tiền giữa lúc kiểm tra và lúc ghi
                    filter: { _id: old._id, paidAmount: 0 },
                    update: {
                        $set: {
                            items,
                            totalCredits,
                            subtotal,
                            total,
                            dueDate: rate.dueDate,
                            status: total > 0 ? 'unpaid' : 'paid',
                            targetClass: st.class,
                        },
                    },
                },
            });
        }

        const summary = {
            students: students.length,
            create: creates.length,
            update: updates.length,
            unchanged,
            skipped: skipped.length,
            totalAmount: creates.reduce((s, c) => s + c.total, 0),
        };

        if (dryRun) {
            return res.json({ success: true, dryRun: true, summary, skipped: skipped.slice(0, 200) });
        }

        if (creates.length) await TuitionInvoice.insertMany(creates, { ordered: false });
        if (updates.length) await TuitionInvoice.bulkWrite(updates, { ordered: false });

        // Báo sinh viên. Gom theo hạn đóng (ngành khác nhau có thể khác
        // hạn) để mỗi nhóm ghi một lần; số tiền cụ thể sinh viên bấm vào xem.
        const dmy = (d) => String(d || '').split('-').reverse().join('/');
        const byDue = new Map();
        for (const c of creates) {
            if (!(c.total > 0)) continue;
            if (!byDue.has(c.dueDate)) byDue.set(c.dueDate, []);
            byDue.get(c.dueDate).push(c.studentId);
        }
        for (const [dueDate, ids] of byDue) {
            notify.toUsers(ids, {
                category: 'tuition',
                title: `Đã có học phí ${semester}`,
                body: `Học phí ${semester} đã được phát hành. Hạn đóng: ${dmy(dueDate)}. Bấm để xem chi tiết và thanh toán.`,
                link: '/tabs/TuitionScreen',
                dedupeKey: `inv:${semester}`,
            });
        }
        notify.toUsers(updatedStudents, {
            category: 'tuition',
            title: `Học phí ${semester} đã được cập nhật`,
            body: `Số tiền học phí ${semester} thay đổi do lịch học hoặc đơn giá thay đổi. Bấm để xem lại.`,
            link: '/tabs/TuitionScreen',
        });

        res.json({
            success: true,
            dryRun: false,
            message: `Đã tạo ${creates.length} và cập nhật ${updates.length} hoá đơn`,
            summary,
            skipped: skipped.slice(0, 200),
        });
    } catch (error) {
        serverError(res, error, 'Không phát hành được học phí');
    }
};

// ================================================================
// ADMIN — CÔNG NỢ
// ================================================================

/** Bộ lọc danh sách hoá đơn từ query */
function invoiceFilter(q) {
    const f = {};
    if (q.semester) f.semester = q.semester;
    if (q.targetClass) f.targetClass = q.targetClass;
    if (q.q) {
        // So trên trường đã bỏ dấu — gõ có dấu hay không đều ra
        const needle = TuitionInvoice.fold(String(q.q).trim()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        f.searchText = new RegExp(needle);
    }
    switch (q.status) {
        case 'debt':
            f.status = { $in: ['unpaid', 'partial'] };
            break;
        case 'overdue':
            f.status = { $in: ['unpaid', 'partial'] };
            f.dueDate = { $lt: S.todayVN() };
            break;
        case 'unpaid':
        case 'partial':
        case 'paid':
        case 'cancelled':
            f.status = q.status;
            break;
        default:
            break;
    }
    return f;
}

// GET /api/tuition/invoices?semester&targetClass&status&q
exports.listInvoices = async (req, res) => {
    try {
        const filter = invoiceFilter(req.query);

        // Tổng hợp tính trên cùng học kỳ/lớp nhưng KHÔNG theo trạng thái —
        // để bấm lọc "Còn nợ" thì các con số tổng vẫn là của cả học kỳ
        const scope = {};
        if (req.query.semester) scope.semester = req.query.semester;
        if (req.query.targetClass) scope.targetClass = req.query.targetClass;

        const [rows, agg, semesters, classes] = await Promise.all([
            TuitionInvoice.find(filter)
                .select('-items -adjustments')
                .sort({ targetClass: 1, studentCode: 1 })
                .limit(2000)
                .lean(),
            TuitionInvoice.aggregate([
                { $match: { ...scope, status: { $ne: 'cancelled' } } },
                {
                    $group: {
                        _id: null,
                        count: { $sum: 1 },
                        totalDue: { $sum: '$total' },
                        collected: { $sum: '$paidAmount' },
                        paid: { $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] } },
                        partial: { $sum: { $cond: [{ $eq: ['$status', 'partial'] }, 1, 0] } },
                        unpaid: { $sum: { $cond: [{ $eq: ['$status', 'unpaid'] }, 1, 0] } },
                        overdue: {
                            $sum: {
                                $cond: [
                                    {
                                        $and: [
                                            { $in: ['$status', ['unpaid', 'partial']] },
                                            { $lt: ['$dueDate', S.todayVN()] },
                                        ],
                                    },
                                    1,
                                    0,
                                ],
                            },
                        },
                    },
                },
            ]),
            TuitionInvoice.distinct('semester'),
            TuitionInvoice.distinct('targetClass', req.query.semester ? { semester: req.query.semester } : {}),
        ]);

        const a = agg[0] || { count: 0, totalDue: 0, collected: 0, paid: 0, partial: 0, unpaid: 0, overdue: 0 };

        res.json({
            success: true,
            data: rows.map(withRemaining),
            summary: {
                count: a.count,
                totalDue: a.totalDue,
                collected: a.collected,
                remaining: Math.max(0, a.totalDue - a.collected),
                rate: a.totalDue > 0 ? Math.round((a.collected / a.totalDue) * 1000) / 10 : 0,
                paid: a.paid,
                partial: a.partial,
                unpaid: a.unpaid,
                overdue: a.overdue,
            },
            semesters: semesters.sort().reverse(),
            classes: classes.filter(Boolean).sort(),
        });
    } catch (error) {
        serverError(res, error, 'Không tải được công nợ');
    }
};

// GET /api/tuition/invoices/:id
exports.getInvoice = async (req, res) => {
    try {
        if (!isId(req.params.id)) return fail(res, 400, 'Mã hoá đơn không hợp lệ');
        await S.expireStaleVnpay({ invoiceId: req.params.id });
        const [inv, payments] = await Promise.all([
            TuitionInvoice.findById(req.params.id).lean(),
            Payment.find({ invoiceId: req.params.id })
                .populate('createdBy confirmedBy', 'fullName')
                .sort({ createdAt: -1 })
                .lean(),
        ]);
        if (!inv) return fail(res, 404, 'Không tìm thấy hoá đơn');
        res.json({ success: true, data: { ...withRemaining(inv), payments } });
    } catch (error) {
        serverError(res, error, 'Không tải được hoá đơn');
    }
};

// POST /api/tuition/invoices/:id/adjustments  { label, amount }  (âm = giảm)
exports.addAdjustment = async (req, res) => {
    try {
        const label = String(req.body.label || '').trim();
        const amount = S.toInt(req.body.amount);
        if (label.length < 2) return fail(res, 400, 'Ghi rõ nội dung (VD: Miễn giảm 50% diện chính sách)');
        if (!amount) return fail(res, 400, 'Số tiền phải khác 0');

        const inv = await TuitionInvoice.findById(req.params.id);
        if (!inv) return fail(res, 404, 'Không tìm thấy hoá đơn');
        if (inv.status === 'cancelled') return fail(res, 400, 'Hoá đơn đã huỷ');

        const adjustments = [...inv.adjustments.map((a) => a.toObject()), { label, amount, createdBy: meId(req) }];
        const total = S.computeTotal(inv.subtotal, adjustments);
        if (total < inv.paidAmount) {
            return fail(res, 400, 'Giảm quá số tiền sinh viên đã đóng — cần hoàn tiền trước');
        }

        inv.adjustments.push({ label, amount, createdBy: meId(req) });
        inv.total = total;
        await inv.save();
        const updated = await S.refreshStatus(inv._id);
        res.json({ success: true, message: 'Đã cập nhật hoá đơn', data: withRemaining(updated.toObject({ virtuals: true })) });
    } catch (error) {
        serverError(res, error, 'Không cập nhật được hoá đơn');
    }
};

// DELETE /api/tuition/invoices/:id/adjustments/:adjId
exports.removeAdjustment = async (req, res) => {
    try {
        const inv = await TuitionInvoice.findById(req.params.id);
        if (!inv) return fail(res, 404, 'Không tìm thấy hoá đơn');

        const rest = inv.adjustments.filter((a) => String(a._id) !== String(req.params.adjId));
        if (rest.length === inv.adjustments.length) return fail(res, 404, 'Không tìm thấy khoản điều chỉnh');

        const total = S.computeTotal(inv.subtotal, rest);
        if (total < inv.paidAmount) return fail(res, 400, 'Bỏ khoản này thì tổng thấp hơn số đã đóng');

        inv.adjustments = rest;
        inv.total = total;
        await inv.save();
        const updated = await S.refreshStatus(inv._id);
        res.json({ success: true, data: withRemaining(updated.toObject({ virtuals: true })) });
    } catch (error) {
        serverError(res, error, 'Không cập nhật được hoá đơn');
    }
};

// POST /api/tuition/invoices/:id/payments  { amount, method: 'cash'|'transfer', note }
// Admin ghi nhận tiền thu tại phòng tài vụ / đối chiếu sao kê
exports.recordPayment = async (req, res) => {
    try {
        const amount = S.toInt(req.body.amount);
        const method = req.body.method === 'transfer' ? 'transfer' : 'cash';
        const inv = await TuitionInvoice.findById(req.params.id).lean();

        const err = S.validateAmount(inv, amount);
        if (err) return fail(res, 400, err);

        const payment = await Payment.create({
            invoiceId: inv._id,
            studentId: inv.studentId,
            amount,
            method,
            status: 'pending',
            ref: `TV${Date.now().toString(36).toUpperCase()}${S.randomCode(3)}`,
            note: String(req.body.note || '').trim(),
            createdBy: meId(req),
        });
        const result = await S.settlePayment(payment._id, { confirmedBy: meId(req), confirmedAt: new Date() });
        res.status(201).json({
            success: true,
            message: `Đã ghi nhận ${amount.toLocaleString('vi-VN')}đ`,
            data: withRemaining(result.invoice.toObject({ virtuals: true })),
        });
    } catch (error) {
        serverError(res, error, 'Không ghi nhận được khoản thu');
    }
};

// PATCH /api/tuition/invoices/:id/cancel   { note }
// PATCH /api/tuition/invoices/:id/reopen
exports.cancelInvoice = async (req, res) => {
    try {
        const inv = await TuitionInvoice.findById(req.params.id).lean();
        if (!inv) return fail(res, 404, 'Không tìm thấy hoá đơn');
        if (inv.paidAmount > 0) return fail(res, 400, 'Hoá đơn đã có tiền đóng, không huỷ được');
        if (await Payment.exists({ invoiceId: inv._id, status: 'pending' })) {
            return fail(res, 400, 'Hoá đơn đang có giao dịch chờ xử lý');
        }
        await TuitionInvoice.updateOne(
            { _id: inv._id, paidAmount: 0 },
            { $set: { status: 'cancelled', note: String(req.body.note || inv.note || '').trim() } }
        );
        res.json({ success: true, message: 'Đã huỷ hoá đơn' });
    } catch (error) {
        serverError(res, error, 'Không huỷ được hoá đơn');
    }
};

exports.reopenInvoice = async (req, res) => {
    try {
        const inv = await TuitionInvoice.findOneAndUpdate(
            { _id: req.params.id, status: 'cancelled' },
            [{ $set: { status: { $cond: [{ $gte: ['$paidAmount', '$total'] }, 'paid', { $cond: [{ $gt: ['$paidAmount', 0] }, 'partial', 'unpaid'] }] } } }],
            { new: true, updatePipeline: true }
        );
        if (!inv) return fail(res, 400, 'Hoá đơn không ở trạng thái huỷ');
        res.json({ success: true, message: 'Đã mở lại hoá đơn' });
    } catch (error) {
        serverError(res, error, 'Không mở lại được hoá đơn');
    }
};

// ================================================================
// ADMIN — CHUYỂN KHOẢN CHỜ XÁC NHẬN
// ================================================================

// GET /api/tuition/pending-transfers
exports.pendingTransfers = async (req, res) => {
    try {
        const data = await Payment.find({ method: 'transfer', status: 'pending' })
            .populate('invoiceId', 'code semester studentCode studentName targetClass total paidAmount')
            .sort({ createdAt: 1 })
            .lean();
        res.json({ success: true, data });
    } catch (error) {
        serverError(res, error, 'Không tải được danh sách chờ xác nhận');
    }
};

// PATCH /api/tuition/payments/:id/confirm
exports.confirmTransfer = async (req, res) => {
    try {
        const p = await Payment.findById(req.params.id).lean();
        if (!p || p.method !== 'transfer') return fail(res, 404, 'Không tìm thấy giao dịch chuyển khoản');

        const inv = await TuitionInvoice.findById(p.invoiceId).lean();
        if (!inv || inv.status === 'cancelled') return fail(res, 400, 'Hoá đơn không còn hiệu lực');

        const r = await S.settlePayment(p._id, { confirmedBy: meId(req), confirmedAt: new Date() });
        if (!r.ok) {
            return fail(res, 400, r.alreadyDone ? 'Giao dịch này đã được xác nhận rồi' : 'Giao dịch không còn chờ xác nhận');
        }
        res.json({ success: true, message: `Đã xác nhận ${p.amount.toLocaleString('vi-VN')}đ` });
    } catch (error) {
        serverError(res, error, 'Không xác nhận được');
    }
};

// PATCH /api/tuition/payments/:id/reject  { note }
exports.rejectTransfer = async (req, res) => {
    try {
        const note = String(req.body.note || '').trim();
        if (note.length < 3) return fail(res, 400, 'Ghi lý do (VD: Không thấy giao dịch trong sao kê)');
        const p = await S.closePending(req.params.id, 'rejected', {
            note,
            confirmedBy: meId(req),
            confirmedAt: new Date(),
        });
        if (!p) return fail(res, 400, 'Giao dịch không còn chờ xác nhận');
        notify.toUsers([p.studentId], {
            category: 'tuition',
            priority: 'high',
            title: 'Lệnh chuyển khoản bị từ chối',
            body: `Lệnh ${p.ref} (${p.amount.toLocaleString('vi-VN')}đ) không được xác nhận. Lý do: ${note}`,
            link: '/tabs/TuitionScreen',
            dedupeKey: `pay:${p._id}:rejected`,
        });
        res.json({ success: true, message: 'Đã từ chối' });
    } catch (error) {
        serverError(res, error, 'Không từ chối được');
    }
};

// ================================================================
// ADMIN — XUẤT EXCEL CÔNG NỢ
// ================================================================

const STATUS_LABEL = { unpaid: 'Chưa đóng', partial: 'Đóng một phần', paid: 'Đã đóng đủ', cancelled: 'Đã huỷ' };

// GET /api/tuition/export?semester&targetClass&status
exports.exportDebts = async (req, res) => {
    try {
        const rows = (
            await TuitionInvoice.find(invoiceFilter(req.query))
                .select('-items -adjustments')
                .sort({ targetClass: 1, studentCode: 1 })
                .lean()
        ).map(withRemaining);

        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Công nợ học phí');
        ws.columns = [
            { header: 'STT', key: 'stt', width: 6 },
            { header: 'MSSV', key: 'code', width: 12 },
            { header: 'Họ tên', key: 'name', width: 26 },
            { header: 'Lớp', key: 'cls', width: 12 },
            { header: 'Học kỳ', key: 'sem', width: 10 },
            { header: 'Số TC', key: 'tc', width: 7 },
            { header: 'Phải nộp', key: 'total', width: 14 },
            { header: 'Đã nộp', key: 'paid', width: 14 },
            { header: 'Còn nợ', key: 'remain', width: 14 },
            { header: 'Trạng thái', key: 'status', width: 15 },
            { header: 'Hạn nộp', key: 'due', width: 12 },
        ];
        const head = ws.getRow(1);
        head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF214D8A' } };
        head.alignment = { horizontal: 'center', vertical: 'middle' };
        head.height = 22;

        rows.forEach((r, i) => {
            const row = ws.addRow({
                stt: i + 1,
                code: r.studentCode,
                name: r.studentName,
                cls: r.targetClass,
                sem: r.semester,
                tc: r.totalCredits,
                total: r.total,
                paid: r.paidAmount,
                remain: { formula: `G${i + 2}-H${i + 2}`, result: r.remaining },
                status: r.overdue ? `${STATUS_LABEL[r.status]} (quá hạn)` : STATUS_LABEL[r.status],
                due: r.dueDate ? r.dueDate.split('-').reverse().join('/') : '',
            });
            if (r.overdue) row.getCell('status').font = { color: { argb: 'FFA8071A' }, bold: true };
        });

        const n = rows.length + 1;
        const sumRow = ws.addRow({
            name: 'TỔNG CỘNG',
            total: { formula: `SUM(G2:G${n})`, result: rows.reduce((s, r) => s + r.total, 0) },
            paid: { formula: `SUM(H2:H${n})`, result: rows.reduce((s, r) => s + r.paidAmount, 0) },
            remain: { formula: `SUM(I2:I${n})`, result: rows.reduce((s, r) => s + r.remaining, 0) },
        });
        sumRow.font = { bold: true };
        ['total', 'paid', 'remain'].forEach((k) => (ws.getColumn(k).numFmt = '#,##0'));
        ws.views = [{ state: 'frozen', ySplit: 1 }];

        const buf = Buffer.from(await wb.xlsx.writeBuffer());
        const name = `cong-no-hoc-phi-${String(req.query.semester || 'tat-ca').replace(/\s+/g, '-')}${req.query.targetClass ? `-${req.query.targetClass}` : ''}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
        res.send(buf);
    } catch (error) {
        serverError(res, error, 'Không xuất được công nợ');
    }
};
