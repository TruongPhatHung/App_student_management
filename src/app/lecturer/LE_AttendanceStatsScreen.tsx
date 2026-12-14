// app/lecturer/LE_AttendanceStatsScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Modal,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatPeriodRange } from '../../constants/periods';
import { confirmAction, notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_lecturer_stats';

// ===================== Kiểu dữ liệu =====================

interface Course {
    _id: string;
    courseCode?: string;
    courseName?: string;
}

interface Schedule {
    _id: string;
    courseId?: Course;
    targetClass: string;
    room: string;
    startPeriod: number;
    endPeriod: number;
    type: 'theory' | 'practice' | 'exam';
    semester: string;
}

interface StatRow {
    studentId: string;
    fullName: string;
    code?: string;

    totalSessions: number;
    present: number;
    late: number;
    excused: number;
    unexcused: number;
    attendedCount: number;
    attendanceRate: number;

    threshold: number;
    remainingAllowed: number;
    shouldBan: boolean;
    banStatus: 'pending' | 'approved' | 'rejected' | null;
}

const TYPE_LABEL: Record<string, string> = {
    theory: 'Lý thuyết',
    practice: 'Thực hành',
};

const BAN_LABEL: Record<string, { text: string; color: string; bg: string }> = {
    pending: { text: 'Đã gửi đề nghị', color: '#ad6800', bg: '#fff3cd' },
    approved: { text: 'Đã bị cấm thi', color: '#a8071a', bg: '#fde2e2' },
    rejected: { text: 'Đề nghị bị từ chối', color: '#237804', bg: '#dff0d8' },
};

const percent = (n: number) => `${Math.round(n * 1000) / 10}%`;

/** Đọc response một lần, parse an toàn kể cả khi server trả HTML lỗi */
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

export default function LE_AttendanceStatsScreen() {
    const { token, user } = useAuth();

    // Danh sách lớp phụ trách
    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [selected, setSelected] = useState<Schedule | null>(null);

    // Thống kê của lớp đang chọn
    const [rows, setRows] = useState<StatRow[]>([]);
    const [totalSessions, setTotalSessions] = useState(0);
    const [threshold, setThreshold] = useState(3);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [onlyOverThreshold, setOnlyOverThreshold] = useState(false);

    // Đề nghị cấm thi
    const [proposing, setProposing] = useState<StatRow | null>(null);
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const authHeaders = useMemo(
        () => ({
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        }),
        [token]
    );

    // ---------- Danh sách lớp phụ trách ----------

   const loadSchedules = useCallback(async () => {
    if (!token) {
        setLoading(false);
        return;
    }
    try {
        const body = await requestJSON(`${API_URL}/lecturer/my-classes`, {
            headers: authHeaders,
        });

        console.log('my-classes:', body?.data?.length, body?.data?.[0]);

        // Mỗi lịch học là một lớp học phần; bỏ ca thi
        const list: Schedule[] = (body?.data || []).filter(
            (s: any) => s.type !== 'exam'
        );

        // Gộp trùng theo lớp + môn (một môn có nhiều buổi cùng lịch)
        const seen = new Set<string>();
        const unique = list.filter((s) => {
            const key = `${s.courseId?._id}-${s.targetClass}-${s.type}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });

        setSchedules(unique);
        setLoadError('');
    } catch (err: any) {
        setLoadError(err.message);
    } finally {
        setLoading(false);
    }
}, [token, authHeaders]);

    useEffect(() => {
    if (!token) return;
    loadSchedules();
}, [token]);

    // ---------- Thống kê một lớp ----------

    const loadStats = useCallback(
        async (schedule: Schedule) => {
            setLoadError('');
            try {
                const body = await requestJSON(
                    `${API_URL}/attendance/schedules/${schedule._id}/stats`,
                    { headers: authHeaders }
                );
                setRows(body?.data?.rows || []);
                setTotalSessions(body?.data?.totalSessions ?? 0);
                setThreshold(body?.data?.threshold ?? 3);
            } catch (err: any) {
                setLoadError(err.message);
            } finally {
                setRefreshing(false);
            }
        },
        [authHeaders]
    );

    useEffect(() => {
        if (selected) loadStats(selected);
    }, [selected, loadStats]);

    // ---------- Đề nghị cấm thi ----------

    const handlePropose = async () => {
        if (!proposing || !selected || submitting) return;

        const ok = await confirmAction(
            'Gửi đề nghị cấm thi',
            `Gửi đề nghị cấm thi ${proposing.fullName} lên quản trị viên? Quyết định cuối cùng do quản trị viên duyệt.`,
            'Gửi đề nghị',
            'Hủy'
        );
        if (!ok) return;

        setSubmitting(true);
        try {
            const body = await requestJSON(`${API_URL}/attendance/exam-bans`, {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({
                    scheduleId: selected._id,
                    studentId: proposing.studentId,
                    reason: reason.trim(),
                }),
            });

            setProposing(null);
            setReason('');
            await notify('Đã gửi', body?.message || 'Đề nghị đã chuyển tới quản trị viên');
            loadStats(selected);
        } catch (err: any) {
            await notify('Không gửi được', err.message);
        } finally {
            setSubmitting(false);
        }
    };

    // ---------- Render ----------

    const visibleRows = onlyOverThreshold ? rows.filter((r) => r.shouldBan) : rows;
    const overCount = rows.filter((r) => r.shouldBan && !r.banStatus).length;

    const renderClassCard = ({ item }: { item: Schedule }) => (
        <TouchableOpacity style={styles.classCard} onPress={() => setSelected(item)}>
            <View style={{ flex: 1 }}>
                <Text style={styles.className} numberOfLines={2}>
                    {item.courseId?.courseName || 'Môn học'}
                </Text>
                <Text style={styles.classMeta}>
                    Lớp {item.targetClass} · {TYPE_LABEL[item.type]} · {item.semester}
                </Text>
                <Text style={styles.classMeta}>
                    {formatPeriodRange(item.startPeriod, item.endPeriod)} · Phòng {item.room}
                </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#ccc" />
        </TouchableOpacity>
    );

    const renderStatRow = ({ item }: { item: StatRow }) => {
        const ban = item.banStatus ? BAN_LABEL[item.banStatus] : null;
        const canPropose = item.shouldBan && !item.banStatus;

        return (
            <View style={[styles.studentCard, item.shouldBan && styles.studentCardDanger]}>
                <View style={styles.studentHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.studentName} numberOfLines={1}>
                            {item.fullName}
                        </Text>
                        <Text style={styles.studentCode}>{item.code || ''}</Text>
                    </View>

                    {ban ? (
                        <View style={[styles.banChip, { backgroundColor: ban.bg }]}>
                            <Text style={[styles.banChipText, { color: ban.color }]}>
                                {ban.text}
                            </Text>
                        </View>
                    ) : null}
                </View>

                <View style={styles.numbersRow}>
                    <View style={styles.numberBox}>
                        <Text style={[styles.numberValue, { color: '#237804' }]}>
                            {item.present}
                        </Text>
                        <Text style={styles.numberLabel}>Có mặt</Text>
                    </View>
                    <View style={styles.numberBox}>
                        <Text style={[styles.numberValue, { color: '#ad6800' }]}>{item.late}</Text>
                        <Text style={styles.numberLabel}>Trễ</Text>
                    </View>
                    <View style={styles.numberBox}>
                        <Text style={[styles.numberValue, { color: '#0958d9' }]}>
                            {item.excused}
                        </Text>
                        <Text style={styles.numberLabel}>Có phép</Text>
                    </View>
                    <View style={styles.numberBox}>
                        <Text style={[styles.numberValue, { color: '#a8071a' }]}>
                            {item.unexcused}
                        </Text>
                        <Text style={styles.numberLabel}>Không phép</Text>
                    </View>
                </View>

                <Text style={styles.rateText}>
                    Tham dự {percent(item.attendanceRate)} · vắng không phép {item.unexcused}/
                    {item.threshold} cho phép
                </Text>

                {canPropose ? (
                    <TouchableOpacity
                        style={styles.proposeButton}
                        onPress={() => {
                            setProposing(item);
                            setReason('');
                        }}
                    >
                        <Ionicons name="send-outline" size={16} color="#fff" />
                        <Text style={styles.proposeButtonText}>Đề nghị cấm thi</Text>
                    </TouchableOpacity>
                ) : null}
            </View>
        );
    };

    // ===== Chưa chọn lớp =====
    if (!selected) {
        return (
            <SafeAreaView style={styles.safeContainer} edges={['top']}>
                <AppHeader
                    title="Thống kê điểm danh"
                    subtitle="Chọn lớp học phần"
                    backFallback="/lecturer/dashboard"
                    actions={[{ icon: 'refresh-outline', onPress: loadSchedules }]}
                />
<View style={styles.container}> 
                {loading ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : (
                    <FlatList
                        data={schedules}
                        keyExtractor={(item) => item._id}
                        renderItem={renderClassCard}
                        contentContainerStyle={styles.listContent}
                        ListHeaderComponent={
                            loadError ? (
                                <TouchableOpacity style={styles.errorBanner} onPress={loadSchedules}>
                                    <Ionicons name="warning-outline" size={16} color="#ad6800" />
                                    <Text style={styles.errorBannerText}>{loadError}</Text>
                                </TouchableOpacity>
                            ) : undefined
                        }
                        ListEmptyComponent={
                            <View style={styles.centerBox}>
                                <Ionicons name="school-outline" size={52} color="#ccc" />
                                <Text style={styles.emptyText}>
                                    Bạn chưa phụ trách lớp học phần nào
                                </Text>
                            </View>
                        }
                    />
                
                )}
                </View>
            </SafeAreaView>
        );
    }

    // ===== Đã chọn lớp =====
    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader
                title={selected.courseId?.courseName || 'Thống kê'}
                subtitle={`Lớp ${selected.targetClass} · ${totalSessions} buổi đã chốt`}
                onBack={() => {
                    setSelected(null);
                    setRows([]);
                    setOnlyOverThreshold(false);
                }}
                actions={[
                    {
                        icon: 'refresh-outline',
                        onPress: () => {
                            setRefreshing(true);
                            loadStats(selected);
                        },
                    },
                ]}
            />
<View style={styles.container}> 
            {/* Cảnh báo tổng */}
            {overCount > 0 && (
                <View style={styles.alertBar}>
                    <Ionicons name="alert-circle" size={17} color="#a8071a" />
                    <Text style={styles.alertText}>
                        {overCount} sinh viên vượt ngưỡng vắng, chưa gửi đề nghị
                    </Text>
                </View>
            )}

            {/* Bộ lọc */}
            <View style={styles.filterBar}>
                <Text style={styles.filterInfo}>
                    Ngưỡng: vắng không phép {threshold} buổi ({TYPE_LABEL[selected.type]})
                </Text>
                <TouchableOpacity
                    style={[styles.filterToggle, onlyOverThreshold && styles.filterToggleActive]}
                    onPress={() => setOnlyOverThreshold((v) => !v)}
                >
                    <Text
                        style={[
                            styles.filterToggleText,
                            onlyOverThreshold && styles.filterToggleTextActive,
                        ]}
                    >
                        Chỉ hiện vượt ngưỡng
                    </Text>
                </TouchableOpacity>
            </View>

            {totalSessions === 0 ? (
                <View style={styles.centerBox}>
                    <Ionicons name="hourglass-outline" size={52} color="#ccc" />
                    <Text style={styles.emptyText}>Chưa có buổi nào được chốt</Text>
                    <Text style={styles.emptySubText}>
                        Số liệu xuất hiện sau khi bạn đóng phiên điểm danh đầu tiên
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={visibleRows}
                    keyExtractor={(item) => item.studentId}
                    renderItem={renderStatRow}
                    contentContainerStyle={styles.listContent}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => {
                                setRefreshing(true);
                                loadStats(selected);
                            }}
                        />
                    }
                    ListEmptyComponent={
                        <View style={styles.centerBox}>
                            <Ionicons name="checkmark-done-circle-outline" size={52} color="#ccc" />
                            <Text style={styles.emptyText}>
                                {onlyOverThreshold
                                    ? 'Không có sinh viên nào vượt ngưỡng'
                                    : 'Chưa có sinh viên trong lớp'}
                            </Text>
                        </View>
                    }
                />
            )}

            {/* Modal đề nghị */}
            <Modal
                visible={!!proposing}
                transparent
                animationType="slide"
                onRequestClose={() => setProposing(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHandle} />

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <Text style={styles.modalTitle}>Đề nghị cấm thi</Text>
                            <Text style={styles.modalSubtitle}>
                                {proposing?.fullName} · {proposing?.code}
                            </Text>

                            <View style={styles.summaryBox}>
                                <Text style={styles.summaryLine}>
                                    Tổng {proposing?.totalSessions} buổi · có mặt{' '}
                                    {proposing?.present} · trễ {proposing?.late} · có phép{' '}
                                    {proposing?.excused}
                                </Text>
                                <Text style={styles.summaryHighlight}>
                                    Vắng không phép {proposing?.unexcused}/{proposing?.threshold}{' '}
                                    buổi cho phép
                                </Text>
                                <Text style={styles.summaryNote}>
                                    Vắng có phép không tính vào ngưỡng này
                                </Text>
                            </View>

                            <Text style={styles.noteLabel}>Lý do (gửi kèm cho quản trị viên)</Text>
                            <TextInput
                                style={styles.noteInput}
                                value={reason}
                                onChangeText={setReason}
                                placeholder="VD: Sinh viên nghỉ liên tục, không liên hệ được"
                                placeholderTextColor="#999"
                                multiline
                            />

                            <Text style={styles.warnText}>
                                Đây chỉ là đề nghị. Quyết định cấm thi do quản trị viên duyệt.
                            </Text>

                            <TouchableOpacity
                                style={[styles.confirmButton, submitting && styles.buttonDisabled]}
                                onPress={handlePropose}
                                disabled={submitting}
                            >
                                {submitting ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.confirmButtonText}>Gửi đề nghị</Text>
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.cancelButton}
                                onPress={() => setProposing(null)}
                            >
                                <Text style={styles.cancelButtonText}>Hủy</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
             </View>
        </SafeAreaView>
    );
}