// utils/requestUi.ts — hiển thị chung cho màn xin nghỉ / đổi lịch

import { formatPeriodRange } from '../constants/periods';

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';
export type RequestType = 'leave' | 'reschedule';

export interface Slot {
    specificDate: string;
    startPeriod: number;
    endPeriod: number;
    room: string;
}

export interface TeachingRequest {
    _id: string;
    type: RequestType;
    reason: string;
    status: RequestStatus;
    original: Slot & {
        courseCode: string;
        courseName: string;
        targetClass: string;
        targetGroup?: string;
        semester: string;
    };
    proposed?: Slot;
    final?: Slot;
    reviewNote?: string;
    reviewedAt?: string;
    reviewedBy?: { fullName?: string } | null;
    lecturerId?: { fullName?: string; lecturerId?: string } | string;
    createdAt: string;
}

export const STATUS_UI: Record<RequestStatus, { label: string; color: string; bg: string; icon: any }> = {
    pending: { label: 'Chờ duyệt', color: '#d46b08', bg: '#fff7e6', icon: 'time-outline' },
    approved: { label: 'Đã duyệt', color: '#237804', bg: '#f6ffed', icon: 'checkmark-circle' },
    rejected: { label: 'Từ chối', color: '#a8071a', bg: '#fff1f0', icon: 'close-circle' },
    cancelled: { label: 'Đã huỷ', color: '#8a94a6', bg: '#f2f4f8', icon: 'remove-circle-outline' },
};

export const TYPE_UI: Record<RequestType, { label: string; color: string; icon: any }> = {
    leave: { label: 'Xin nghỉ', color: '#a8071a', icon: 'bed-outline' },
    reschedule: { label: 'Đổi lịch', color: '#214D8A', icon: 'swap-horizontal' },
};

const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** '2026-10-06' -> 'T3, 06/10' */
export const shortDay = (day?: string): string => {
    if (!day) return '';
    const d = new Date(`${day.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return day;
    return `${DOW[d.getUTCDay()]}, ${String(d.getUTCDate()).padStart(2, '0')}/${String(
        d.getUTCMonth() + 1
    ).padStart(2, '0')}`;
};

/** 'T3, 06/10 · Tiết 1-3 (07:00 - 09:30) · P101' */
export const slotText = (s?: Partial<Slot>): string => {
    if (!s) return '';
    return [shortDay(s.specificDate), formatPeriodRange(s.startPeriod, s.endPeriod), s.room]
        .filter(Boolean)
        .join(' · ');
};

/** 'YYYY-MM-DD' hôm nay theo giờ máy */
export const localToday = (): string => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
    ).padStart(2, '0')}`;
};

/** Danh sách n ngày kể từ hôm nay, dạng 'YYYY-MM-DD' */
export const nextDays = (n: number): string[] => {
    const base = new Date(`${localToday()}T00:00:00Z`).getTime();
    return Array.from({ length: n }, (_, i) =>
        new Date(base + i * 86400000).toISOString().slice(0, 10)
    );
};

/** '5 phút trước', '2 giờ trước', '3 ngày trước' */
export const timeAgo = (iso?: string): string => {
    if (!iso) return '';
    const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'vừa xong';
    if (mins < 60) return `${mins} phút trước`;
    const h = Math.round(mins / 60);
    if (h < 24) return `${h} giờ trước`;
    const d = Math.round(h / 24);
    if (d < 30) return `${d} ngày trước`;
    return new Date(iso).toLocaleDateString('vi-VN');
};

export async function requestJSON<T = any>(url: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(url, options);
    let body: any = null;
    try {
        body = await res.json();
    } catch {
        body = null;
    }
    if (!res.ok || body?.success === false) {
        const err: any = new Error(body?.message || `Máy chủ trả lỗi ${res.status}`);
        err.status = res.status;
        err.conflicts = body?.conflicts || [];
        throw err;
    }
    return body as T;
}