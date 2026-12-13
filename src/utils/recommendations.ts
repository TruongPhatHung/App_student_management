// utils/recommendations.ts — Kiểu dữ liệu và cách hiển thị dùng chung cho
// màn Gợi ý và thẻ gợi ý trên trang chủ

import { API_URL } from '../config/api';

export type Priority = 'high' | 'medium' | 'low' | 'good';

export interface Suggestion {
    id: string;
    type: 'attendance' | 'tuition' | 'academic' | 'curriculum' | 'training' | 'prediction' | 'goal' | 'praise';
    priority: Priority;
    icon: string;
    title: string;
    detail: string;
    courses?: string[];
    action: { label: string; href: string } | null;
}

export interface GoalTarget {
    key: string;
    label: string;
    min: number;
    required4: number | null;
    status: 'possible' | 'secured' | 'impossible' | 'reached';
    minLetter?: string | null;
    minScore10?: number | null;
}

export interface Goals {
    programCredits: number;
    passedCredits: number;
    remainingCredits: number;
    currentGpa4: number | null;
    targets: GoalTarget[];
}

export interface Prediction {
    courseCode: string;
    courseName: string;
    credits: number;
    semester: string;
    inProgress: boolean;
    method: 'knn' | 'average';
    predicted: number;
    letter: string;
    confidence: 'high' | 'medium' | 'low';
    neighbors: number;
    neighborPassRate: number | null;
    courseAvg: number | null;
    takers: number;
    passRate: number | null;
}

export interface RecommendationData {
    currentSemester: string;
    profile: {
        gpa4: number | null;
        gpa10: number | null;
        gradedCredits: number;
        earnedCredits: number;
        semesters: { semester: string; gpa4: number | null }[];
    };
    suggestions: Suggestion[];
    goals: Goals | null;
    predictions: Prediction[];
    peerCount: number;
}

export const PRIORITY: Record<Priority, { label: string; color: string; bg: string; soft: string }> = {
    high: { label: 'Cần làm ngay', color: '#c62828', bg: '#fdecea', soft: '#fff5f4' },
    medium: { label: 'Nên lưu ý', color: '#d46b08', bg: '#fff3e0', soft: '#fffaf2' },
    low: { label: 'Gợi ý', color: '#214D8A', bg: '#e8f0fb', soft: '#f7faff' },
    good: { label: 'Tốt', color: '#2e7d32', bg: '#e8f5e9', soft: '#f6fbf6' },
};

export const CONFIDENCE: Record<Prediction['confidence'], { label: string; color: string }> = {
    high: { label: 'Tin cậy cao', color: '#2e7d32' },
    medium: { label: 'Tin cậy vừa', color: '#d46b08' },
    low: { label: 'Tham khảo', color: '#8a94a6' },
};

/** Màu điểm thang 10 */
export const scoreColor = (s: number | null): string => {
    if (s === null) return '#8a94a6';
    if (s >= 8) return '#2e7d32';
    if (s >= 6.5) return '#214D8A';
    if (s >= 5) return '#d46b08';
    return '#c62828';
};

/** 3.4 -> '3,40' */
export const vn = (v: number | null | undefined, d = 2): string =>
    v === null || v === undefined ? '—' : Number(v).toFixed(d).replace('.', ',');

export async function fetchRecommendations(token: string): Promise<RecommendationData> {
    const res = await fetch(`${API_URL}/recommendations/me`, {
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    });
    let body: any = null;
    try {
        body = await res.json();
    } catch {
        body = null;
    }
    if (!res.ok || !body?.success) throw new Error(body?.message || `Máy chủ trả lỗi ${res.status}`);
    return body.data as RecommendationData;
}