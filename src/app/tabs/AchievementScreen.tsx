// app/tabs/AchievementScreen.tsx — Thành tích học tập
//
// Điểm của mình đặt cạnh mặt bằng lớp. Máy chủ chỉ gửi về điểm của chính
// sinh viên cùng các con số tổng hợp của lớp — không có tên hay điểm của
// bạn cùng lớp, nên không lộ điểm người khác.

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
import { styles } from '../../a_styles/style_achievement';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { academicRank, formatVN } from '../../constants/grading';
import { useAuth } from '../../contexts/AuthContext';

// ===================== Kiểu dữ liệu =====================

interface SemesterRow {
    semester: string;
    myGpa4: number | null;
    myGpa10: number | null;
    myCredits: number;
    myEarnedCredits: number;
    classGpa4: number | null;
    classGpa10: number | null;
    classBest4: number | null;
    classSize: number;
    rank: number | null;
}

interface CourseRow {
    courseCode: string;
    courseName: string;
    credits: number;
    myScore10: number | null;
    point4: number | null;
    letter: string | null;
    classAvg10: number | null;
    classBest10: number | null;
    classSize: number;
    rank: number | null;
}

interface Cumulative {
    gpa4: number | null;
    gpa10: number | null;
    totalCredits: number;
    earnedCredits: number;
    classGpa4: number | null;
    classBest4: number | null;
    classSize: number;
    rank: number | null;
}

interface Payload {
    student: { fullName: string; studentCode: string; class: string };
    selectedSemester: string | null;
    semesters: SemesterRow[];
    courses: CourseRow[];
    cumulative: Cumulative;
}

// ===================== Hằng số hiển thị =====================

const MY_COLOR = '#214D8A';   // của tôi — xanh đậm
const CLASS_COLOR = '#b0b8c6'; // trung bình lớp — xám
const GPA4_MAX = 4.0;
const SCORE10_MAX = 10;
const CHART_HEIGHT = 130;

/** Chênh lệch so với lớp, kèm màu và dấu */
const deltaOf = (mine: number | null, theirs: number | null) => {
    if (mine === null || theirs === null) return null;
    const d = Math.round((mine - theirs) * 100) / 100;
    return {
        value: d,
        text: `${d > 0 ? '+' : d < 0 ? '−' : ''}${formatVN(Math.abs(d), 2)}`,
        color: d > 0.001 ? '#237804' : d < -0.001 ? '#a8071a' : '#8a94a6',
        label: d > 0.001 ? 'trên lớp' : d < -0.001 ? 'dưới lớp' : 'bằng lớp',
    };
};

/** 'Top 12%' — vị trí trong lớp, dễ hiểu hơn con số hạng trần */
const topPercent = (rank: number | null, size: number): string => {
    if (!rank || size < 2) return '';
    return `Top ${Math.max(1, Math.round((rank / size) * 100))}%`;
};

// ===================== Màn hình =====================

