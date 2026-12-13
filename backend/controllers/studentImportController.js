// controllers/studentImportController.js
//
// Nhập danh sách sinh viên từ Excel, hai bước:
//   1. dryRun = true  -> đọc, kiểm tra, trả về bản xem trước. KHÔNG ghi gì.
//   2. dryRun = false -> kiểm tra LẠI từ đầu rồi ghi những dòng hợp lệ.
//
// Bước 2 không tin kết quả bước 1: giữa hai lần bấm có thể admin khác
// vừa tạo trùng MSSV, hoặc máy khách gửi file khác. Kiểm lại tốn vài
// trăm ms, đổi lại không bao giờ ghi dữ liệu sai vào CSDL thật.

const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Faculty = require('../models/Faculty');
const Department = require('../models/Department');
const { parseStudentWorkbook, buildTemplate, MAX_ROWS } = require('../utils/studentImportParser');

const MIN_PASSWORD_LENGTH = 6;
// base64 phình 4/3 so với file gốc. 2000 dòng xlsx chỉ khoảng 150 KB,
// chặn ở 8 MB là rộng rãi mà vẫn chặn được file rác.
const MAX_BASE64_LENGTH = 8 * 1024 * 1024;

const fail = (res, code, message, extra = {}) =>
    res.status(code).json({ success: false, message, ...extra });

/** Bỏ tiền tố 'data:...;base64,' nếu máy khách gửi nguyên data URL */
const decodeBase64 = (s) => {
    const raw = String(s || '').replace(/^data:[^;]+;base64,/, '');
    return Buffer.from(raw, 'base64');
};

/**
 * Kiểm tra các dòng với CSDL: trùng tài khoản đã có, mã khoa/ngành.
 * Ghi lỗi thẳng vào row.errors, và gắn facultyId/departmentId vào row.data.
 */
async function checkAgainstDatabase(rows) {
    const ids = rows.map((r) => r.data.studentId).filter(Boolean);
    const emails = rows.map((r) => r.data.email).filter(Boolean);
    const usernames = ids.map((id) => id.toLowerCase());

    const [existing, faculties, departments] = await Promise.all([
        User.find({
            $or: [
                { studentId: { $in: ids } },
                { email: { $in: emails } },
                { username: { $in: usernames } },
            ],
        })
            .select('studentId email username fullName role')
            .lean(),
        Faculty.find().select('_id code name').lean(),
        Department.find().select('_id code name facultyId').lean(),
    ]);

    const byStudentId = new Map(existing.filter((u) => u.studentId).map((u) => [u.studentId, u]));
    const byEmail = new Map(existing.map((u) => [String(u.email).toLowerCase(), u]));
    const byUsername = new Map(existing.map((u) => [String(u.username).toLowerCase(), u]));

    const facultyByCode = new Map(faculties.map((f) => [String(f.code).toUpperCase(), f]));
    const deptByCode = new Map(departments.map((d) => [String(d.code).toUpperCase(), d]));

    for (const row of rows) {
        const d = row.data;

        const dupId = d.studentId && byStudentId.get(d.studentId);
        if (dupId) row.errors.push(`MSSV đã có trong hệ thống (${dupId.fullName})`);

        const dupEmail = d.email && byEmail.get(d.email);
        if (dupEmail && dupEmail !== dupId) {
            row.errors.push(`Email đã được dùng bởi ${dupEmail.fullName} (${dupEmail.role})`);
        }

        const dupUser = d.studentId && byUsername.get(d.studentId.toLowerCase());
        if (dupUser && dupUser !== dupId && dupUser !== dupEmail) {
            row.errors.push('Tên đăng nhập trùng với một tài khoản khác');
        }

        // ---- Khoa / ngành ----
        let faculty = null;
        let dept = null;

        if (d.departmentCode) {
            dept = deptByCode.get(d.departmentCode);
            if (!dept) row.errors.push(`Không có ngành mã "${d.departmentCode}"`);
        }
        if (d.facultyCode) {
            faculty = facultyByCode.get(d.facultyCode);
            if (!faculty) row.errors.push(`Không có khoa mã "${d.facultyCode}"`);
        }

        // Chỉ ghi ngành thì suy ra khoa từ ngành
        if (dept && !faculty && dept.facultyId) {
            faculty = faculties.find((f) => String(f._id) === String(dept.facultyId)) || null;
        }

        // Ghi cả hai mà ngành không thuộc khoa đó
        if (dept && faculty && dept.facultyId && String(dept.facultyId) !== String(faculty._id)) {
            row.errors.push(`Ngành ${d.departmentCode} không thuộc khoa ${d.facultyCode}`);
        }

        d.facultyId = faculty?._id || null;
        d.departmentId = dept?._id || null;
        d.facultyName = faculty?.name || '';
        d.departmentName = dept?.name || '';
    }
}

/** Dòng gọn để gửi về máy khách */
const toPreview = (r) => ({
    rowNumber: r.rowNumber,
    studentId: r.data.studentId,
    fullName: r.data.fullName,
    email: r.data.email,
    class: r.data.class,
    departmentName: r.data.departmentName,
    errors: r.errors,
});

