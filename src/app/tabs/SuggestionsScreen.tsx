// app/tabs/SuggestionsScreen.tsx — Gợi ý cho bạn
//
// Ba phần:
//   1. Việc cần chú ý: suy ra từ điểm, điểm danh, học phí, rèn luyện, khung
//   2. Mục tiêu tốt nghiệp: các môn còn lại cần đạt bao nhiêu cho từng loại
//   3. Dự đoán điểm môn sắp học: từ kết quả của những bạn học giống mình
//
// Mọi tính toán ở máy chủ (GET /api/recommendations/me). Máy sinh viên chỉ
// nhận con số tổng hợp, không nhận điểm hay tên của ai khác.

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Platform,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_suggestions';
import AppHeader from '../../components/AppHeader';
import { useAuth } from '../../contexts/AuthContext';
import {
    CONFIDENCE,
    fetchRecommendations,
    PRIORITY,
    scoreColor,
    vn,
    type GoalTarget,
    type Prediction,
    type RecommendationData,
    type Suggestion,
} from '../../utils/recommendations';

type Filter = 'all' | 'urgent' | 'academic' | 'attendance' | 'tuition';

const FILTERS: { key: Filter; label: string; match: (s: Suggestion) => boolean }[] = [
    { key: 'all', label: 'Tất cả', match: () => true },
    { key: 'urgent', label: 'Khẩn cấp', match: (s) => s.priority === 'high' },
    { key: 'academic', label: 'Học tập', match: (s) => ['academic', 'curriculum', 'prediction', 'goal', 'praise'].includes(s.type) },
    { key: 'attendance', label: 'Điểm danh', match: (s) => s.type === 'attendance' },
    { key: 'tuition', label: 'Học phí', match: (s) => s.type === 'tuition' },
];

const NATIVE = Platform.OS !== 'web';

// ===================== Thẻ gợi ý, hiện dần =====================

function SuggestionCard({ s, index }: { s: Suggestion; index: number }) {
    const fade = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(fade, {
            toValue: 1,
            duration: 320,
            delay: Math.min(index, 8) * 60,
            useNativeDriver: NATIVE,
        }).start();
    }, [fade, index]);

    const p = PRIORITY[s.priority];
    return (
        <Animated.View
            style={[
                styles.card,
                { backgroundColor: p.soft, borderLeftColor: p.color },
                { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] },
            ]}
        >
            <View style={styles.cardTop}>
                <View style={[styles.cardIcon, { backgroundColor: p.bg }]}>
                    <Ionicons name={s.icon as any} size={19} color={p.color} />
                </View>
                <View style={styles.cardBody}>
                    <Text style={[styles.cardTag, { color: p.color }]}>{p.label}</Text>
                    <Text style={styles.cardTitle}>{s.title}</Text>
                    <Text style={styles.cardDetail}>{s.detail}</Text>
                </View>
            </View>
            {s.action ? (
                <TouchableOpacity
                    style={[styles.cardAction, { borderColor: p.color }]}
                    onPress={() => router.push(s.action!.href as any)}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.cardActionText, { color: p.color }]}>{s.action.label}</Text>
                    <Ionicons name="chevron-forward" size={14} color={p.color} />
                </TouchableOpacity>
            ) : null}
        </Animated.View>
    );
}

// ===================== Mục tiêu tốt nghiệp =====================

const GOAL_STATUS: Record<GoalTarget['status'] | 'keeping', { label: string; color: string; bg: string }> = {
    secured: { label: 'Đã chắc chắn', color: '#2e7d32', bg: '#e8f5e9' },
    reached: { label: 'Đã đạt', color: '#2e7d32', bg: '#e8f5e9' },
    possible: { label: 'Còn kịp', color: '#214D8A', bg: '#e8f0fb' },
    keeping: { label: 'Đang giữ được', color: '#2e7d32', bg: '#e8f5e9' },
    impossible: { label: 'Không còn kịp', color: '#8a94a6', bg: '#f2f4f8' },
};

