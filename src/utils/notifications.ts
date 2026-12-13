// utils/notifications.ts — Dữ liệu và trạng thái thông báo dùng chung
//
// Số chưa đọc giữ ở MỘT chỗ (store nhỏ bên dưới): màn Thông báo đánh dấu
// đã đọc thì chấm đỏ ở trang chủ tắt ngay, không phải chờ lần hỏi kế tiếp.

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { API_URL } from '../config/api';

export type NotiCategory = 'announcement' | 'schedule' | 'tuition' | 'grade' | 'attendance' | 'request' | 'system';

export interface NotificationItem {
    _id: string;
    category: NotiCategory;
    title: string;
    body: string;
    link: string;
    priority: 'normal' | 'high';
    readAt: string | null;
    createdAt: string;
    sender?: { fullName?: string; role?: string } | null;
}

export const CATEGORY_META: Record<NotiCategory, { label: string; icon: any; color: string }> = {
    announcement: { label: 'Thông báo chung', icon: 'megaphone-outline', color: '#214D8A' },
    schedule: { label: 'Lịch học', icon: 'calendar-outline', color: '#13a8a8' },
    tuition: { label: 'Học phí', icon: 'card-outline', color: '#d46b08' },
    grade: { label: 'Điểm', icon: 'document-text-outline', color: '#FF8A4C' },
    attendance: { label: 'Điểm danh', icon: 'checkmark-done-outline', color: '#c62828' },
    request: { label: 'Đề nghị', icon: 'swap-horizontal-outline', color: '#722ed1' },
    system: { label: 'Hệ thống', icon: 'settings-outline', color: '#5b6b85' },
};

/** '5 phút trước', 'Hôm qua', '03/10' */
export const timeAgo = (iso: string, now = Date.now()): string => {
    const t = new Date(iso).getTime();
    if (Number.isNaN(t)) return '';
    const m = Math.floor((now - t) / 60000);
    if (m < 1) return 'Vừa xong';
    if (m < 60) return `${m} phút trước`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} giờ trước`;
    const d = Math.floor(h / 24);
    if (d === 1) return 'Hôm qua';
    if (d < 7) return `${d} ngày trước`;
    const x = new Date(t);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(x.getDate())}/${p(x.getMonth() + 1)}${x.getFullYear() !== new Date(now).getFullYear() ? `/${x.getFullYear()}` : ''}`;
};

export async function notiApi<T = any>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${API_URL}/notifications${path}`, {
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
    if (!res.ok || body?.success === false) throw new Error(body?.message || `Máy chủ trả lỗi ${res.status}`);
    return body as T;
}

// ===================== Số chưa đọc — dùng chung =====================

let unread = 0;
const listeners = new Set<(n: number) => void>();

export const setUnread = (n: number) => {
    unread = Math.max(0, n);
    listeners.forEach((l) => l(unread));
};
export const decUnread = () => setUnread(unread - 1);

export async function refreshUnread(token: string | null) {
    if (!token) return;
    try {
        const r = await notiApi<{ count: number }>('/unread-count', token);
        setUnread(r.count || 0);
    } catch {
        // Lỗi mạng: giữ số cũ
    }
}

/**
 * Số thông báo chưa đọc, tự hỏi lại mỗi `intervalMs` và mỗi khi mở app
 * từ nền lên.
 */
export function useUnreadCount(token: string | null, intervalMs = 60000): number {
    const [n, setN] = useState(unread);
    useEffect(() => {
        listeners.add(setN);
        return () => {
            listeners.delete(setN);
        };
    }, []);
    useEffect(() => {
        if (!token) return;
        refreshUnread(token);
        const timer = setInterval(() => refreshUnread(token), intervalMs);
        const sub = AppState.addEventListener('change', (s) => {
            if (s === 'active') refreshUnread(token);
        });
        return () => {
            clearInterval(timer);
            sub.remove();
        };
    }, [token, intervalMs]);
    return n;
}
