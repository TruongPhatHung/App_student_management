// app/tabs/GradeScreen.tsx — Kết quả học tập của sinh viên
//
// Hai tab: Tổng quan (tích lũy toàn khóa) và Tổng kết (từng học kỳ).

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { exportTranscriptPdf } from '../../utils/exportTranscript';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import {
    academicRank,
    conductRank,
    formatVN,
    overallRank,
} from '../../constants/grading';
import { useAuth } from '../../contexts/AuthContext';
import { styles } from '../../a_styles/style_student_grades';
import { confirmAction, notify } from '../../utils/confirm';

// ===================== Kiểu dữ liệu =====================

interface Course {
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

interface Semester {
    semester: string;
    courses: Course[];
    gradedCount: number;
    totalCredits: number;
    earnedCredits: number;
    debtCredits: number;
    gpa10: number | null;
    gpa4: number | null;
    trainingPoint: number | null;
    conductNote: string;
}

interface Transcript {
    profile: {
        fullName: string;
        studentCode: string;
        class?: string;
        cohort?: string | null;
        enrollmentYear?: number | null;
        requiredCredits?: number | null;
    };
    cumulative: {
        gpa10: number | null;
        gpa4: number | null;
        totalCredits: number;
        earnedCredits: number;
        debtCredits: number;
        semesterCount: number;
    };
    semesters: Semester[];
}

/** Tổng tín chỉ phải tích lũy, khi backend chưa có trong hồ sơ */
const DEFAULT_REQUIRED_CREDITS = 150;

/** Màu cho điểm chữ — nhìn màu là biết mức, khỏi đọc số */
const LETTER_COLOR: Record<string, string> = {
    'A+': '#237804',
    A: '#389e0d',
    'B+': '#52c41a',
    B: '#1890ff',
    'C+': '#13c2c2',
    C: '#fa8c16',
    'D+': '#d46b08',
    D: '#d4380d',
    F: '#a8071a',
};

/** 'HK1 2026' -> 'HK1 (2026-2027)' cho dễ đọc */
const prettySemester = (s: string): string => {
    const m = /^HK(\d+)\s+(\d{4})/.exec(s.trim());
    if (!m) return s;
    const y = Number(m[2]);
    return `HK${m[1]} · ${y}-${y + 1}`;
};

async function requestJSON(url: string, options: RequestInit = {}) {
    const res = await fetch(url, options);
    const raw = await res.text();
    let body: any = null;
    try {
        body = raw ? JSON.parse(raw) : null;
    } catch {
        body = null;
    }
    if (!res.ok) {
        const err: any = new Error(
            body?.message ||
            (res.status === 401 ? 'Phiên đăng nhập đã hết hạn' : `Máy chủ trả lỗi ${res.status}`)
        );
        err.status = res.status;
        throw err;
    }
    return body;
}

// ===================== Màn hình =====================

export default function GradeScreen() {
    const { token, user } = useAuth();

    const [tab, setTab] = useState<'overview' | 'semester'>('overview');
    const [data, setData] = useState<Transcript | null>(null);
    const [activeSemester, setActiveSemester] = useState<string | null>(null);
    const [expanded, setExpanded] = useState<Set<string>>(new Set());

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');

    const authHeaders = useMemo(
        () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
        [token]
    );

    const load = useCallback(async () => {
        try {
            const body = await requestJSON(`${API_URL}/grades/my-transcript`, {
                headers: authHeaders,
            });
            const t: Transcript = body?.data;
            setData(t);
            setActiveSemester((prev) => prev || t?.semesters?.[0]?.semester || null);
            setLoadError('');
        } catch (err: any) {
            setLoadError(err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [authHeaders]);

    useEffect(() => {
        if (!token) return;
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    const semester = useMemo(
        () => data?.semesters.find((s) => s.semester === activeSemester) || null,
        [data, activeSemester]
    );

    /** Học kỳ liền trước, để so sánh điểm lên hay xuống */
    const previous = useMemo(() => {
        if (!data || !activeSemester) return null;
        const i = data.semesters.findIndex((s) => s.semester === activeSemester);
        // Mảng xếp mới nhất trước, nên kỳ trước nằm ở vị trí i + 1
        return i >= 0 ? data.semesters[i + 1] || null : null;
    }, [data, activeSemester]);

    const toggleCourse = (code: string) => {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(code)) next.delete(code);
            else next.add(code);
            return next;
        });
    };

    // ---------- Trạng thái tải ----------

    if (loading) {
        return (
            <SafeAreaView style={styles.safeContainer} edges={['top']}>
                <AppHeader title="Kết quả học tập" backFallback="/tabs/HomeScreen" />
                <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color="#214D8A" />
                </View>
            </SafeAreaView>
        );
    }

    const refreshControl = (
        <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
                setRefreshing(true);
                load();
            }}
        />
    );

    // ===================== Tab Tổng quan =====================

    const renderOverview = () => {
        const cum = data?.cumulative;
        const required = data?.profile.requiredCredits || DEFAULT_REQUIRED_CREDITS;
        const earned = cum?.earnedCredits || 0;
        const progress = Math.min(1, required > 0 ? earned / required : 0);
        const rank = academicRank(cum?.gpa4 ?? null);

        // Biểu đồ cột GPA qua các kỳ, cũ nhất bên trái
        const chart = (data?.semesters || [])
            .filter((s) => s.gpa4 !== null)
            .slice()
            .reverse();
        const maxGpa = 4;

        return (
            <ScrollView
                style={styles.container}
                contentContainerStyle={styles.scrollContent}
                refreshControl={refreshControl}
            >
                {/* Điểm tích lũy */}
                <View style={styles.heroCard}>
                    <Text style={styles.heroLabel}>ĐIỂM TRUNG BÌNH TÍCH LŨY</Text>

                    <View style={styles.heroRow}>
                        <Text style={styles.heroValue}>{formatVN(cum?.gpa4 ?? null)}</Text>
                        <View style={styles.heroSide}>
                            <Text style={styles.heroScale}>hệ 4</Text>
                            <View style={[styles.rankChip, { backgroundColor: `${rank.color}1A` }]}>
                                <Text style={[styles.rankChipText, { color: rank.color }]}>
                                    {rank.label}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <Text style={styles.heroSecondary}>
                        Hệ 10: <Text style={styles.bold}>{formatVN(cum?.gpa10 ?? null)}</Text>
                    </Text>

                    {/* Tiến độ tín chỉ — bảng điểm trường chỉ cho con số, đây cho thấy còn bao xa */}
                    <View style={styles.progressBlock}>
                        <View style={styles.progressLabelRow}>
                            <Text style={styles.progressLabel}>Tiến độ tích lũy</Text>
                            <Text style={styles.progressValue}>
                                {earned}/{required} TC
                            </Text>
                        </View>
                        <View style={styles.progressTrack}>
                            <View
                                style={[styles.progressFill, { width: `${progress * 100}%` }]}
                            />
                        </View>
                        <Text style={styles.progressPercent}>
                            Hoàn thành {Math.round(progress * 100)}% · còn{' '}
                            {Math.max(0, required - earned)} tín chỉ
                        </Text>
                    </View>
                </View>

                {/* Ba ô nhỏ */}
                <View style={styles.miniRow}>
                    <View style={styles.miniBox}>
                        <Text style={styles.miniValue}>{cum?.semesterCount ?? 0}</Text>
                        <Text style={styles.miniLabel}>Học kỳ</Text>
                    </View>
                    <View style={styles.miniBox}>
                        <Text style={styles.miniValue}>{cum?.totalCredits ?? 0}</Text>
                        <Text style={styles.miniLabel}>TC đã học</Text>
                    </View>
                    <View style={styles.miniBox}>
                        <Text
                            style={[
                                styles.miniValue,
                                (cum?.debtCredits ?? 0) > 0 && { color: '#a8071a' },
                            ]}
                        >
                            {cum?.debtCredits ?? 0}
                        </Text>
                        <Text style={styles.miniLabel}>TC nợ</Text>
                    </View>
                </View>

                {/* Biểu đồ GPA qua các kỳ */}
                {chart.length >= 2 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Điểm trung bình qua các kỳ</Text>

                        <View style={styles.chartRow}>
                            {chart.map((s) => {
                                const h = Math.max(6, ((s.gpa4 || 0) / maxGpa) * 92);
                                const c = academicRank(s.gpa4).color;
                                return (
                                    <TouchableOpacity
                                        key={s.semester}
                                        style={styles.chartCol}
                                        onPress={() => {
                                            setActiveSemester(s.semester);
                                            setTab('semester');
                                        }}
                                    >
                                        <Text style={styles.chartValue}>{formatVN(s.gpa4)}</Text>
                                        <View
                                            style={[
                                                styles.chartBar,
                                                { height: h, backgroundColor: c },
                                            ]}
                                        />
                                        <Text style={styles.chartLabel} numberOfLines={1}>
                                            {s.semester.replace(/\s+/, '\n')}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <Text style={styles.chartHint}>Chạm vào cột để xem chi tiết kỳ đó</Text>
                    </View>
                )}

                {/* Thông tin sinh viên */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Thông tin</Text>

                    {[
                        ['Họ tên', data?.profile.fullName],
                        ['Mã số sinh viên', data?.profile.studentCode],
                        ['Lớp', data?.profile.class],
                        ['Niên khóa', data?.profile.cohort],
                    ]
                        .filter(([, v]) => !!v)
                        .map(([k, v]) => (
                            <View key={String(k)} style={styles.infoRow}>
                                <Text style={styles.infoLabel}>{k}</Text>
                                <Text style={styles.infoValue}>{v}</Text>
                            </View>
                        ))}
                </View>

                <Text style={styles.footNote}>
                    Điểm do giảng viên nhập và được cập nhật liên tục. Nếu thấy sai sót, liên hệ
                    giảng viên phụ trách môn hoặc phòng đào tạo.
                </Text>
            </ScrollView>
        );
    };

    // ===================== Tab Tổng kết =====================

    const renderCourse = (c: Course) => {
        const open = expanded.has(c.courseCode);
        const color = c.letter ? LETTER_COLOR[c.letter] || '#8a94a6' : '#c8ccd4';
        const hasScore = c.score10 !== null;

        return (
            <TouchableOpacity
                key={c.courseCode}
                style={styles.courseCard}
                activeOpacity={0.75}
                onPress={() => hasScore && toggleCourse(c.courseCode)}
            >
                <View style={styles.courseMain}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.courseName} numberOfLines={2}>
                            {c.courseName}
                        </Text>
                        <Text style={styles.courseMeta}>
                            {c.courseCode} · {c.credits} tín chỉ
                        </Text>
                    </View>

                    <View style={styles.courseScoreBox}>
                        <Text style={[styles.courseScore, !hasScore && styles.courseScoreEmpty]}>
                            {hasScore ? formatVN(c.score10, 1) : '—'}
                        </Text>
                        <View style={[styles.letterChip, { backgroundColor: color }]}>
                            <Text style={styles.letterChipText}>{c.letter || '?'}</Text>
                        </View>
                    </View>
                </View>

                {!hasScore && <Text style={styles.pendingNote}>Chưa có điểm</Text>}

                {!c.passed && hasScore && (
                    <Text style={styles.failNote}>Không đạt — cần học lại</Text>
                )}

                {/* Điểm thành phần: bảng điểm của trường không cho xem */}
                {open && (
                    <View style={styles.breakdown}>
                        <View style={styles.breakdownItem}>
                            <Text style={styles.breakdownLabel}>Giữa kỳ (30%)</Text>
                            <Text style={styles.breakdownValue}>
                                {formatVN(c.midtermScore, 1)}
                            </Text>
                        </View>
                        <View style={styles.breakdownItem}>
                            <Text style={styles.breakdownLabel}>Cuối kỳ (70%)</Text>
                            <Text style={styles.breakdownValue}>{formatVN(c.finalScore, 1)}</Text>
                        </View>
                        <View style={styles.breakdownItem}>
                            <Text style={styles.breakdownLabel}>Hệ 4</Text>
                            <Text style={styles.breakdownValue}>{formatVN(c.point4, 2)}</Text>
                        </View>
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    const renderSemesterTab = () => {
        if (!data || data.semesters.length === 0) {
            return (
                <ScrollView
                    style={styles.container}
                    contentContainerStyle={{ flexGrow: 1 }}
                    refreshControl={refreshControl}
                >
                    <View style={styles.centerBox}>
                        <Ionicons name="school-outline" size={52} color="#ccc" />
                        <Text style={styles.emptyText}>Chưa có điểm học kỳ nào</Text>
                    </View>
                </ScrollView>
            );
        }

        const ac = academicRank(semester?.gpa4 ?? null);
        const cd = conductRank(semester?.trainingPoint ?? null);
        const ov = overallRank(semester?.gpa4 ?? null, semester?.trainingPoint ?? null);

        // So với kỳ trước
        const delta =
            semester?.gpa4 != null && previous?.gpa4 != null
                ? Math.round((semester.gpa4 - previous.gpa4) * 100) / 100
                : null;

        return (
            <>
                {/* Chọn học kỳ */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.semesterBar}
                    contentContainerStyle={styles.semesterBarContent}
                >
                    {data.semesters.map((s) => {
                        const on = s.semester === activeSemester;
                        return (
                            <TouchableOpacity
                                key={s.semester}
                                style={[styles.semesterChip, on && styles.semesterChipActive]}
                                onPress={() => setActiveSemester(s.semester)}
                            >
                                <Text
                                    style={[
                                        styles.semesterChipText,
                                        on && styles.semesterChipTextActive,
                                    ]}
                                >
                                    {prettySemester(s.semester)}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                <ScrollView
                    style={styles.container}
                    contentContainerStyle={styles.scrollContent}
                    refreshControl={refreshControl}
                >
                    {/* Tổng kết kỳ */}
                    <View style={styles.summaryCard}>
                        <View style={styles.summaryTop}>
                            <View>
                                <Text style={styles.summaryGpa}>
                                    {formatVN(semester?.gpa4 ?? null)}
                                </Text>
                                <Text style={styles.summaryGpaLabel}>
                                    Hệ 4 · hệ 10: {formatVN(semester?.gpa10 ?? null)}
                                </Text>
                            </View>

                            {delta !== null && delta !== 0 && (
                                <View
                                    style={[
                                        styles.deltaChip,
                                        {
                                            backgroundColor:
                                                delta > 0 ? '#f6ffed' : '#fff1f0',
                                        },
                                    ]}
                                >
                                    <Ionicons
                                        name={delta > 0 ? 'trending-up' : 'trending-down'}
                                        size={14}
                                        color={delta > 0 ? '#237804' : '#a8071a'}
                                    />
                                    <Text
                                        style={[
                                            styles.deltaText,
                                            { color: delta > 0 ? '#237804' : '#a8071a' },
                                        ]}
                                    >
                                        {delta > 0 ? '+' : ''}
                                        {formatVN(delta)}
                                    </Text>
                                </View>
                            )}
                        </View>

                        <View style={styles.summaryGrid}>
                            <View style={styles.summaryCell}>
                                <Text style={styles.summaryCellLabel}>Xếp loại học lực</Text>
                                <Text style={[styles.summaryCellValue, { color: ac.color }]}>
                                    {ac.label}
                                </Text>
                            </View>
                            <View style={styles.summaryCell}>
                                <Text style={styles.summaryCellLabel}>Rèn luyện</Text>
                                <Text style={[styles.summaryCellValue, { color: cd.color }]}>
                                    {semester?.trainingPoint != null
                                        ? `${semester.trainingPoint} · ${cd.label}`
                                        : 'Chưa chấm'}
                                </Text>
                            </View>
                            <View style={styles.summaryCell}>
                                <Text style={styles.summaryCellLabel}>Tín chỉ đạt</Text>
                                <Text style={styles.summaryCellValue}>
                                    {semester?.earnedCredits}/{semester?.totalCredits}
                                </Text>
                            </View>
                            <View style={styles.summaryCell}>
                                <Text style={styles.summaryCellLabel}>Tín chỉ nợ</Text>
                                <Text
                                    style={[
                                        styles.summaryCellValue,
                                        (semester?.debtCredits ?? 0) > 0 && { color: '#a8071a' },
                                    ]}
                                >
                                    {semester?.debtCredits ?? 0}
                                </Text>
                            </View>
                        </View>

                        {/* Danh hiệu cuối kỳ */}
                        <View
                            style={[
                                styles.overallBox,
                                { backgroundColor: `${ov.color}14`, borderColor: ov.color },
                            ]}
                        >
                            <Ionicons
                                name={ov.level >= 4 ? 'trophy' : 'ribbon-outline'}
                                size={18}
                                color={ov.color}
                            />
                            <Text style={styles.overallLabel}>Xếp loại cuối kỳ</Text>
                            <Text style={[styles.overallValue, { color: ov.color }]}>
                                {ov.label}
                            </Text>
                        </View>

                        {ov.reason ? (
                            <Text style={styles.overallReason}>{ov.reason}</Text>
                        ) : null}
                    </View>

                    {/* Danh sách môn */}
                    <Text style={styles.listTitle}>
                        Môn học ({semester?.courses.length || 0})
                    </Text>

                    {(semester?.courses || []).map(renderCourse)}

                    {(semester?.courses.length || 0) === 0 && (
                        <View style={styles.centerBox}>
                            <Text style={styles.emptyText}>
                                Học kỳ này chưa có môn nào được nhập điểm
                            </Text>
                        </View>
                    )}

                    <Text style={styles.footNote}>
                        Chạm vào môn học để xem điểm giữa kỳ và cuối kỳ.
                    </Text>
                </ScrollView>
            </>
        );
    };

    // ===================== Khung màn =====================

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader
                title="Kết quả học tập"
                subtitle={data?.profile.studentCode}
                backFallback="/tabs/HomeScreen"
                actions={[
                    {
                        icon: 'document-text-outline', onPress: () => data &&
                            exportTranscriptPdf(data, {
                                schoolName: 'Trường Đại học Kỹ thuật - Công nghệ Cần Thơ',
                                dateOfBirth: user?.dateOfBirth,
                            }).catch((e) => notify('Không xuất được', e.message))
                    },
                    { icon: 'refresh-outline', onPress: () => { setRefreshing(true); load(); } },
                ]}
            />

            <View style={styles.tabBar}>
                <TouchableOpacity
                    style={[styles.tab, tab === 'overview' && styles.tabActive]}
                    onPress={() => setTab('overview')}
                >
                    <Text style={[styles.tabText, tab === 'overview' && styles.tabTextActive]}>
                        Tổng quan
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, tab === 'semester' && styles.tabActive]}
                    onPress={() => setTab('semester')}
                >
                    <Text style={[styles.tabText, tab === 'semester' && styles.tabTextActive]}>
                        Tổng kết
                    </Text>
                </TouchableOpacity>
            </View>

            {loadError ? (
                <TouchableOpacity style={styles.errorBanner} onPress={load}>
                    <Ionicons name="warning-outline" size={16} color="#ad6800" />
                    <Text style={styles.errorBannerText}>{loadError}</Text>
                </TouchableOpacity>
            ) : null}

            {tab === 'overview' ? renderOverview() : renderSemesterTab()}
        </SafeAreaView>
    );
}