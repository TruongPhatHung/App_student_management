/**
 * Năm học bắt đầu từ tháng 9.
 * Tháng 1-8/2027 vẫn thuộc năm học 2026.
 */
export const currentAcademicYear = (d: Date = new Date()): number =>
    d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;

/** Sinh danh sách học kỳ quanh năm học hiện tại */
export const generateSemesters = (back = 1, forward = 1): string[] => {
    const y = currentAcademicYear();
    const list: string[] = [];
    for (let i = -back; i <= forward; i++) {
        for (const hk of [1, 2, 3]) {
            list.push(`HK${hk} ${y + i}`);
        }
    }
    return list;
};

/** Học kỳ đang diễn ra — dùng làm giá trị mặc định của form */
export const currentSemester = (d: Date = new Date()): string => {
    const y = currentAcademicYear(d);
    const m = d.getMonth() + 1;
    if (m >= 9 || m === 1) return `HK1 ${y}`;   // T9 - T1
    if (m >= 2 && m <= 6) return `HK2 ${y}`;    // T2 - T6
    return `HK3 ${y}`;                           // T7 - T8, học kỳ hè
};

/** Gộp danh sách sinh ra với học kỳ thật trong DB, không để sót dữ liệu cũ */
export const mergeSemesters = (fromDb: (string | undefined)[]): string[] => {
    const set = new Set([...generateSemesters(), ...fromDb.filter(Boolean) as string[]]);
    return Array.from(set).sort((a, b) => {
        const [hkA, yA] = a.split(' ');
        const [hkB, yB] = b.split(' ');
        return yA !== yB ? Number(yB) - Number(yA) : hkA.localeCompare(hkB);
    });
};