function GoalRow({ t, current, picked, onPick }: { t: GoalTarget; current: number | null; picked: boolean; onPick: () => void }) {
    // Mức cần đạt không cao hơn GPA hiện tại: chỉ cần giữ phong độ
    const keeping = t.status === 'possible' && current !== null && t.required4 !== null && t.required4 <= current;
    const st = GOAL_STATUS[keeping ? 'keeping' : t.status];
    return (
        <TouchableOpacity style={[styles.goalRow, picked && styles.goalRowPicked]} onPress={onPick} activeOpacity={0.75}>
            <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.goalLabel}>
                    {t.label} <Text style={styles.goalMin}>≥ {vn(t.min, 1)}</Text>
                </Text>
                {picked ? (
                    <Text style={styles.goalExplain}>
                        {t.status === 'possible'
                            ? `Các môn còn lại cần trung bình ${vn(t.required4)} (thang 4)${t.minLetter ? `, tức mỗi môn khoảng ${t.minLetter} — ${vn(t.minScore10, 1)} điểm trở lên` : ''}.`
                            : t.status === 'secured'
                                ? 'Dù các môn còn lại chỉ vừa đạt, bạn vẫn giữ được mức này.'
                                : t.status === 'reached'
                                    ? 'Bạn đã học xong chương trình ở mức này.'
                                    : 'Kể cả đạt điểm tối đa ở mọi môn còn lại cũng không đủ.'}
                    </Text>
                ) : null}
            </View>
            <View style={styles.goalRight}>
                {t.status === 'possible' ? <Text style={styles.goalNeed}>{vn(t.required4)}</Text> : null}
                <View style={[styles.goalChip, { backgroundColor: st.bg }]}>
                    <Text style={[styles.goalChipText, { color: st.color }]}>{st.label}</Text>
                </View>
            </View>
        </TouchableOpacity>
    );
}

// ===================== Dự đoán điểm =====================

function PredictionRow({ p }: { p: Prediction }) {
    const conf = CONFIDENCE[p.confidence];
    const color = scoreColor(p.predicted);
    const pct = (v: number) => `${Math.max(0, Math.min(100, v * 10))}%` as const;
    return (
        <View style={styles.predRow}>
            <View style={styles.predTop}>
                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.predName} numberOfLines={2}>
                        {p.courseName}
                    </Text>
                    <Text style={styles.predMeta}>
                        {p.courseCode} · {p.credits} TC · {p.inProgress ? 'đang học' : p.semester}
                    </Text>
                </View>
                <View style={styles.predScoreBox}>
                    <Text style={[styles.predScore, { color }]}>≈{vn(p.predicted, 1)}</Text>
                    <Text style={[styles.predLetter, { color }]}>{p.letter}</Text>
                </View>
            </View>

            {/* Thang 0–10: thanh là dự đoán của bạn, vạch đen là trung bình môn */}
            <View style={styles.predTrack}>
                <View style={[styles.predFill, { width: pct(p.predicted), backgroundColor: color }]} />
                <View style={[styles.predPassMark, { left: pct(4) }]} />
                {p.courseAvg !== null ? <View style={[styles.predAvgMark, { left: pct(p.courseAvg) }]} /> : null}
            </View>

            <View style={styles.predFoot}>
                <View style={[styles.confDot, { backgroundColor: conf.color }]} />
                <Text style={styles.predFootText}>
                    {conf.label} ·{' '}
                    {p.method === 'knn'
                        ? `từ ${p.neighbors} bạn có kết quả giống bạn`
                        : `trung bình của ${p.takers} người đã học`}
                    {p.courseAvg !== null ? ` · TB môn ${vn(p.courseAvg, 1)}` : ''}
                </Text>
            </View>
        </View>
    );
}

// ===================== Màn hình =====================

