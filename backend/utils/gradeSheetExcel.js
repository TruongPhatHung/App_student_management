// utils/gradeSheetExcel.js
//
// Dựng file Excel "Bảng điểm học phần" theo kiểu giấy tờ của trường.
//
// Cột Điểm TK, Điểm chữ, Hệ 4, Kết quả là CÔNG THỨC EXCEL THẬT (kèm sẵn
// kết quả đã tính). Giảng viên mở file, sửa điểm GK/CK là các cột còn
// lại tự tính lại — dùng được luôn làm bảng nháp trước khi nhập lên app.

const ExcelJS = require('exceljs');
const {
    MIDTERM_WEIGHT,
    GRADE_BANDS,
    courseAverage,
    toPoint4,
    toLetter,
    isPassed,
    round,
} = require('./gradeScale');

const FONT = 'Times New Roman';
const BLUE = 'FF214D8A';
const THIN = { style: 'thin', color: { argb: 'FF9AA5B8' } };
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };

// Bảng tra cho hàm LOOKUP của Excel — dựng từ GRADE_BANDS để không bao giờ
// lệch với thang điểm trong code. LOOKUP cần mốc tăng dần.
const ASC = [...GRADE_BANDS].sort((a, b) => a.min - b.min);
const LOOKUP_KEYS = `{${ASC.map((b) => b.min).join(',')}}`;
const LOOKUP_LETTERS = `{${ASC.map((b) => `"${b.letter}"`).join(',')}}`;
const LOOKUP_POINT4 = `{${ASC.map((b) => b.point4).join(',')}}`;

/**
 * @param {object} meta   { schoolName, courseCode, courseName, credits, targetClass,
 *                          targetGroup, semester, lecturerName }
 * @param {object[]} rows [{ studentCode, fullName, midtermScore, finalScore, banned }]
 * @returns {Promise<Buffer>}
 */
