// app/admin/exam-bans.tsx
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
import { currentSemester, mergeSemesters } from '../../constants/semesters';
import { confirmAction, notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_exam_bans';

// ===================== Kiểu dữ liệu =====================

interface Person {
    _id: string;
    fullName?: string;
    studentId?: string;
    email?: string;
    class?: string;
    degree?: string;
}

interface Course {
    _id: string;
    courseCode?: string;
    courseName?: string;
}

interface ExamBan {
    _id: string;
    studentId?: Person | string;
    courseId?: Course | string;
    semester: string;
    targetClass: string;
    scheduleType: 'theory' | 'practice';

    totalSessions: number;
    presentCount: number;
    lateCount: number;
    excusedCount: number;
    unexcusedCount: number;
    threshold: number;

    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';

    proposedBy?: Person | string;
    proposedAt: string;
    reviewedBy?: Person | string | null;
    reviewedAt?: string | null;
    reviewNote?: string;
}

interface Overview {
    activeSessions: number;
    closedSessions: number;
    pendingBans: number;
    approvedBans: number;
}

const TABS = [
    { key: 'pending', label: 'Chờ duyệt' },
    { key: 'approved', label: 'Đã duyệt' },
    { key: 'rejected', label: 'Từ chối' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
    pending: { label: 'Chờ duyệt', color: '#ad6800', bg: '#fff3cd' },
    approved: { label: 'Đã cấm thi', color: '#a8071a', bg: '#fde2e2' },
    rejected: { label: 'Đã từ chối', color: '#237804', bg: '#dff0d8' },
    cancelled: { label: 'Đã hủy', color: '#595959', bg: '#f0f0f0' },
};

const TYPE_LABEL: Record<string, string> = {
    theory: 'Lý thuyết',
    practice: 'Thực hành',
};

const formatDateTime = (s?: string | null) => {
    if (!s) return '';
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(
        d.getHours()
    )}:${pad(d.getMinutes())}`;
};

const nameOf = (p?: Person | string | null) =>
    p && typeof p === 'object' ? p.fullName || '' : '';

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

export default function ExamBansScreen() {
    const { token } = useAuth();

    const [tab, setTab] = useState<TabKey>('pending');
    const [bans, setBans] = useState<ExamBan[]>([]);
    const [overview, setOverview] = useState<Overview | null>(null);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');

    const [filterSemester, setFilterSemester] = useState(currentSemester());
    const [allSemesters, setAllSemesters] = useState<string[]>([]);

    const [detail, setDetail] = useState<ExamBan | null>(null);
    const [reviewNote, setReviewNote] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const authHeaders = useMemo(
        () => ({
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        }),
        [token]
    );

    // ---------- Tải dữ liệu ----------

    const loadAll = useCallback(async () => {
        if (!token) {
            setLoading(false);
            return;
        }
        setLoadError('');

        const results = await Promise.allSettled([
            requestJSON(
                `${API_URL}/attendance/exam-bans?status=${tab}&semester=${encodeURIComponent(
                    filterSemester
                )}`,
                { headers: authHeaders }
            ),
            requestJSON(
                `${API_URL}/attendance/overview?semester=${encodeURIComponent(filterSemester)}`,
                { headers: authHeaders }
            ),
        ]);

        if (results[0].status === 'fulfilled') {
            const list: ExamBan[] = results[0].value?.data || [];
            setBans(list);
            setAllSemesters((prev) =>
                mergeSemesters([...prev, ...list.map((b) => b.semester)])
            );
        } else {
            setLoadError('Không tải được danh sách đề nghị. Kéo xuống để thử lại.');
        }

        if (results[1].status === 'fulfilled') {
            setOverview(results[1].value?.data || null);
        }

        setLoading(false);
        setRefreshing(false);
    }, [token, authHeaders, tab, filterSemester]);

    useEffect(() => {
        setLoading(true);
        loadAll();
    }, [loadAll]);

    // ---------- Duyệt / từ chối ----------

    const handleReview = async (decision: 'approved' | 'rejected') => {
        if (!detail || submitting) return;

        const student = nameOf(detail.studentId) || 'sinh viên này';
        const course =
            typeof detail.courseId === 'object' ? detail.courseId.courseName : 'môn học';

        const ok = await confirmAction(
            decision === 'approved' ? 'Duyệt cấm thi' : 'Từ chối đề nghị',
            decision === 'approved'
                ? `Xác nhận cấm thi ${student} môn ${course}? Sinh viên sẽ không được dự thi cuối kỳ.`
                : `Từ chối đề nghị cấm thi ${student} môn ${course}?`,
            decision === 'approved' ? 'Duyệt cấm thi' : 'Từ chối',
            'Hủy'
        );
        if (!ok) return;

        setSubmitting(true);
        try {
            const body = await requestJSON(
                `${API_URL}/attendance/exam-bans/${detail._id}/review`,
                {
                    method: 'PUT',
                    headers: authHeaders,
                    body: JSON.stringify({ decision, reviewNote: reviewNote.trim() }),
                }
            );
            setDetail(null);
            setReviewNote('');
            await notify('Đã xử lý', body?.message || 'Cập nhật thành công');
            loadAll();
        } catch (err: any) {
            await notify('Không xử lý được', err.message);
        } finally {
            setSubmitting(false);
        }
    };

    // ---------- Render ----------

    const renderBan = ({ item }: { item: ExamBan }) => {
        const student = typeof item.studentId === 'object' ? item.studentId : null;
        const course = typeof item.courseId === 'object' ? item.courseId : null;
        const meta = STATUS_META[item.status];
        const overBy = item.unexcusedCount - item.threshold;

        return (
            <TouchableOpacity
                style={styles.card}
                onPress={() => {
                    setDetail(item);
                    setReviewNote(item.reviewNote || '');
                }}
            >
                <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.studentName} numberOfLines={1}>
                            {student?.fullName || 'Sinh viên đã bị xóa'}
                        </Text>
                        <Text style={styles.studentMeta}>
                            {student?.studentId || ''}
                            {item.targetClass ? ` · Lớp ${item.targetClass}` : ''}
                        </Text>
                    </View>
                    <View style={[styles.statusChip, { backgroundColor: meta.bg }]}>
                        <Text style={[styles.statusChipText, { color: meta.color }]}>
                            {meta.label}
                        </Text>
                    </View>
                </View>

                <View style={styles.infoRow}>
                    <Ionicons name="book-outline" size={14} color="#8a94a6" />
                    <Text style={styles.infoText} numberOfLines={1}>
                        {course?.courseName || 'Môn học'} · {TYPE_LABEL[item.scheduleType]}
                    </Text>
                </View>

                <View style={styles.absentBox}>
                    <Text style={styles.absentMain}>
                        Vắng không phép{' '}
                        <Text style={styles.absentNumber}>{item.unexcusedCount}</Text>
                        {' / '}
                        {item.threshold} buổi cho phép
                    </Text>
                    <Text style={styles.absentSub}>
                        Tổng {item.totalSessions} buổi · có mặt {item.presentCount} · trễ{' '}
                        {item.lateCount} · có phép {item.excusedCount}
                    </Text>
                    {overBy > 0 ? (
                        <Text style={styles.absentWarn}>Vượt ngưỡng {overBy} buổi</Text>
                    ) : null}
                </View>

                <Text style={styles.proposedText}>
                    Đề nghị bởi {nameOf(item.proposedBy) || 'giảng viên'} ·{' '}
                    {formatDateTime(item.proposedAt)}
                </Text>
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader
                title="Duyệt cấm thi"
                subtitle={`${bans.length} đề nghị`}
                backFallback="/admin/dashboard"
                actions={[
                    {
                        icon: 'refresh-outline',
                        onPress: () => {
                            setRefreshing(true);
                            loadAll();
                        },
                    },
                ]}
            />

            {/* Tổng quan */}
            {overview && (
                <View style={styles.overviewRow}>
                    <View style={styles.overviewBox}>
                        <Text style={styles.overviewNumber}>{overview.pendingBans}</Text>
                        <Text style={styles.overviewLabel}>Chờ duyệt</Text>
                    </View>
                    <View style={styles.overviewBox}>
                        <Text style={[styles.overviewNumber, { color: '#a8071a' }]}>
                            {overview.approvedBans}
                        </Text>
                        <Text style={styles.overviewLabel}>Đã cấm thi</Text>
                    </View>
                    <View style={styles.overviewBox}>
                        <Text style={[styles.overviewNumber, { color: '#237804' }]}>
                            {overview.activeSessions}
                        </Text>
                        <Text style={styles.overviewLabel}>Phiên đang mở</Text>
                    </View>
                    <View style={styles.overviewBox}>
                        <Text style={[styles.overviewNumber, { color: '#5b6b85' }]}>
                            {overview.closedSessions}
                        </Text>
                        <Text style={styles.overviewLabel}>Buổi đã chốt</Text>
                    </View>
                </View>
            )}

            {/* Tab trạng thái */}
            <View style={styles.tabBar}>
                {TABS.map((t) => (
                    <TouchableOpacity
                        key={t.key}
                        style={[styles.tab, tab === t.key && styles.tabActive]}
                        onPress={() => setTab(t.key)}
                    >
                        <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
                            {t.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* Lọc học kỳ */}
            {allSemesters.length > 0 && (
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.semesterBar}
                    contentContainerStyle={styles.semesterBarContent}
                >
                    {allSemesters.map((s) => (
                        <TouchableOpacity
                            key={s}
                            style={[
                                styles.semesterChip,
                                filterSemester === s && styles.semesterChipActive,
                            ]}
                            onPress={() => setFilterSemester(s)}
                        >
                            <Text
                                style={[
                                    styles.semesterChipText,
                                    filterSemester === s && styles.semesterChipTextActive,
                                ]}
                            >
                                {s}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            )}

            {loading ? (
                <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color="#214D8A" />
                </View>
            ) : (
                <FlatList
                    data={bans}
                    keyExtractor={(item) => item._id}
                    renderItem={renderBan}
                    contentContainerStyle={styles.listContent}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => {
                                setRefreshing(true);
                                loadAll();
                            }}
                        />
                    }
                    ListHeaderComponent={
                        loadError ? (
                            <TouchableOpacity style={styles.errorBanner} onPress={loadAll}>
                                <Ionicons name="warning-outline" size={16} color="#ad6800" />
                                <Text style={styles.errorBannerText}>{loadError}</Text>
                            </TouchableOpacity>
                        ) : undefined
                    }
                    ListEmptyComponent={
                        <View style={styles.centerBox}>
                            <Ionicons
                                name={tab === 'pending' ? 'checkmark-done-circle-outline' : 'file-tray-outline'}
                                size={52}
                                color="#ccc"
                            />
                            <Text style={styles.emptyText}>
                                {tab === 'pending'
                                    ? 'Không có đề nghị nào chờ duyệt'
                                    : 'Chưa có đề nghị nào ở mục này'}
                            </Text>
                        </View>
                    }
                />
            )}

            {/* Modal chi tiết + duyệt */}
            <Modal
                visible={!!detail}
                transparent
                animationType="slide"
                onRequestClose={() => setDetail(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHandle} />

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <Text style={styles.modalTitle}>
                                {nameOf(detail?.studentId) || 'Sinh viên'}
                            </Text>
                            <Text style={styles.modalSubtitle}>
                                {typeof detail?.studentId === 'object'
                                    ? detail.studentId.studentId
                                    : ''}
                                {detail?.targetClass ? ` · Lớp ${detail.targetClass}` : ''}
                            </Text>

                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Môn học</Text>
                                <Text style={styles.detailValue}>
                                    {typeof detail?.courseId === 'object'
                                        ? `${detail.courseId.courseCode || ''} ${detail.courseId.courseName || ''}`.trim()
                                        : ''}
                                </Text>
                            </View>

                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Loại lớp</Text>
                                <Text style={styles.detailValue}>
                                    {TYPE_LABEL[detail?.scheduleType || 'theory']}
                                </Text>
                            </View>

                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Học kỳ</Text>
                                <Text style={styles.detailValue}>{detail?.semester}</Text>
                            </View>

                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Tổng số buổi</Text>
                                <Text style={styles.detailValue}>{detail?.totalSessions}</Text>
                            </View>

                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Có mặt</Text>
                                <Text style={styles.detailValue}>
                                    {detail?.presentCount} (trễ {detail?.lateCount})
                                </Text>
                            </View>

                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Vắng có phép</Text>
                                <Text style={styles.detailValue}>
                                    {detail?.excusedCount} — không tính cấm thi
                                </Text>
                            </View>

                            <View style={styles.detailRowHighlight}>
                                <Text style={styles.detailLabel}>Vắng không phép</Text>
                                <Text style={[styles.detailValue, styles.detailValueDanger]}>
                                    {detail?.unexcusedCount} / {detail?.threshold} cho phép
                                </Text>
                            </View>

                            {detail?.reason ? (
                                <View style={styles.reasonBox}>
                                    <Text style={styles.reasonLabel}>Lý do giảng viên nêu</Text>
                                    <Text style={styles.reasonText}>{detail.reason}</Text>
                                </View>
                            ) : null}

                            <Text style={styles.proposedText}>
                                Đề nghị bởi {nameOf(detail?.proposedBy) || 'giảng viên'} ·{' '}
                                {formatDateTime(detail?.proposedAt)}
                            </Text>

                            {detail?.status === 'pending' ? (
                                <>
                                    <Text style={styles.noteLabel}>Ghi chú của quản trị viên</Text>
                                    <TextInput
                                        style={styles.noteInput}
                                        value={reviewNote}
                                        onChangeText={setReviewNote}
                                        placeholder="VD: Sinh viên đã nộp đơn xin phép bổ sung"
                                        placeholderTextColor="#999"
                                        multiline
                                    />

                                    <TouchableOpacity
                                        style={[styles.banButton, submitting && styles.buttonDisabled]}
                                        onPress={() => handleReview('approved')}
                                        disabled={submitting}
                                    >
                                        {submitting ? (
                                            <ActivityIndicator color="#fff" />
                                        ) : (
                                            <>
                                                <Ionicons name="close-circle-outline" size={19} color="#fff" />
                                                <Text style={styles.banButtonText}>Duyệt cấm thi</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[styles.rejectButton, submitting && styles.buttonDisabled]}
                                        onPress={() => handleReview('rejected')}
                                        disabled={submitting}
                                    >
                                        <Ionicons name="checkmark-circle-outline" size={19} color="#237804" />
                                        <Text style={styles.rejectButtonText}>
                                            Từ chối — cho phép thi
                                        </Text>
                                    </TouchableOpacity>
                                </>
                            ) : (
                                <View style={styles.reviewedBox}>
                                    <Text style={styles.reviewedLabel}>
                                        {STATUS_META[detail?.status || 'pending'].label} bởi{' '}
                                        {nameOf(detail?.reviewedBy) || 'quản trị viên'}
                                    </Text>
                                    <Text style={styles.reviewedTime}>
                                        {formatDateTime(detail?.reviewedAt)}
                                    </Text>
                                    {detail?.reviewNote ? (
                                        <Text style={styles.reviewedNote}>{detail.reviewNote}</Text>
                                    ) : null}
                                </View>
                            )}

                            <TouchableOpacity
                                style={styles.cancelButton}
                                onPress={() => setDetail(null)}
                            >
                                <Text style={styles.cancelButtonText}>Đóng</Text>
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}