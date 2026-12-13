// constants/periods.ts
//
// Bảng tiết học dùng chung cho toàn app.
// ⚠️ Backend cần ĐÚNG bảng này để check trùng lịch — copy sang server, đừng để lệch.
// Giờ giấc bên dưới là mẫu phổ biến (15 tiết, mỗi tiết 45 phút).
// Đối chiếu với thời khoá biểu thật của trường rồi chỉnh lại.

export interface PeriodInfo {
    period: number;
    start: string;
    end: string;
    session: 'morning' | 'afternoon' | 'evening';
}

export const PERIODS: PeriodInfo[] = [
    { period: 1, start: '07:00', end: '07:50', session: 'morning' },
    { period: 2, start: '07:50', end: '08:40', session: 'morning' },
    { period: 3, start: '08:40', end: '09:30', session: 'morning' },
    { period: 4, start: '09:45', end: '10:35', session: 'morning' },
    { period: 5, start: '10:35', end: '11:25', session: 'morning' },

    { period: 6, start: '13:20', end: '14:10', session: 'afternoon' },
    { period: 7, start: '14:10', end: '15:00', session: 'afternoon' },
    { period: 8, start: '15:00', end: '15:50', session: 'afternoon' },
    { period: 9, start: '16:05', end: '16:55', session: 'afternoon' },
    { period: 10, start: '16:55', end: '17:45', session: 'afternoon' },

    { period: 11, start: '18:20', end: '19:05', session: 'evening' },
    { period: 12, start: '19:05', end: '19:55', session: 'evening' },
    { period: 13, start: '19:55', end: '20:45', session: 'evening' },
  
];

export const MIN_PERIOD = 1;
export const MAX_PERIOD = 13;

export const SESSION_LABEL: Record<string, string> = {
    morning: 'Sáng',
    afternoon: 'Chiều',
    evening: 'Tối',
};

/** Khoảng tiết của từng buổi — dùng cho script migration và cho bộ lọc */
export const SESSION_RANGE: Record<string, { from: number; to: number }> = {
    morning: { from: 1, to: 5 },
    afternoon: { from: 6, to: 10 },
    evening: { from: 11, to: 13 },
};

export const getPeriod = (p: number | string | null | undefined): PeriodInfo | undefined => {
    const n = Number(p);
    if (!Number.isInteger(n)) return undefined;
    return PERIODS.find(x => x.period === n);
};

/** '07:00 - 09:30' cho khoảng tiết 1-3 */
export const periodRangeTime = (from: number, to: number): string => {
    const a = getPeriod(from);
    const b = getPeriod(to);
    if (!a || !b) return '';
    return `${a.start} - ${b.end}`;
};

/** 'Tiết 1-3 (07:00 - 09:30)' */
export const formatPeriodRange = (from?: number, to?: number): string => {
    if (from == null || to == null) return 'Chưa xác định tiết';
    const a = getPeriod(from);
    const b = getPeriod(to);
    if (!a || !b) return 'Chưa xác định tiết';
    const label = from === to ? `Tiết ${from}` : `Tiết ${from}-${to}`;
    return `${label} (${a.start} - ${b.end})`;
};

/** Buổi của một khoảng tiết. null nếu khoảng đó vắt qua hai buổi. */
export const sessionOfRange = (from: number, to: number): string | null => {
    const a = getPeriod(from);
    const b = getPeriod(to);
    if (!a || !b) return null;
    return a.session === b.session ? a.session : null;
};

/**
 * Hai khoảng tiết có giao nhau không.
 * Công thức này bao trọn mọi kiểu giao: lồng nhau, trùng một đầu, trùng hoàn toàn.
 */
export const periodsOverlap = (
    aFrom: number, aTo: number,
    bFrom: number, bTo: number
): boolean => aFrom <= bTo && bFrom <= aTo;

/**
 * Suy ra khoảng tiết cho bản ghi cũ chỉ có `session`.
 * Dùng khi dữ liệu chưa chạy migration.
 */
export const periodsFromSession = (session?: string): { from: number; to: number } | null => {
    if (!session) return null;
    return SESSION_RANGE[session] || null;
};