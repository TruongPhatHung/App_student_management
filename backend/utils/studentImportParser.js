// utils/studentImportParser.js
//
// Đọc file Excel danh sách sinh viên thành các dòng đã kiểm tra.
// File này KHÔNG đụng tới CSDL — chỉ đọc và kiểm tra định dạng, nên
// chạy thử được mà không cần Mongo. Phần tra trùng trong CSDL nằm ở
// controllers/studentImportController.js.

const ExcelJS = require('exceljs');

const MAX_ROWS = 2000;
const STUDENT_ID_RE = /^[A-Z0-9]{5,20}$/;   // khớp models/User.js
const EMAIL_RE = /^\S+@\S+\.\S+$/;

/**
 * Tên cột chấp nhận được. So khớp sau khi bỏ dấu, bỏ khoảng trắng,
 * viết thường — nên "Họ và tên", "HO TEN", "họ tên" đều ra fullName.
 * Người dùng hay tự đặt tên cột theo thói quen, bắt chính xác một kiểu
 * là file nào cũng báo lỗi.
 */
const COLUMN_ALIASES = {
    studentId: ['mssv', 'masosinhvien', 'masinhvien', 'masv', 'studentid'],
    fullName: ['hoten', 'hovaten', 'tensinhvien', 'fullname'],
    // Nhiều file tách "Họ đệm" + "Tên" làm hai cột — ghép lại khi đọc
    lastName: ['ho', 'holot', 'hodem', 'hovatendem', 'lastname'],
    firstName: ['ten', 'firstname'],
    email: ['email', 'mail', 'thudientu'],
    class: ['lop', 'malop', 'lopsinhhoat', 'class'],
    // "Khóa" và "Khoa" bỏ dấu đều ra "khoa". Chữ "khoa" trần để cho Khóa
    // học (K23) vì danh sách sinh viên hay có cột này; mã khoa thì bắt
    // buộc ghi "Mã khoa" cho khỏi nhầm.
    course: ['khoa', 'khoahoc', 'nienkhoa', 'khoasv', 'course'],
    gender: ['gioitinh', 'phai', 'gender'],
    dateOfBirth: ['ngaysinh', 'ns', 'dob', 'dateofbirth'],
    placeOfBirth: ['noisinh', 'placeofbirth'],
    phone: ['sodienthoai', 'sdt', 'dienthoai', 'phone'],
    facultyCode: ['makhoa', 'faculty', 'facultycode'],
    departmentCode: ['manganh', 'nganh', 'department', 'departmentcode', 'chuyennganh'],
};

const normalizeHeader = (s) =>
    String(s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

const HEADER_LOOKUP = (() => {
    const map = new Map();
    for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
        for (const a of aliases) map.set(normalizeHeader(a), field);
    }
    return map;
})();

/**
 * Giá trị ô ra chuỗi. Excel có nhiều kiểu ô dễ bẫy:
 *   - Email gõ vào thường bị Excel tự biến thành liên kết -> { text, hyperlink }
 *   - Ô định dạng chữ có màu -> { richText: [...] }
 *   - Ô công thức -> { formula, result }
 *   - MSSV gõ dạng số -> 2311001 (number)
 */
const cellText = (v) => {
    if (v === null || v === undefined) return '';
    if (v instanceof Date) return v;
    if (typeof v === 'object') {
        if (v.richText) return v.richText.map((r) => r.text).join('').trim();
        if (v.text !== undefined) return cellText(v.text);
        if (v.result !== undefined) return cellText(v.result);
        if (v.hyperlink) return String(v.hyperlink).replace(/^mailto:/i, '').trim();
        return '';
    }
    return String(v).trim();
};

const pad = (n) => String(n).padStart(2, '0');

/**
 * Ngày sinh về dạng 'DD/MM/YYYY'.
 * Nhận: ô kiểu ngày của Excel, '5/9/2005', '05-09-2005', '2005-09-05'.
 * Trả về null nếu có nhập mà không đọc được, '' nếu để trống.
 */
const parseDob = (v) => {
    if (v === '' || v === null || v === undefined) return '';

    if (v instanceof Date && !Number.isNaN(v.getTime())) {
        // Excel lưu ngày không kèm múi giờ — đọc theo UTC để không lệch 1 ngày
        return `${pad(v.getUTCDate())}/${pad(v.getUTCMonth() + 1)}/${v.getUTCFullYear()}`;
    }

    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (m) {
        const [, d, mo, y] = m.map(Number);
        if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) return `${pad(d)}/${pad(mo)}/${y}`;
        return null;
    }
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (m) {
        const [, y, mo, d] = m.map(Number);
        if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) return `${pad(d)}/${pad(mo)}/${y}`;
        return null;
    }
    return null;
};

const parseGender = (v) => {
    const s = normalizeHeader(v);
    if (!s) return '';
    if (['nam', 'male', 'm'].includes(s)) return 'Nam';
    if (['nu', 'female', 'f'].includes(s)) return 'Nữ';
    return null;
};