// ============================================================
// GET /api/student-import/template
// ============================================================
exports.downloadTemplate = async (req, res) => {
    try {
        const [faculties, departments] = await Promise.all([
            Faculty.find().select('code name').sort({ code: 1 }).lean(),
            Department.find().select('code name').sort({ code: 1 }).lean(),
        ]);

        const buffer = await buildTemplate({ faculties, departments });

        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader('Content-Disposition', 'attachment; filename="mau-nhap-sinh-vien.xlsx"');
        res.send(Buffer.from(buffer));
    } catch (error) {
        console.error('Lỗi tạo file mẫu:', error);
        fail(res, 500, 'Không tạo được file mẫu');
    }
};

// ============================================================
// POST /api/student-import
// body: { fileBase64, defaultPassword, emailDomain?, dryRun }
// ============================================================
exports.importStudents = async (req, res) => {
    try {
        const { fileBase64, defaultPassword = '', emailDomain = '', dryRun = true } = req.body;

        if (!fileBase64) return fail(res, 400, 'Chưa chọn file');
        if (String(fileBase64).length > MAX_BASE64_LENGTH) {
            return fail(res, 413, 'File quá lớn. Chia nhỏ danh sách rồi nhập lần lượt.');
        }

        if (!dryRun && String(defaultPassword).length < MIN_PASSWORD_LENGTH) {
            return fail(res, 400, `Mật khẩu ban đầu phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự`);
        }

        // ---- Đọc file ----
        const { rows, headerErrors, mappedColumns } = await parseStudentWorkbook(
            decodeBase64(fileBase64),
            { emailDomain: String(emailDomain).trim() }
        );

        if (rows.length === 0) {
            return fail(res, 400, headerErrors[0] || 'File không có dòng sinh viên nào', {
                headerErrors,
            });
        }

        // ---- Đối chiếu CSDL ----
        await checkAgainstDatabase(rows);

        const valid = rows.filter((r) => r.errors.length === 0);
        const invalid = rows.filter((r) => r.errors.length > 0);

        const summary = {
            total: rows.length,
            valid: valid.length,
            invalid: invalid.length,
            columns: Object.keys(mappedColumns),
        };

        // ---- Bước 1: chỉ xem trước ----
        if (dryRun) {
            return res.json({
                success: true,
                dryRun: true,
                summary,
                headerErrors,
                // Dòng lỗi lên đầu để admin thấy ngay
                rows: [...invalid, ...valid].map(toPreview),
            });
        }

        // ---- Bước 2: ghi ----
        if (valid.length === 0) {
            return fail(res, 400, 'Không có dòng hợp lệ nào để nhập', { summary });
        }

        // Băm mật khẩu MỘT lần rồi dùng chung.
        //
        // insertMany KHÔNG chạy hook pre('save') trong models/User.js, nên
        // phải tự băm ở đây — quên bước này là lưu mật khẩu dạng chữ thường.
        // Băm riêng từng người (vd mật khẩu = MSSV) với bcryptjs mất ~80ms
        // mỗi lần, 2000 sinh viên là gần 3 phút: yêu cầu HTTP hết giờ trước.
        const hashed = await bcrypt.hash(String(defaultPassword), await bcrypt.genSalt(10));

        const docs = valid.map((r) => ({
            username: r.data.studentId.toLowerCase(),
            studentId: r.data.studentId,
            fullName: r.data.fullName,
            email: r.data.email,
            password: hashed,
            role: 'student',
            class: r.data.class,
            course: r.data.course,
            gender: r.data.gender,
            dateOfBirth: r.data.dateOfBirth,
            placeOfBirth: r.data.placeOfBirth,
            phone: r.data.phone,
            facultyId: r.data.facultyId,
            departmentId: r.data.departmentId,
            isActive: true,
            status: 'active',
            // Mật khẩu dùng chung cả đợt, nên buộc đổi ở lần đăng nhập đầu
            isFirstLogin: true,
            createdBy: req.user._id || req.user.id,
        }));

        let insertedCount = 0;
        const skipped = invalid.map((r) => ({
            rowNumber: r.rowNumber,
            studentId: r.data.studentId,
            reason: r.errors.join('; '),
        }));

        try {
            const inserted = await User.insertMany(docs, { ordered: false });
            insertedCount = inserted.length;
        } catch (e) {
            // ordered:false — dòng hỏng không chặn các dòng khác. Những dòng
            // đã ghi được vẫn nằm trong CSDL; lấy số thật và báo dòng hỏng.
            insertedCount = e.insertedDocs?.length ?? e.result?.insertedCount ?? 0;
            for (const we of e.writeErrors || []) {
                const idx = we.index ?? we.err?.index;
                const src = valid[idx];
                skipped.push({
                    rowNumber: src?.rowNumber,
                    studentId: src?.data.studentId,
                    reason:
                        (we.code ?? we.err?.code) === 11000
                            ? 'Trùng MSSV hoặc email (vừa có người tạo)'
                            : we.errmsg || we.err?.errmsg || 'Lỗi ghi',
                });
            }
            if (!e.writeErrors && insertedCount === 0) throw e;
        }

        skipped.sort((a, b) => (a.rowNumber || 0) - (b.rowNumber || 0));

        res.status(201).json({
            success: true,
            dryRun: false,
            message:
                skipped.length > 0
                    ? `Đã nhập ${insertedCount} sinh viên, bỏ qua ${skipped.length} dòng`
                    : `Đã nhập ${insertedCount} sinh viên`,
            insertedCount,
            skipped,
            summary,
        });
    } catch (error) {
        console.error('Lỗi nhập sinh viên:', error);
        fail(res, 500, 'Không thể nhập danh sách sinh viên');
    }
};

exports.MAX_ROWS = MAX_ROWS;