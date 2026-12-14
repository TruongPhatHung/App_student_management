// utils/transcriptHtml.ts
//
// Dựng HTML "Bảng điểm toàn khoá" để in ra PDF.
// Chỉ dựng chuỗi HTML, không đụng API của Expo — nên chạy thử được
// ngoài app và dùng chung cho cả web lẫn điện thoại.

import { academicRank, conductRank, formatVN, overallRank } from '../constants/grading';

export interface TranscriptCourse {
    courseCode: string;
    courseName: string;
    credits: number;
    midtermScore: number | null;
    finalScore: number | null;
    score10: number | null;
    point4: number | null;
    letter: string | null;
    passed: boolean;
}

export interface TranscriptSemester {
    semester: string;
    courses: TranscriptCourse[];
    totalCredits: number;
    earnedCredits: number;
    gpa10: number | null;
    gpa4: number | null;
    trainingPoint: number | null;
}

export interface TranscriptData {
    profile: {
        fullName: string;
        studentCode: string;
        class?: string;
        cohort?: string | null;
    };
    cumulative: {
        gpa10: number | null;
        gpa4: number | null;
        totalCredits: number;
        earnedCredits: number;
        debtCredits: number;
    };
    semesters: TranscriptSemester[];
}

export interface TranscriptExtra {
    schoolName?: string;
    facultyName?: string;
    departmentName?: string;
    dateOfBirth?: string;
}

/** Chặn chèn mã HTML qua tên môn hay tên sinh viên */
const esc = (s: unknown): string =>
    String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

const n1 = (v: number | null | undefined) => (v === null || v === undefined ? '' : formatVN(v, 1));
const n2 = (v: number | null | undefined) => (v === null || v === undefined ? '—' : formatVN(v, 2));

/** 'HK1 2026' -> 'Học kỳ 1 · Năm học 2026-2027' (năm học bắt đầu tháng 9) */
const semesterTitle = (s: string): string => {
    const m = /^HK(\d+)\s+(\d{4})/.exec(String(s).trim());
    if (!m) return esc(s);
    const y = Number(m[2]);
    const term = m[1] === '3' ? 'Học kỳ hè' : `Học kỳ ${m[1]}`;
    return `${term} · Năm học ${y}-${y + 1}`;
};

/** Sắp tăng dần: bảng điểm giấy đọc từ học kỳ đầu tới học kỳ gần nhất */
const semesterOrder = (s: string): number => {
    const m = /^HK(\d+)\s+(\d{4})/.exec(String(s).trim());
    return m ? Number(m[2]) * 10 + Number(m[1]) : 0;
};