export default function SuggestionsScreen() {
    const { token } = useAuth();
    const [data, setData] = useState<RecommendationData | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState<Filter>('all');
    const [goalKey, setGoalKey] = useState<string | null>(null);

    const load = useCallback(async () => {
        if (!token) return;
        try {
            setError('');
            const d = await fetchRecommendations(token);
            setData(d);
            // Mở sẵn mức cao nhất còn kịp
            setGoalKey((cur) => cur ?? d.goals?.targets.find((t) => t.status === 'possible')?.key ?? null);
        } catch (e: any) {
            setError(e.message || 'Không tải được gợi ý');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token]);

    useEffect(() => {
        load();
    }, [load]);

    const suggestions = data?.suggestions || [];
    const counts = useMemo(
        () => ({
            high: suggestions.filter((s) => s.priority === 'high').length,
            medium: suggestions.filter((s) => s.priority === 'medium').length,
        }),
        [suggestions]
    );
    const shown = useMemo(() => {
        const f = FILTERS.find((x) => x.key === filter) || FILTERS[0];
        return suggestions.filter(f.match);
    }, [suggestions, filter]);

    const goals = data?.goals;
    const predictions = data?.predictions || [];
    const passedPct = goals && goals.programCredits > 0 ? goals.passedCredits / goals.programCredits : 0;

    const frame = (children: React.ReactNode) => (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader
                    title="Gợi ý cho bạn"
                    subtitle={data ? `Học kỳ hiện tại: ${data.currentSemester}` : undefined}
                    backFallback="/tabs/HomeScreen"
                />
                {children}
            </View>
        </SafeAreaView>
    );

    if (loading) {
        return frame(
            <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#214D8A" />
                <Text style={styles.centerText}>Đang phân tích dữ liệu học tập…</Text>
            </View>
        );
    }

    if (error && !data) {
        return frame(
            <View style={styles.centerBox}>
                <Ionicons name="cloud-offline-outline" size={40} color="#b0b8c6" />
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity style={styles.retryButton} onPress={() => { setLoading(true); load(); }}>
                    <Ionicons name="refresh" size={16} color="#fff" />
                    <Text style={styles.retryText}>Thử lại</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return frame(
        <ScrollView
            contentContainerStyle={styles.scroll}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        >
            {/* ---------- Tóm tắt ---------- */}
            <View style={styles.hero}>
                <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.heroKicker}>Hôm nay</Text>
                    <Text style={styles.heroTitle}>
                        {counts.high > 0
                            ? `${counts.high} việc cần làm ngay`
                            : counts.medium > 0
                                ? `${counts.medium} điều nên lưu ý`
                                : 'Mọi thứ đang ổn'}
                    </Text>
                    <Text style={styles.heroSub}>
                        {counts.high > 0 && counts.medium > 0 ? `và ${counts.medium} điều nên lưu ý` : 'Cập nhật mỗi lần bạn mở trang'}
                    </Text>
                </View>
                <View style={styles.heroGpa}>
                    <Text style={styles.heroGpaValue}>{vn(data?.profile.gpa4 ?? null)}</Text>
                    <Text style={styles.heroGpaLabel}>GPA tích luỹ</Text>
                </View>
            </View>

            {/* ---------- Bộ lọc ---------- */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
                {FILTERS.map((f) => {
                    const n = suggestions.filter(f.match).length;
                    const active = filter === f.key;
                    if (f.key !== 'all' && n === 0) return null;
                    return (
                        <TouchableOpacity
                            key={f.key}
                            style={[styles.filterChip, active && styles.filterChipActive]}
                            onPress={() => setFilter(f.key)}
                        >
                            <Text style={[styles.filterText, active && styles.filterTextActive]}>
                                {f.label} {n}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            {shown.length ? (
                shown.map((s, i) => <SuggestionCard key={s.id} s={s} index={i} />)
            ) : (
                <View style={styles.emptyBox}>
                    <Ionicons name="checkmark-circle-outline" size={34} color="#2e7d32" />
                    <Text style={styles.centerText}>Không có gợi ý nào trong mục này</Text>
                </View>
            )}

            {/* ---------- Mục tiêu tốt nghiệp ---------- */}
            {goals && goals.remainingCredits > 0 ? (
                <View style={styles.section}>
                    <View style={styles.sectionHead}>
                        <Ionicons name="flag-outline" size={17} color="#214D8A" />
                        <Text style={styles.sectionTitle}>Mục tiêu xếp loại tốt nghiệp</Text>
                    </View>

                    <View style={styles.progressRow}>
                        <Text style={styles.progressText}>
                            Đã qua <Text style={styles.bold}>{goals.passedCredits}</Text>/{goals.programCredits} TC
                        </Text>
                        <Text style={styles.progressText}>
                            GPA các môn đã qua <Text style={styles.bold}>{vn(goals.currentGpa4)}</Text>
                        </Text>
                    </View>
                    <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${Math.round(passedPct * 100)}%` }]} />
                    </View>
                    <Text style={styles.sectionHint}>Chạm vào từng mức để xem cần đạt bao nhiêu ở {goals.remainingCredits} TC còn lại.</Text>

                    {goals.targets.map((t) => (
                        <GoalRow key={t.key} t={t} current={goals.currentGpa4} picked={goalKey === t.key} onPick={() => setGoalKey(goalKey === t.key ? null : t.key)} />
                    ))}
                </View>
            ) : null}

            {/* ---------- Dự đoán điểm ---------- */}
            {predictions.length ? (
                <View style={styles.section}>
                    <View style={styles.sectionHead}>
                        <Ionicons name="sparkles-outline" size={17} color="#214D8A" />
                        <Text style={styles.sectionTitle}>Dự đoán điểm môn sắp học</Text>
                    </View>
                    <Text style={styles.sectionHint}>
                        So kết quả của bạn với {data?.peerCount ?? 0} sinh viên cùng ngành, tìm những bạn học giống bạn nhất rồi xem họ
                        làm các môn này ra sao. Chỉ để tham khảo — điểm thật phụ thuộc vào sự cố gắng của bạn.
                    </Text>
                    <View style={styles.legend}>
                        <View style={styles.legendItem}>
                            <View style={[styles.legendSwatch, { backgroundColor: '#214D8A' }]} />
                            <Text style={styles.legendText}>Dự đoán của bạn</Text>
                        </View>
                        <View style={styles.legendItem}>
                            <View style={styles.legendAvg} />
                            <Text style={styles.legendText}>Trung bình môn</Text>
                        </View>
                        <View style={styles.legendItem}>
                            <View style={styles.legendPass} />
                            <Text style={styles.legendText}>Mức đạt (4,0)</Text>
                        </View>
                    </View>
                    {predictions.map((p) => (
                        <PredictionRow key={p.courseCode} p={p} />
                    ))}
                </View>
            ) : null}

            <View style={{ height: 24 }} />
        </ScrollView>
    );
}