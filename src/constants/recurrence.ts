// constants/recurrence.ts
//
// Sinh danh sách ngày cho việc tạo lịch lặp (một môn, nhiều buổi).
// Toàn bộ tính toán ngày nằm ở đây, không rải trong màn hình — để còn
// kiểm thử được và để backend nhận đúng một mảng ngày đã chốt.

/** Trần an toàn, khớp với MAX_BULK_DATES bên backend */
export const MAX_BULK_DATES = 60;

export type RepeatMode = 'none' | 'weekly' | 'biweekly';

export interface RecurrenceConfig {
    mode: RepeatMode;
    /** 0 = Chủ nhật ... 6 = Thứ 7. Rỗng = dùng đúng thứ của ngày bắt đầu. */
    weekdays: number[];
    startDate: Date;
    endDate: Date;
    /** Ngày nghỉ lễ hoặc ngày muốn bỏ, dạng YYYY-MM-DD */
    skipDates?: string[];
}

export const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export const WEEKDAY_FULL = [
    'Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy',
];

export const REPEAT_LABELS: Record<RepeatMode, string> = {
    none: 'Không lặp — chỉ một buổi',
    weekly: 'Hàng tuần',
    biweekly: 'Cách một tuần',
};

/** Các mốc kết thúc bấm nhanh, tính từ ngày bắt đầu */
export const QUICK_RANGES: { label: string; weeks: number }[] = [
    { label: '2 tuần', weeks: 2 },
    { label: '4 tuần', weeks: 4 },
    { label: '8 tuần', weeks: 8 },
    { label: '15 tuần', weeks: 15 },   // một học kỳ điển hình
];

// ===================== Tiện ích ngày =====================

/** Date -> 'YYYY-MM-DD' theo giờ địa phương (KHÔNG dùng toISOString, nó lệch múi giờ) */
export const toDateString = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

/** 'YYYY-MM-DD' -> Date lúc 00:00 giờ địa phương */
export const parseLocalDate = (s: string): Date => {
    if (!s) return new Date();
    const [y, m, d] = s.substring(0, 10).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
};

export const addDays = (d: Date, n: number): Date => {
    const out = new Date(d);
    out.setDate(out.getDate() + n);
    return out;
};

export const addWeeks = (d: Date, n: number): Date => addDays(d, n * 7);

/**
 * Cộng tháng, kẹp lại ngày cuối tháng.
 * 31/01 + 1 tháng = 28/02, không nhảy sang 03/03 như setMonth mặc định.
 */
export const addMonths = (d: Date, n: number): Date => {
    const out = new Date(d);
    const day = out.getDate();
    out.setDate(1);
    out.setMonth(out.getMonth() + n);
    const lastDay = new Date(out.getFullYear(), out.getMonth() + 1, 0).getDate();
    out.setDate(Math.min(day, lastDay));
    return out;
};

/** Số ngày giữa hai mốc, bỏ qua phần giờ */
const daysBetween = (a: Date, b: Date): number => {
    const x = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
    const y = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
    return Math.round((y - x) / 86400000);
};

/** Thứ Hai của tuần chứa ngày này */
const startOfWeek = (d: Date): Date => {
    const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const dow = out.getDay();                 // 0 = CN
    const diff = dow === 0 ? -6 : 1 - dow;    // lùi về Thứ Hai
    return addDays(out, diff);
};

// ===================== Sinh danh sách ngày =====================

/**
 * Trả về danh sách ngày 'YYYY-MM-DD' theo cấu hình lặp.
 * Luôn tăng dần, không trùng, và không vượt MAX_BULK_DATES.
 *
 *   generateDates({ mode: 'weekly', weekdays: [2, 5],
 *                   startDate: new Date('2026-09-10'),
 *                   endDate: new Date('2026-10-10') })
 */
export const generateDates = (cfg: RecurrenceConfig): string[] => {
    const { mode, startDate, endDate, skipDates = [] } = cfg;

    const start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const skip = new Set(skipDates);

    // Không lặp: đúng một buổi
    if (mode === 'none') {
        const only = toDateString(start);
        return skip.has(only) ? [] : [only];
    }

    const end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
    if (end < start) return [];

    // Không chọn thứ nào thì lặp đúng thứ của ngày bắt đầu
    const weekdays = cfg.weekdays.length > 0 ? cfg.weekdays : [start.getDay()];
    const wanted = new Set(weekdays);

    const baseWeek = startOfWeek(start);
    const out: string[] = [];
    const total = daysBetween(start, end);

    for (let i = 0; i <= total; i++) {
        const d = addDays(start, i);

        if (!wanted.has(d.getDay())) continue;

        // Cách tuần: chỉ lấy tuần chẵn tính từ tuần của ngày bắt đầu
        if (mode === 'biweekly') {
            const weekIndex = Math.round(daysBetween(baseWeek, startOfWeek(d)) / 7);
            if (weekIndex % 2 !== 0) continue;
        }

        const ds = toDateString(d);
        if (skip.has(ds)) continue;

        out.push(ds);
        if (out.length >= MAX_BULK_DATES) break;
    }

    return out;
};

/**
 * Mô tả ngắn cho người dùng đọc trước khi bấm tạo.
 *   'Thứ Ba, Thứ Sáu hàng tuần — 9 buổi, từ 10/09 đến 10/10'
 */
export const describeRecurrence = (cfg: RecurrenceConfig, dates: string[]): string => {
    if (cfg.mode === 'none') return 'Tạo 1 buổi duy nhất';
    if (dates.length === 0) return 'Không có buổi nào khớp — xem lại thứ và ngày kết thúc';

    const days = (cfg.weekdays.length > 0 ? cfg.weekdays : [cfg.startDate.getDay()])
        .slice()
        .sort()
        .map((d) => WEEKDAY_FULL[d])
        .join(', ');

    const first = parseLocalDate(dates[0]);
    const last = parseLocalDate(dates[dates.length - 1]);
    const short = (d: Date) =>
        `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;

    const every = cfg.mode === 'biweekly' ? 'cách một tuần' : 'hàng tuần';

    return `${days} ${every} — ${dates.length} buổi, từ ${short(first)} đến ${short(last)}`;
};