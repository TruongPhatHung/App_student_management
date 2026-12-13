// utils/money.ts — Hiển thị tiền và dữ liệu học phí dùng chung

/**
 * 3220000 -> '3.220.000đ'
 *
 * Tự chèn dấu chấm thay vì toLocaleString('vi-VN'): Hermes trên Android
 * không có đủ dữ liệu ngôn ngữ, toLocaleString ra '3,220,000' kiểu Mỹ.
 */
export const vnd = (n: number | null | undefined, suffix = 'đ'): string => {
    const v = Math.round(Number(n) || 0);
    const s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${v < 0 ? '−' : ''}${s}${suffix}`;
};

/** Chuỗi người dùng gõ ('1.500.000', '1500000đ') -> số nguyên */
export const parseVnd = (s: string): number => Number(String(s || '').replace(/\D/g, '')) || 0;

/** '2026-09-15' -> '15/09/2026' */
export const dmy = (day?: string | null): string =>
    day ? String(day).slice(0, 10).split('-').reverse().join('/') : '';

export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'cancelled';
export type PaymentMethod = 'vnpay' | 'transfer' | 'cash';
export type PaymentStatus = 'pending' | 'success' | 'failed' | 'cancelled' | 'rejected' | 'expired';

export interface InvoiceItem {
    courseCode: string;
    courseName: string;
    credits: number;
    unitPrice: number;
    amount: number;
}

export interface Adjustment {
    _id: string;
    label: string;
    amount: number;
}

export interface PaymentRow {
    _id: string;
    amount: number;
    method: PaymentMethod;
    status: PaymentStatus;
    ref: string;
    note?: string;
    bankCode?: string;
    createdAt: string;
    confirmedAt?: string;
    createdBy?: { fullName?: string } | string | null;
    confirmedBy?: { fullName?: string } | string | null;
}

export interface Invoice {
    _id: string;
    code: string;
    semester: string;
    studentCode: string;
    studentName: string;
    targetClass: string;
    items: InvoiceItem[];
    totalCredits: number;
    subtotal: number;
    adjustments: Adjustment[];
    total: number;
    paidAmount: number;
    remaining: number;
    status: InvoiceStatus;
    overdue: boolean;
    dueDate: string;
    note?: string;
    payments?: PaymentRow[];
}

export const INVOICE_STATUS: Record<InvoiceStatus, { label: string; color: string; bg: string }> = {
    unpaid: { label: 'Chưa đóng', color: '#a8071a', bg: '#fff1f0' },
    partial: { label: 'Đóng một phần', color: '#d46b08', bg: '#fff7e6' },
    paid: { label: 'Đã đóng đủ', color: '#237804', bg: '#f6ffed' },
    cancelled: { label: 'Đã huỷ', color: '#8a94a6', bg: '#f2f4f8' },
};

export const PAYMENT_METHOD: Record<PaymentMethod, { label: string; icon: any }> = {
    vnpay: { label: 'VNPay', icon: 'card-outline' },
    transfer: { label: 'Chuyển khoản', icon: 'swap-horizontal-outline' },
    cash: { label: 'Tiền mặt', icon: 'cash-outline' },
};

export const PAYMENT_STATUS: Record<PaymentStatus, { label: string; color: string }> = {
    pending: { label: 'Chờ xác nhận', color: '#d46b08' },
    success: { label: 'Thành công', color: '#237804' },
    failed: { label: 'Thất bại', color: '#a8071a' },
    cancelled: { label: 'Đã huỷ', color: '#8a94a6' },
    rejected: { label: 'Bị từ chối', color: '#a8071a' },
    expired: { label: 'Hết hạn', color: '#8a94a6' },
};

/** '2026-10-01T15:30:00Z' -> '22:30 01/10/2026' theo giờ máy */
export const dateTime = (iso?: string): string => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
};

export async function api<T = any>(url: string, token: string | null, init: RequestInit = {}): Promise<T> {
    const res = await fetch(url, {
        ...init,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(init.headers || {}),
        },
    });
    let body: any = null;
    try {
        body = await res.json();
    } catch {
        body = null;
    }
    if (!res.ok || body?.success === false) {
        throw new Error(body?.message || `Máy chủ trả lỗi ${res.status}`);
    }
    return body as T;
}