export function buildTranscriptHtml(data: TranscriptData, extra: TranscriptExtra = {}): string {
    const p = data.profile;
    const cum = data.cumulative;
    const rank = academicRank(cum.gpa4);
    const today = new Date();

    const semesters = [...data.semesters]
        .filter((s) => s.courses.length > 0)
        .sort((a, b) => semesterOrder(a.semester) - semesterOrder(b.semester));

    let stt = 0;

    const semesterBlocks = semesters
        .map((s) => {
            const conduct = conductRank(s.trainingPoint);
            const overall = overallRank(s.gpa4, s.trainingPoint);

            const courseRows = s.courses
                .map((c) => {
                    stt += 1;
                    const fail = c.score10 !== null && !c.passed;
                    return `
<tr${fail ? ' class="fail"' : ''}>
  <td class="c">${stt}</td>
  <td class="c">${esc(c.courseCode)}</td>
  <td>${esc(c.courseName)}</td>
  <td class="c">${c.credits}</td>
  <td class="c">${n1(c.midtermScore)}</td>
  <td class="c">${n1(c.finalScore)}</td>
  <td class="c b">${n1(c.score10)}</td>
  <td class="c b">${esc(c.letter || '')}</td>
  <td class="c">${c.point4 === null ? '' : n1(c.point4)}</td>
</tr>`;
                })
                .join('');

            return `
<tr class="sem"><td colspan="9">${semesterTitle(s.semester)}</td></tr>
${courseRows}
<tr class="sum">
  <td colspan="9">
    TB học kỳ: <b>${n2(s.gpa10)}</b> (hệ 10) · <b>${n2(s.gpa4)}</b> (hệ 4)
    &nbsp;|&nbsp; TC đạt: <b>${s.earnedCredits}/${s.totalCredits}</b>
    ${s.trainingPoint !== null ? `&nbsp;|&nbsp; Rèn luyện: <b>${s.trainingPoint}</b> (${esc(conduct.label)})` : ''}
    ${overall.level >= 0 ? `&nbsp;|&nbsp; Xếp loại: <b>${esc(overall.label)}</b>` : ''}
  </td>
</tr>`;
        })
        .join('');

    return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Bảng điểm - ${esc(p.studentCode)}</title>
<style>
  @page { size: A4; margin: 14mm 12mm 16mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Times New Roman', Times, serif; font-size: 11.5pt; color: #111; margin: 0; }
  .top { display: flex; justify-content: space-between; text-align: center; font-weight: bold; font-size: 11pt; }
  .top > div { width: 50%; }
  .top .sub { font-weight: bold; font-size: 10.5pt; margin-top: 2px; white-space: nowrap; }
  .top .nat { white-space: nowrap; }
  .top .line { width: 40%; margin: 3px auto 0; border-top: 1px solid #111; }
  h1 { text-align: center; font-size: 17pt; margin: 18px 0 12px; color: #214D8A; letter-spacing: .5px; }
  .info { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11pt; }
  .info td { padding: 2px 0; }
  .info td.k { width: 18%; color: #444; }
  table.g { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
  table.g th, table.g td { border: 1px solid #8a94a6; padding: 3px 4px; }
  table.g th { background: #214D8A; color: #fff; font-weight: bold; }
  table.g thead { display: table-header-group; }
  table.g tr { page-break-inside: avoid; }
  .c { text-align: center; }
  .b { font-weight: bold; }
  tr.sem td { background: #eef2f9; font-weight: bold; color: #214D8A; padding: 5px 6px; }
  tr.sum td { background: #fafbfc; font-size: 10pt; padding: 4px 6px; }
  tr.fail td { color: #a8071a; }
  .total { margin-top: 12px; border: 1.5px solid #214D8A; border-radius: 4px; padding: 8px 12px; display: flex; flex-wrap: wrap; gap: 6px 22px; font-size: 11pt; }
  .total b { color: #214D8A; }
  .sign { display: flex; justify-content: flex-end; margin-top: 18px; text-align: center; }
  .sign div { width: 45%; }
  .note { margin-top: 26px; font-size: 9pt; color: #666; font-style: italic; border-top: 1px dashed #bbb; padding-top: 6px; }
  @media screen { body { padding: 16px; max-width: 820px; margin: 0 auto; } }
</style>
</head>
<body>
  <div class="top">
    <div>${esc((extra.schoolName || 'Trường Đại học').toUpperCase())}<div class="sub">PHÒNG ĐÀO TẠO</div><div class="line"></div></div>
    <div><span class="nat">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</span><div class="sub">Độc lập - Tự do - Hạnh phúc</div><div class="line"></div></div>
  </div>

  <h1>BẢNG ĐIỂM HỌC TẬP</h1>

  <table class="info">
    <tr><td class="k">Họ và tên:</td><td><b>${esc(p.fullName)}</b></td>
        <td class="k">MSSV:</td><td><b>${esc(p.studentCode)}</b></td></tr>
    <tr><td class="k">Lớp:</td><td>${esc(p.class || '')}</td>
        <td class="k">Ngày sinh:</td><td>${esc(extra.dateOfBirth || '')}</td></tr>
    ${extra.departmentName || extra.facultyName ? `
    <tr><td class="k">Ngành:</td><td>${esc(extra.departmentName || '')}</td>
        <td class="k">Khoa:</td><td>${esc(extra.facultyName || '')}</td></tr>` : ''}
  </table>

  <table class="g">
    <thead>
      <tr>
        <th style="width:5%">STT</th>
        <th style="width:11%">Mã HP</th>
        <th>Tên học phần</th>
        <th style="width:5%">TC</th>
        <th style="width:7%">GK</th>
        <th style="width:7%">CK</th>
        <th style="width:7%">TK</th>
        <th style="width:6%">Chữ</th>
        <th style="width:6%">Hệ 4</th>
      </tr>
    </thead>
    <tbody>
      ${semesterBlocks || '<tr><td colspan="9" class="c">Chưa có điểm học phần nào</td></tr>'}
    </tbody>
  </table>

  <div class="total">
    <span>TB tích luỹ: <b>${n2(cum.gpa10)}</b> (hệ 10) · <b>${n2(cum.gpa4)}</b> (hệ 4)</span>
    <span>Xếp loại học lực: <b>${esc(rank.label)}</b></span>
    <span>Tín chỉ tích luỹ: <b>${cum.earnedCredits}</b></span>
    ${cum.debtCredits > 0 ? `<span>Tín chỉ nợ: <b style="color:#a8071a">${cum.debtCredits}</b></span>` : ''}
  </div>

  <div class="sign">
    <div><i>Ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}</i></div>
  </div>

  <div class="note">
    Bản in từ hệ thống SLMS để sinh viên tự theo dõi kết quả học tập. Bản này không có chữ ký, con dấu
    và không thay thế bảng điểm chính thức do Phòng Đào tạo cấp.
  </div>
</body>
</html>`;
}