async function buildGradeSheet(meta, rows) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'SLMS';
    wb.created = new Date();
    // Excel tính lại toàn bộ công thức khi mở file
    wb.calcProperties = { fullCalcOnLoad: true };

    const ws = wb.addWorksheet('Bảng điểm', {
        pageSetup: {
            paperSize: 9, // A4
            orientation: 'portrait',
            fitToPage: true,
            fitToWidth: 1,
            fitToHeight: 0,
            margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
        },
    });

    ws.columns = [
        { key: 'stt', width: 5 },
        { key: 'code', width: 12 },
        { key: 'name', width: 26 },
        { key: 'gk', width: 9 },
        { key: 'ck', width: 9 },
        { key: 'tk', width: 9 },
        { key: 'letter', width: 8 },
        { key: 'p4', width: 7 },
        { key: 'result', width: 11 },
        { key: 'note', width: 14 },
    ];
    const LAST_COL = 'J';

    const text = (cell, value, opts = {}) => {
        const c = ws.getCell(cell);
        c.value = value;
        c.font = { name: FONT, size: opts.size || 11, bold: !!opts.bold, italic: !!opts.italic, color: opts.color };
        c.alignment = { horizontal: opts.align || 'left', vertical: 'middle', wrapText: !!opts.wrap };
        return c;
    };

    // ---------- Tiêu đề ----------
    ws.mergeCells('A1:E1');
    text('A1', (meta.schoolName || 'TRƯỜNG ĐẠI HỌC').toUpperCase(), {
        bold: true,
        size: 11,
        align: 'center',
        wrap: true,
    });
    // Tên trường dài thì xuống hai dòng thay vì tràn sang cột bên phải
    ws.getRow(1).height = 30;
    ws.mergeCells('F1:J1');
    text('F1', 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { bold: true, size: 11, align: 'center' });
    ws.mergeCells('A2:E2');
    text('A2', 'PHÒNG ĐÀO TẠO', { bold: true, size: 10, align: 'center' });
    ws.mergeCells('F2:J2');
    text('F2', 'Độc lập - Tự do - Hạnh phúc', { bold: true, size: 11, align: 'center' });

    ws.mergeCells(`A4:${LAST_COL}4`);
    text('A4', 'BẢNG ĐIỂM HỌC PHẦN', { bold: true, size: 16, align: 'center', color: { argb: BLUE } });
    ws.getRow(4).height = 26;

    const groupLabel =
        meta.targetGroup && meta.targetGroup !== 'all' ? ` · Nhóm ${meta.targetGroup}` : '';

    ws.mergeCells('A6:E6');
    text('A6', `Học phần: ${meta.courseName}`, { bold: true });
    ws.mergeCells('F6:J6');
    text('F6', `Mã HP: ${meta.courseCode}   ·   Số TC: ${meta.credits}`);
    ws.mergeCells('A7:E7');
    text('A7', `Lớp: ${meta.targetClass}${groupLabel}`);
    ws.mergeCells('F7:J7');
    text('F7', `Học kỳ: ${meta.semester}`);
    ws.mergeCells('A8:E8');
    text('A8', `Giảng viên: ${meta.lecturerName || ''}`);
    ws.mergeCells('F8:J8');
    text('F8', `Trọng số: GK ${MIDTERM_WEIGHT * 100}% · CK ${(1 - MIDTERM_WEIGHT) * 100}%`, {
        italic: true,
    });

    // ---------- Tiêu đề bảng ----------
    const HEAD = 10;
    const heads = ['STT', 'MSSV', 'Họ và tên', 'Điểm GK', 'Điểm CK', 'Điểm TK', 'Điểm chữ', 'Hệ 4', 'Kết quả', 'Ghi chú'];
    const headRow = ws.getRow(HEAD);
    heads.forEach((h, i) => {
        const c = headRow.getCell(i + 1);
        c.value = h;
        c.font = { name: FONT, size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE } };
        c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        c.border = BORDER;
    });
    headRow.height = 30;

    // ---------- Dữ liệu ----------
    const first = HEAD + 1;
    const stats = { count: 0, passed: 0, failed: 0, banned: 0, missing: 0, sum: 0, graded: 0 };
    const letterCount = Object.fromEntries(GRADE_BANDS.map((b) => [b.letter, 0]));

    rows.forEach((r, i) => {
        const n = first + i;
        const row = ws.getRow(n);

        // Bị cấm thi: không có điểm CK, kết quả coi như không đạt
        const finalScore = r.banned ? null : r.finalScore;
        const tk = courseAverage(r.midtermScore, finalScore);
        const letter = r.banned ? 'F' : toLetter(tk);
        const p4 = r.banned ? 0 : toPoint4(tk);
        const result = r.banned
            ? 'Không đạt'
            : tk === null
                ? ''
                : isPassed(tk)
                    ? 'Đạt'
                    : 'Không đạt';

        stats.count += 1;
        if (r.banned) stats.banned += 1;
        if (tk === null && !r.banned) stats.missing += 1;
        if (tk !== null) {
            stats.sum += tk;
            stats.graded += 1;
        }
        if (result === 'Đạt') stats.passed += 1;
        if (result === 'Không đạt') stats.failed += 1;
        if (letter && (tk !== null || r.banned)) letterCount[letter] += 1;

        row.getCell(1).value = i + 1;
        row.getCell(2).value = r.studentCode || '';
        row.getCell(3).value = r.fullName || '';
        row.getCell(4).value = r.midtermScore ?? null;
        row.getCell(5).value = finalScore ?? null;

        // Công thức kèm kết quả tính sẵn. Máy xem trước không tính công
        // thức (Zalo, Google Drive xem nhanh) vẫn hiện đúng số.
        const D = `D${n}`;
        const E = `E${n}`;
        const F = `F${n}`;

        if (r.banned) {
            row.getCell(6).value = null;
            row.getCell(7).value = 'F';
            row.getCell(8).value = 0;
            row.getCell(9).value = 'Không đạt';
        } else {
            row.getCell(6).value = {
                formula: `IF(${E}="","",ROUND(IF(${D}="",${E},${D}*${MIDTERM_WEIGHT}+${E}*${round(1 - MIDTERM_WEIGHT, 2)}),1))`,
                result: tk ?? '',
            };
            row.getCell(7).value = {
                formula: `IF(${F}="","",LOOKUP(${F},${LOOKUP_KEYS},${LOOKUP_LETTERS}))`,
                result: tk === null ? '' : letter,
            };
            row.getCell(8).value = {
                formula: `IF(${F}="","",LOOKUP(${F},${LOOKUP_KEYS},${LOOKUP_POINT4}))`,
                result: tk === null ? '' : p4,
            };
            row.getCell(9).value = {
                formula: `IF(${F}="","",IF(${F}>=4,"Đạt","Không đạt"))`,
                result,
            };
        }
        row.getCell(10).value = r.banned ? 'Cấm thi' : tk === null ? 'Chưa đủ điểm' : '';

        row.eachCell({ includeEmpty: true }, (c, col) => {
            if (col > 10) return;
            c.border = BORDER;
            c.font = { name: FONT, size: 11 };
            c.alignment = {
                vertical: 'middle',
                horizontal: col === 3 || col === 10 ? 'left' : 'center',
            };
            if (col >= 4 && col <= 6) c.numFmt = '0.0';
            if (col === 8) c.numFmt = '0.0';
        });

        // Tô màu cho dễ soát bằng mắt
        if (r.banned) {
            row.getCell(10).font = { name: FONT, size: 11, bold: true, color: { argb: 'FFA8071A' } };
        }
        if (result === 'Không đạt') {
            row.getCell(9).font = { name: FONT, size: 11, color: { argb: 'FFA8071A' } };
        }
        if (i % 2 === 1) {
            row.eachCell({ includeEmpty: true }, (c, col) => {
                if (col <= 10) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F7FB' } };
            });
        }
    });

    const last = first + rows.length - 1;

    // ---------- Thống kê ----------
    let s = last + 2;
    ws.mergeCells(`A${s}:C${s}`);
    text(`A${s}`, 'THỐNG KÊ', { bold: true, color: { argb: BLUE } });
    s += 1;

    const statLines = [
        ['Sĩ số', stats.count],
        ['Đạt', `${stats.passed} (${pct(stats.passed, stats.count)})`],
        ['Không đạt', `${stats.failed} (${pct(stats.failed, stats.count)})`],
        ['Cấm thi', stats.banned],
        ['Chưa đủ điểm', stats.missing],
        ['Điểm TB lớp (hệ 10)', stats.graded ? round(stats.sum / stats.graded, 2) : '—'],
    ];
    statLines.forEach(([label, value]) => {
        ws.mergeCells(`A${s}:C${s}`);
        text(`A${s}`, label);
        text(`D${s}`, value, { bold: true, align: 'center' });
        s += 1;
    });

    // Phân bố điểm chữ bên phải khối thống kê
    let p = last + 2;
    ws.mergeCells(`F${p}:H${p}`);
    text(`F${p}`, 'PHÂN BỐ ĐIỂM CHỮ', { bold: true, color: { argb: BLUE } });
    p += 1;
    for (const b of GRADE_BANDS) {
        text(`F${p}`, b.letter, { align: 'center', bold: true });
        text(`G${p}`, letterCount[b.letter], { align: 'center' });
        text(`H${p}`, pct(letterCount[b.letter], stats.count), { align: 'center' });
        p += 1;
    }

    // ---------- Chữ ký ----------
    const sign = Math.max(s, p) + 1;
    const d = new Date();
    ws.mergeCells(`G${sign}:J${sign}`);
    text(`G${sign}`, `Ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`, {
        italic: true,
        align: 'center',
    });
    ws.mergeCells(`A${sign + 1}:D${sign + 1}`);
    text(`A${sign + 1}`, 'TRƯỞNG BỘ MÔN', { bold: true, align: 'center' });
    ws.mergeCells(`G${sign + 1}:J${sign + 1}`);
    text(`G${sign + 1}`, 'GIẢNG VIÊN', { bold: true, align: 'center' });
    ws.mergeCells(`A${sign + 2}:D${sign + 2}`);
    text(`A${sign + 2}`, '(Ký, ghi rõ họ tên)', { italic: true, size: 10, align: 'center' });
    ws.mergeCells(`G${sign + 2}:J${sign + 2}`);
    text(`G${sign + 2}`, '(Ký, ghi rõ họ tên)', { italic: true, size: 10, align: 'center' });
    ws.mergeCells(`G${sign + 6}:J${sign + 6}`);
    text(`G${sign + 6}`, meta.lecturerName || '', { bold: true, align: 'center' });

    // In lặp dòng tiêu đề bảng ở mỗi trang
    ws.pageSetup.printTitlesRow = `${HEAD}:${HEAD}`;
    ws.views = [{ state: 'frozen', ySplit: HEAD }];

    return Buffer.from(await wb.xlsx.writeBuffer());
}

function pct(a, b) {
    if (!b) return '0%';
    return `${Math.round((a / b) * 1000) / 10}%`;
}

/** Tên file an toàn: bỏ dấu, bỏ ký tự lạ */
function safeFileName(s) {
    return String(s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/đ/gi, 'd')
        .replace(/[^a-zA-Z0-9._-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
}

module.exports = { buildGradeSheet, safeFileName };