export default function AchievementScreen() {
    const { token } = useAuth();

    const [data, setData] = useState<Payload | null>(null);
    const [semester, setSemester] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const load = useCallback(
        async (sem?: string | null) => {
            if (!token) return;
            try {
                setError('');
                const url = sem
                    ? `${API_URL}/achievements/me?semester=${encodeURIComponent(sem)}`
                    : `${API_URL}/achievements/me`;

                const res = await fetch(url, {
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                    },
                });
                const json = await res.json();

                if (json.success) {
                    setData(json.data);
                    setSemester(json.data.selectedSemester);
                } else {
                    setError(json.message || 'Không tải được thành tích');
                }
            } catch (e) {
                setError('Không kết nối được máy chủ');
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [token]
    );

    useEffect(() => {
        load();
    }, [load]);

    // ---------- Dữ liệu dẫn xuất ----------

    const semesters = data?.semesters || [];
    const courses = data?.courses || [];
    const cumulative = data?.cumulative;

    const current = useMemo(
        () => semesters.find((s) => s.semester === semester) || null,
        [semesters, semester]
    );

    /** Trục dọc của biểu đồ: lấy mốc cao nhất giữa mình và lớp, tối thiểu 2.0 */
    const chartMax = useMemo(() => {
        const vals = semesters.flatMap((s) => [s.myGpa4 ?? 0, s.classGpa4 ?? 0]);
        return Math.max(2, Math.min(GPA4_MAX, Math.ceil(Math.max(...vals, 0) * 2) / 2));
    }, [semesters]);

    const cumDelta = deltaOf(cumulative?.gpa4 ?? null, cumulative?.classGpa4 ?? null);
    const curDelta = deltaOf(current?.myGpa4 ?? null, current?.classGpa4 ?? null);
    const rank = academicRank(cumulative?.gpa4 ?? null);

    // ---------- Khung chung ----------

    const frame = (children: React.ReactNode) => (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader title="Thành tích học tập" backFallback="/tabs/AllFeaturesScreen" />
                {children}
            </View>
        </SafeAreaView>
    );

    if (loading) {
        return frame(
            <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={MY_COLOR} />
                <Text style={styles.centerText}>Đang tính toán...</Text>
            </View>
        );
    }

    if (error) {
        return frame(
            <View style={styles.centerBox}>
                <Ionicons name="stats-chart-outline" size={52} color="#c3d0e4" />
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity
                    style={styles.retryButton}
                    onPress={() => {
                        setLoading(true);
                        load(semester);
                    }}
                >
                    <Ionicons name="refresh" size={16} color="#fff" />
                    <Text style={styles.retryText}>Thử lại</Text>
                </TouchableOpacity>
            </View>
        );
    }

    if (semesters.length === 0) {
        return frame(
            <View style={styles.centerBox}>
                <Ionicons name="school-outline" size={52} color="#c3d0e4" />
                <Text style={styles.centerText}>Chưa có điểm nào để so sánh</Text>
                <Text style={styles.centerSub}>
                    Thành tích sẽ hiện khi có kết quả học kỳ đầu tiên
                </Text>
            </View>
        );
    }

    return frame(
        <ScrollView
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => {
                        setRefreshing(true);
                        load(semester);
                    }}
                />
            }
            contentContainerStyle={{ paddingBottom: 28 }}
            showsVerticalScrollIndicator={false}
        >
            {/* ===== Tích luỹ toàn khoá ===== */}
            <View style={styles.heroCard}>
                <Text style={styles.heroLabel}>Điểm tích luỹ · lớp {data?.student.class}</Text>

                <View style={styles.heroRow}>
                    <Text style={[styles.heroGpa, { color: rank.color }]}>
                        {formatVN(cumulative?.gpa4 ?? null, 2)}
                    </Text>
                    <View style={styles.heroSide}>
                        <View style={[styles.rankPill, { backgroundColor: `${rank.color}1A` }]}>
                            <Text style={[styles.rankPillText, { color: rank.color }]}>
                                {rank.label}
                            </Text>
                        </View>
                        {cumulative?.rank ? (
                            <Text style={styles.heroRank}>
                                Hạng {cumulative.rank}/{cumulative.classSize}
                                {topPercent(cumulative.rank, cumulative.classSize)
                                    ? ` · ${topPercent(cumulative.rank, cumulative.classSize)}`
                                    : ''}
                            </Text>
                        ) : null}
                    </View>
                </View>

                {/* So với lớp */}
                <View style={styles.compareRow}>
                    <View style={styles.compareItem}>
                        <View style={[styles.legendDot, { backgroundColor: MY_COLOR }]} />
                        <Text style={styles.compareLabel}>Của bạn</Text>
                        <Text style={styles.compareValue}>
                            {formatVN(cumulative?.gpa4 ?? null, 2)}
                        </Text>
                    </View>

                    <View style={styles.compareItem}>
                        <View style={[styles.legendDot, { backgroundColor: CLASS_COLOR }]} />
                        <Text style={styles.compareLabel}>TB lớp</Text>
                        <Text style={styles.compareValue}>
                            {formatVN(cumulative?.classGpa4 ?? null, 2)}
                        </Text>
                    </View>

                    {cumDelta ? (
                        <View style={styles.compareItem}>
                            <Ionicons
                                name={
                                    cumDelta.value > 0
                                        ? 'trending-up'
                                        : cumDelta.value < 0
                                            ? 'trending-down'
                                            : 'remove'
                                }
                                size={13}
                                color={cumDelta.color}
                            />
                            <Text style={styles.compareLabel}>{cumDelta.label}</Text>
                            <Text style={[styles.compareValue, { color: cumDelta.color }]}>
                                {cumDelta.text}
                            </Text>
                        </View>
                    ) : null}
                </View>

                <Text style={styles.heroFoot}>
                    {cumulative?.earnedCredits}/{cumulative?.totalCredits} tín chỉ đạt
                </Text>
            </View>

            {/* ===== Biểu đồ theo học kỳ ===== */}
            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Diễn biến qua các học kỳ</Text>
            </View>

            <View style={styles.chartCard}>
                <View style={styles.legendRow}>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendBar, { backgroundColor: MY_COLOR }]} />
                        <Text style={styles.legendText}>Của bạn</Text>
                    </View>
                    <View style={styles.legendItem}>
                        <View style={[styles.legendBar, { backgroundColor: CLASS_COLOR }]} />
                        <Text style={styles.legendText}>Trung bình lớp</Text>
                    </View>
                    <Text style={styles.legendScale}>thang 4</Text>
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chartScroll}
                >
                    {semesters.map((s) => {
                        const mine = s.myGpa4 ?? 0;
                        const theirs = s.classGpa4 ?? 0;
                        const isCurrent = s.semester === semester;

                        return (
                            <TouchableOpacity
                                key={s.semester}
                                style={[styles.chartCol, isCurrent && styles.chartColActive]}
                                activeOpacity={0.7}
                                onPress={() => {
                                    setSemester(s.semester);
                                    load(s.semester);
                                }}
                            >
                                {/* Giá trị ghi thẳng trên cột, khỏi phải đoán theo chiều cao */}
                                <Text style={[styles.barValue, { color: MY_COLOR }]}>
                                    {formatVN(s.myGpa4, 2)}
                                </Text>

                                <View style={styles.barArea}>
                                    <View
                                        style={[
                                            styles.bar,
                                            {
                                                height: Math.max(
                                                    4,
                                                    (mine / chartMax) * CHART_HEIGHT
                                                ),
                                                backgroundColor: MY_COLOR,
                                            },
                                        ]}
                                    />
                                    <View
                                        style={[
                                            styles.bar,
                                            {
                                                height: Math.max(
                                                    4,
                                                    (theirs / chartMax) * CHART_HEIGHT
                                                ),
                                                backgroundColor: CLASS_COLOR,
                                            },
                                        ]}
                                    />
                                </View>

                                <Text style={styles.barLabel} numberOfLines={1}>
                                    {s.semester}
                                </Text>
                                {s.rank ? (
                                    <Text style={styles.barRank}>
                                        #{s.rank}/{s.classSize}
                                    </Text>
                                ) : null}
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                <Text style={styles.chartHint}>Chạm vào một học kỳ để xem chi tiết từng môn</Text>
            </View>

            {/* ===== Học kỳ đang xem ===== */}
            {current ? (
                <>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>{current.semester}</Text>
                        {current.rank ? (
                            <Text style={styles.sectionMeta}>
                                Hạng {current.rank}/{current.classSize}
                            </Text>
                        ) : null}
                    </View>

                    <View style={styles.summaryCard}>
                        <View style={styles.summaryItem}>
                            <Text style={[styles.summaryValue, { color: MY_COLOR }]}>
                                {formatVN(current.myGpa4, 2)}
                            </Text>
                            <Text style={styles.summaryLabel}>GPA của bạn</Text>
                        </View>
                        <View style={styles.summaryDivider} />
                        <View style={styles.summaryItem}>
                            <Text style={styles.summaryValue}>
                                {formatVN(current.classGpa4, 2)}
                            </Text>
                            <Text style={styles.summaryLabel}>TB lớp</Text>
                        </View>
                        <View style={styles.summaryDivider} />
                        <View style={styles.summaryItem}>
                            <Text
                                style={[
                                    styles.summaryValue,
                                    { color: curDelta?.color || '#8a94a6' },
                                ]}
                            >
                                {curDelta?.text || '—'}
                            </Text>
                            <Text style={styles.summaryLabel}>Chênh lệch</Text>
                        </View>
                        <View style={styles.summaryDivider} />
                        <View style={styles.summaryItem}>
                            <Text style={styles.summaryValue}>{current.myEarnedCredits}</Text>
                            <Text style={styles.summaryLabel}>TC đạt</Text>
                        </View>
                    </View>

                    {/* ===== Từng môn ===== */}
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Từng môn so với lớp</Text>
                        <Text style={styles.sectionMeta}>{courses.length} môn</Text>
                    </View>

                    {courses.length === 0 ? (
                        <View style={styles.emptyBox}>
                            <Text style={styles.centerText}>Học kỳ này chưa có điểm môn nào</Text>
                        </View>
                    ) : (
                        courses.map((c) => {
                            const d = deltaOf(c.myScore10, c.classAvg10);
                            const mineW = ((c.myScore10 ?? 0) / SCORE10_MAX) * 100;
                            const classW = ((c.classAvg10 ?? 0) / SCORE10_MAX) * 100;

                            return (
                                <View key={c.courseCode || c.courseName} style={styles.courseCard}>
                                    <View style={styles.courseTop}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.courseName} numberOfLines={2}>
                                                {c.courseName}
                                            </Text>
                                            <Text style={styles.courseMeta}>
                                                {c.courseCode} · {c.credits} TC
                                                {c.rank ? ` · hạng ${c.rank}/${c.classSize}` : ''}
                                            </Text>
                                        </View>

                                        <View style={styles.courseScoreBox}>
                                            <Text style={styles.courseScore}>
                                                {formatVN(c.myScore10, 1)}
                                            </Text>
                                            {c.letter ? (
                                                <Text style={styles.courseLetter}>{c.letter}</Text>
                                            ) : null}
                                        </View>
                                    </View>

                                    {/* Hai thanh chồng nhau: của bạn và của lớp */}
                                    <View style={styles.barsWrap}>
                                        <View style={styles.barRow}>
                                            <Text style={styles.barRowLabel}>Bạn</Text>
                                            <View style={styles.barTrack}>
                                                <View
                                                    style={[
                                                        styles.barFill,
                                                        {
                                                            width: `${Math.min(mineW, 100)}%`,
                                                            backgroundColor: MY_COLOR,
                                                        },
                                                    ]}
                                                />
                                            </View>
                                            <Text style={styles.barRowValue}>
                                                {formatVN(c.myScore10, 1)}
                                            </Text>
                                        </View>

                                        <View style={styles.barRow}>
                                            <Text style={styles.barRowLabel}>Lớp</Text>
                                            <View style={styles.barTrack}>
                                                <View
                                                    style={[
                                                        styles.barFill,
                                                        {
                                                            width: `${Math.min(classW, 100)}%`,
                                                            backgroundColor: CLASS_COLOR,
                                                        },
                                                    ]}
                                                />
                                            </View>
                                            <Text style={styles.barRowValue}>
                                                {formatVN(c.classAvg10, 1)}
                                            </Text>
                                        </View>
                                    </View>

                                    {d ? (
                                        <View style={styles.courseFoot}>
                                            <Ionicons
                                                name={
                                                    d.value > 0
                                                        ? 'arrow-up-circle'
                                                        : d.value < 0
                                                            ? 'arrow-down-circle'
                                                            : 'remove-circle'
                                                }
                                                size={13}
                                                color={d.color}
                                            />
                                            <Text style={[styles.courseFootText, { color: d.color }]}>
                                                {d.text} điểm {d.label}
                                            </Text>
                                            {c.classBest10 !== null ? (
                                                <Text style={styles.courseBest}>
                                                    · cao nhất lớp {formatVN(c.classBest10, 1)}
                                                </Text>
                                            ) : null}
                                        </View>
                                    ) : null}
                                </View>
                            );
                        })
                    )}
                </>
            ) : null}

            <Text style={styles.footNote}>
                Số liệu của lớp là trung bình tổng hợp. Điểm của từng bạn không được hiển thị.
            </Text>
        </ScrollView>
    );
}