/**
 * Đọc file Excel.
 * @param {Buffer} buffer
 * @param {{ emailDomain?: string }} options
 * @returns {Promise<{ rows: object[], headerErrors: string[], mappedColumns: object }>}
 *
 * Mỗi dòng trả về: { rowNumber, data, errors: string[] }
 * rowNumber là số dòng THẬT trong Excel để admin mở file ra sửa đúng chỗ.
 */
async function parseStudentWorkbook(buffer, { emailDomain = '' } = {}) {
    const wb = new ExcelJS.Workbook();
    try {
        await wb.xlsx.load(buffer);
    } catch (e) {
        return {
            rows: [],
            mappedColumns: {},
            headerErrors: [
                'Không đọc được file. Chỉ nhận file .xlsx — file .xls cũ hãy mở bằng Excel rồi "Lưu thành" .xlsx.',
            ],
        };
    }

    const ws = wb.worksheets[0];
    if (!ws) {
        return { rows: [], mappedColumns: {}, headerErrors: ['File không có trang tính nào'] };
    }

    // ---- Tìm dòng tiêu đề: dòng đầu tiên trong 10 dòng đầu có cột MSSV ----
    // File của phòng đào tạo hay có vài dòng tên trường, tiêu đề phía trên.
    let headerRowNumber = 0;
    const colOf = {};

    for (let r = 1; r <= Math.min(10, ws.rowCount); r++) {
        const row = ws.getRow(r);
        const found = {};
        row.eachCell({ includeEmpty: false }, (cell, col) => {
            const field = HEADER_LOOKUP.get(normalizeHeader(cellText(cell.value)));
            if (field && !found[field]) found[field] = col;
        });
        if (found.studentId && (found.fullName || (found.lastName && found.firstName))) {
            headerRowNumber = r;
            Object.assign(colOf, found);
            break;
        }
    }

    if (!headerRowNumber) {
        return {
            rows: [],
            mappedColumns: {},
            headerErrors: [
                'Không tìm thấy dòng tiêu đề. File phải có cột "MSSV" và cột "Họ tên" (hoặc hai cột "Họ đệm" + "Tên") ở một trong 10 dòng đầu.',
            ],
        };
    }

    const headerErrors = [];
    if (!colOf.email && !emailDomain) {
        headerErrors.push(
            'File không có cột Email. Nhập "Tên miền email" để hệ thống tự tạo email dạng MSSV@tên-miền.'
        );
    }

    // ---- Đọc từng dòng dữ liệu ----
    const rows = [];

    for (let r = headerRowNumber + 1; r <= ws.rowCount; r++) {
        const row = ws.getRow(r);
        const get = (field) => (colOf[field] ? cellText(row.getCell(colOf[field]).value) : '');

        const rawId = get('studentId');
        const rawName =
            get('fullName') || [get('lastName'), get('firstName')].filter(Boolean).join(' ');

        // Bỏ qua dòng trống hoàn toàn — Excel hay để lại dòng định dạng rỗng ở cuối
        if (!rawId && !rawName) continue;

        if (rows.length >= MAX_ROWS) {
            headerErrors.push(`File quá ${MAX_ROWS} sinh viên — chia thành nhiều file rồi nhập lần lượt.`);
            break;
        }

        const errors = [];

        const studentId = String(rawId instanceof Date ? '' : rawId).toUpperCase().replace(/\s+/g, '');
        if (!studentId) errors.push('Thiếu MSSV');
        else if (!STUDENT_ID_RE.test(studentId)) errors.push(`MSSV "${studentId}" không hợp lệ (5–20 chữ/số)`);

        const fullName = String(rawName).replace(/\s+/g, ' ').trim();
        if (!fullName) errors.push('Thiếu họ tên');
        else if (fullName.length < 2 || fullName.length > 100) errors.push('Họ tên phải từ 2 đến 100 ký tự');

        let email = String(get('email')).toLowerCase();
        if (!email && emailDomain && studentId) {
            email = `${studentId.toLowerCase()}@${emailDomain.replace(/^@/, '').toLowerCase()}`;
        }
        if (!email) errors.push('Thiếu email');
        else if (!EMAIL_RE.test(email)) errors.push(`Email "${email}" không hợp lệ`);

        const rawDob = colOf.dateOfBirth ? row.getCell(colOf.dateOfBirth).value : '';
        const dob = parseDob(rawDob instanceof Date ? rawDob : cellText(rawDob));
        if (dob === null) errors.push(`Ngày sinh "${cellText(rawDob)}" không đọc được (dùng DD/MM/YYYY)`);

        const gender = parseGender(get('gender'));
        if (gender === null) errors.push(`Giới tính "${get('gender')}" không hợp lệ (Nam/Nữ)`);

        rows.push({
            rowNumber: r,
            errors,
            data: {
                studentId,
                fullName,
                email,
                class: String(get('class')).toUpperCase(),
                course: String(get('course')),
                gender: gender || '',
                dateOfBirth: dob || '',
                placeOfBirth: String(get('placeOfBirth')),
                phone: String(get('phone')).replace(/[^\d+]/g, ''),
                facultyCode: String(get('facultyCode')).toUpperCase(),
                departmentCode: String(get('departmentCode')).toUpperCase(),
            },
        });
    }

    // ---- Trùng NGAY TRONG FILE ----
    const seenId = new Map();
    const seenEmail = new Map();
    for (const row of rows) {
        const { studentId, email } = row.data;
        if (studentId) {
            if (seenId.has(studentId)) {
                row.errors.push(`MSSV trùng với dòng ${seenId.get(studentId)} trong file`);
            } else seenId.set(studentId, row.rowNumber);
        }
        if (email) {
            if (seenEmail.has(email)) {
                row.errors.push(`Email trùng với dòng ${seenEmail.get(email)} trong file`);
            } else seenEmail.set(email, row.rowNumber);
        }
    }

    return { rows, headerErrors, mappedColumns: colOf };
}

/**
 * Tạo file mẫu. Cột MSSV định dạng Chữ để Excel không nuốt số 0 ở đầu
 * (MSSV "0231001" gõ vào ô số sẽ thành 231001).
 */
async function buildTemplate({ faculties = [], departments = [] } = {}) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'SLMS';

    const ws = wb.addWorksheet('Danh sách sinh viên');
    ws.columns = [
        { header: 'MSSV', key: 'studentId', width: 14, style: { numFmt: '@' } },
        { header: 'Họ tên', key: 'fullName', width: 28 },
        { header: 'Email', key: 'email', width: 30 },
        { header: 'Lớp', key: 'class', width: 12 },
        { header: 'Khóa', key: 'course', width: 8 },
        { header: 'Giới tính', key: 'gender', width: 10 },
        { header: 'Ngày sinh', key: 'dateOfBirth', width: 13, style: { numFmt: '@' } },
        { header: 'Nơi sinh', key: 'placeOfBirth', width: 16 },
        { header: 'SĐT', key: 'phone', width: 13, style: { numFmt: '@' } },
        { header: 'Mã khoa', key: 'facultyCode', width: 10 },
        { header: 'Mã ngành', key: 'departmentCode', width: 11 },
    ];

    const header = ws.getRow(1);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF214D8A' } };
    header.alignment = { vertical: 'middle', horizontal: 'center' };
    header.height = 22;

    ws.addRow({
        studentId: '2311001',
        fullName: 'Nguyễn Văn An',
        email: '2311001@student.ctut.edu.vn',
        class: 'KTPM2311',
        course: 'K23',
        gender: 'Nam',
        dateOfBirth: '05/09/2005',
        placeOfBirth: 'Cần Thơ',
        phone: '0901234567',
        facultyCode: faculties[0]?.code || 'CNTT',
        departmentCode: departments[0]?.code || 'KTPM',
    });
    ws.addRow({
        studentId: '2311002',
        fullName: 'Trần Thị Bình',
        email: '',
        class: 'KTPM2311',
        course: 'K23',
        gender: 'Nữ',
        dateOfBirth: '17/03/2005',
        placeOfBirth: 'Vĩnh Long',
        phone: '',
        facultyCode: faculties[0]?.code || 'CNTT',
        departmentCode: departments[0]?.code || 'KTPM',
    });
    ws.views = [{ state: 'frozen', ySplit: 1 }];

    // ---- Trang hướng dẫn + bảng mã khoa/ngành ----
    const guide = wb.addWorksheet('Hướng dẫn');
    guide.columns = [{ width: 22 }, { width: 70 }];
    const lines = [
        ['Cột bắt buộc', 'MSSV, Họ tên. Email bắt buộc nếu không nhập "Tên miền email" trên màn nhập.'],
        ['MSSV', '5–20 ký tự, chỉ chữ và số. Không trùng với sinh viên đã có.'],
        ['Ngày sinh', 'DD/MM/YYYY, ví dụ 05/09/2005.'],
        ['Giới tính', 'Nam hoặc Nữ.'],
        ['Mã khoa / Mã ngành', 'Lấy theo bảng bên dưới. Để trống cũng được, gán sau.'],
        ['Mật khẩu', 'Không nhập trong file. Đặt mật khẩu ban đầu trên màn nhập; sinh viên phải đổi ở lần đăng nhập đầu.'],
        ['Xoá 2 dòng mẫu', 'Hai dòng Nguyễn Văn An và Trần Thị Bình là ví dụ — xoá trước khi nhập.'],
        [],
        ['MÃ KHOA', 'TÊN KHOA'],
        ...faculties.map((f) => [f.code, f.name]),
        [],
        ['MÃ NGÀNH', 'TÊN NGÀNH'],
        ...departments.map((d) => [d.code, d.name]),
    ];
    lines.forEach((l) => guide.addRow(l));
    guide.getColumn(1).font = { bold: true };

    return wb.xlsx.writeBuffer();
}

module.exports = {
    MAX_ROWS,
    parseStudentWorkbook,
    buildTemplate,
    // xuất riêng để kiểm thử
    _internal: { normalizeHeader, cellText, parseDob, parseGender },
};