// app/lecturer/LE_AttendanceScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_lecturer_attendance';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { formatPeriodRange } from '../../constants/periods';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';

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
    specificDate: string;
    startPeriod: number;
    endPeriod: number;
    type: string;
    semester: string;
}

interface Session {
    _id: string;
    scheduleId: string;
    targetClass: string;
    specificDate: string;
    startPeriod: number;
    endPeriod: number;
    status: 'active' | 'closed';
    allowLateMinutes: number;
    codeRotateSeconds: number;
    expectedStudents: number;
}

interface RosterRow {
    _id: string;
    fullName: string;
    studentId?: string;
    status: 'present' | 'late' | 'excused' | 'absent';
    method: string | null;
    checkedAt: string | null;
    note: string;
}

interface Counts {
    present: number;
    late: number;
    excused: number;
    absent: number;
    total: number;
}

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
    present: { label: 'Có mặt', color: '#237804', bg: '#dff0d8' },
    late: { label: 'Đi trễ', color: '#ad6800', bg: '#fff3cd' },
    excused: { label: 'Có phép', color: '#0958d9', bg: '#e6f4ff' },
    absent: { label: 'Vắng', color: '#a8071a', bg: '#fde2e2' },
};

const todayString = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
    ).padStart(2, '0')}`;
};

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

export default function LE_AttendanceScreen() {
    const { token } = useAuth();

    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');

    // Phiên đang mở
    const [session, setSession] = useState<Session | null>(null);
    const [roster, setRoster] = useState<RosterRow[]>([]);
    const [counts, setCounts] = useState<Counts | null>(null);
    const [opening, setOpening] = useState(false);

    // Mã điểm danh
    const [code, setCode] = useState('');
    const [qrPayload, setQrPayload] = useState('');
    const [secondsLeft, setSecondsLeft] = useState(0);

    // Sửa tay
    const [editing, setEditing] = useState<RosterRow | null>(null);
    const [editNote, setEditNote] = useState('');
    const [savingEdit, setSavingEdit] = useState(false);

    const codeTimer = useRef<any>(null);
    const rosterTimer = useRef<any>(null);

    const authHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
    };

    // ---------- Danh sách buổi dạy hôm nay ----------

    const loadTodaySchedules = useCallback(async () => {
        if (!token) {
            setLoading(false);
            return;
        }
        try {
            const today = todayString();
            const body = await requestJSON(
                `${API_URL}/lecturer/my-schedule?from=${today}&to=${today}`,
                { headers: authHeaders }
            );
            const list: Schedule[] = (body?.data || []).filter(
                (s: any) => s.type !== 'exam' && s.myRole !== 'invigilate'
            );
            setSchedules(list);
            setLoadError('');
        } catch (err: any) {
            setLoadError(err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token]);

    useEffect(() => {
        loadTodaySchedules();
    }, [loadTodaySchedules]);

    // ---------- Mã điểm danh: gọi lại theo nhịp server đặt ----------

    const fetchCode = useCallback(
        async (sessionId: string) => {
            try {
                const body = await requestJSON(
                    `${API_URL}/attendance/sessions/${sessionId}/code`,
                    { headers: authHeaders }
                );
                setCode(body.data.code);
                setQrPayload(body.data.qrPayload);

                const ms = new Date(body.data.expiresAt).getTime() - Date.now();
                setSecondsLeft(Math.max(0, Math.round(ms / 1000)));
            } catch {
                // Mất mạng chốc lát thì giữ mã cũ, lần sau lấy lại
            }
        },
        [token]
    );

    const fetchRoster = useCallback(
        async (sessionId: string) => {
            try {
                const body = await requestJSON(`${API_URL}/attendance/sessions/${sessionId}`, {
                    headers: authHeaders,
                });
                setRoster(body.data.roster || []);
                setCounts(body.data.counts || null);
            } catch {
                // giữ danh sách cũ
            }
        },
        [token]
    );

    // Hẹn giờ: xin mã mới khi hết hạn, và làm tươi danh sách mỗi 8 giây
    useEffect(() => {
        if (!session || session.status !== 'active') return;

        fetchCode(session._id);
        fetchRoster(session._id);

        codeTimer.current = setInterval(() => {
            setSecondsLeft((s) => {
                if (s <= 1) {
                    fetchCode(session._id);
                    return session.codeRotateSeconds || 45;
                }
                return s - 1;
            });
        }, 1000);

        rosterTimer.current = setInterval(() => fetchRoster(session._id), 8000);

        return () => {
            clearInterval(codeTimer.current);
            clearInterval(rosterTimer.current);
        };
    }, [session, fetchCode, fetchRoster]);

    // ---------- Hành động ----------

    const handleOpen = async (schedule: Schedule) => {
        if (opening) return;
        setOpening(true);
        try {
            const body = await requestJSON(`${API_URL}/attendance/sessions`, {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({ scheduleId: schedule._id }),
            });
            setSession(body.data);
        } catch (err: any) {
            await notify('Không mở được phiên', err.message);
        } finally {
            setOpening(false);
        }
    };

    const handleClose = async () => {
        if (!session) return;

        const absent = counts?.absent ?? 0;
        const ok = await confirmAction(
            'Đóng phiên điểm danh',
            absent > 0
                ? `Còn ${absent} sinh viên chưa điểm danh và sẽ bị tính vắng. Đóng phiên?`
                : 'Đóng phiên điểm danh này?',
            'Đóng phiên',
            'Chưa đóng'
        );
        if (!ok) return;

        try {
            await requestJSON(`${API_URL}/attendance/sessions/${session._id}/close`, {
                method: 'PUT',
                headers: authHeaders,
            });
            clearInterval(codeTimer.current);
            clearInterval(rosterTimer.current);
            setSession(null);
            setRoster([]);
            setCounts(null);
            setCode('');
            await notify('Đã đóng', 'Phiên điểm danh đã được chốt');
            loadTodaySchedules();
        } catch (err: any) {
            await notify('Lỗi', err.message);
        }
    };

    const saveManual = async (status: string) => {
        if (!session || !editing || savingEdit) return;
        setSavingEdit(true);
        try {
            await requestJSON(`${API_URL}/attendance/sessions/${session._id}/manual`, {
                method: 'PUT',
                headers: authHeaders,
                body: JSON.stringify({
                    studentId: editing._id,
                    status,
                    note: editNote.trim(),
                }),
            });
            setEditing(null);
            setEditNote('');
            fetchRoster(session._id);
        } catch (err: any) {
            await notify('Không lưu được', err.message);
        } finally {
            setSavingEdit(false);
        }
    };

    // ---------- Render ----------

    const renderScheduleCard = ({ item }: { item: Schedule }) => (
        <View style={styles.scheduleCard}>
            <Text style={styles.scheduleCourse} numberOfLines={2}>
                {item.courseId?.courseName || 'Môn học'}
            </Text>
            <Text style={styles.scheduleMeta}>
                Lớp {item.targetClass} · Phòng {item.room}
            </Text>
            <Text style={styles.scheduleMeta}>
                {formatPeriodRange(item.startPeriod, item.endPeriod)}
                {item.type === 'practice' ? ' · Thực hành' : ' · Lý thuyết'}
            </Text>

            <TouchableOpacity
                style={styles.openButton}
                onPress={() => handleOpen(item)}
                disabled={opening}
            >
                <Ionicons name="qr-code-outline" size={18} color="#fff" />
                <Text style={styles.openButtonText}>Mở điểm danh</Text>
            </TouchableOpacity>
        </View>
    );

    const renderRosterRow = ({ item }: { item: RosterRow }) => {
        const meta = STATUS_META[item.status];
        return (
            <TouchableOpacity
                style={styles.rosterRow}
                onPress={() => {
                    setEditing(item);
                    setEditNote(item.note || '');
                }}
            >
                <View style={{ flex: 1 }}>
                    <Text style={styles.rosterName} numberOfLines={1}>
                        {item.fullName}
                    </Text>
                    <Text style={styles.rosterCode}>
                        {item.studentId || ''}
                        {item.method === 'manual' ? ' · sửa tay' : ''}
                    </Text>
                </View>
                <View style={[styles.statusChip, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.statusChipText, { color: meta.color }]}>
                        {meta.label}
                    </Text>
                </View>
            </TouchableOpacity>
        );
    };

    // ===== Chưa mở phiên: chọn buổi dạy =====
    if (!session) {
        return (
            <SafeAreaView style={styles.safeContainer} edges={['top']}>
                <AppHeader
                    title="Điểm danh"
                    subtitle="Buổi dạy hôm nay"
                    backFallback="/lecturer/dashboard"
                    actions={[{ icon: 'refresh-outline', onPress: loadTodaySchedules }]}
                />

                {loading ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : (
                    <FlatList
                        data={schedules}
                        keyExtractor={(item) => item._id}
                        renderItem={renderScheduleCard}
                        contentContainerStyle={styles.listContent}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={() => {
                                    setRefreshing(true);
                                    loadTodaySchedules();
                                }}
                            />
                        }
                        ListHeaderComponent={
                            loadError ? (
                                <TouchableOpacity
                                    style={styles.errorBanner}
                                    onPress={loadTodaySchedules}
                                >
                                    <Ionicons name="warning-outline" size={16} color="#ad6800" />
                                    <Text style={styles.errorBannerText}>{loadError}</Text>
                                </TouchableOpacity>
                            ) : undefined
                        }
                        ListEmptyComponent={
                            <View style={styles.centerBox}>
                                <Ionicons name="cafe-outline" size={52} color="#ccc" />
                                <Text style={styles.emptyText}>
                                    Hôm nay bạn không có buổi dạy nào
                                </Text>
                                <Text style={styles.emptySubText}>
                                    Điểm danh chỉ mở được vào ngày có lịch dạy
                                </Text>
                            </View>
                        }
                    />
                )}
            </SafeAreaView>
        );
    }

    // ===== Đang mở phiên =====
    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader
                title="Đang điểm danh"
                subtitle={`Lớp ${session.targetClass}`}
                onBack={handleClose}
                actions={[
                    { icon: 'refresh-outline', onPress: () => fetchRoster(session._id) },
                ]}
            />

            <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 24 }}>
                {/* Mã QR + mã số */}
                <View style={styles.codeCard}>
                    {qrPayload ? (
                        <View style={styles.qrWrap}>
                            <QRCode value={qrPayload} size={168} backgroundColor="#fff" />
                        </View>
                    ) : (
                        <ActivityIndicator color="#214D8A" />
                    )}

                    <Text style={styles.codeLabel}>Mã điểm danh</Text>
                    <Text style={styles.codeValue}>{code || '······'}</Text>

                    <View style={styles.countdownRow}>
                        <Ionicons name="time-outline" size={14} color="#8a94a6" />
                        <Text style={styles.countdownText}>
                            Mã đổi sau {secondsLeft}s
                        </Text>
                    </View>

                    <Text style={styles.codeHint}>
                        Sinh viên quét mã hoặc nhập {code ? `“${code}”` : 'mã'} trong app
                    </Text>
                </View>

                {/* Thống kê nhanh */}
                {counts && (
                    <View style={styles.countsRow}>
                        {(['present', 'late', 'excused', 'absent'] as const).map((k) => (
                            <View key={k} style={styles.countBox}>
                                <Text style={[styles.countNumber, { color: STATUS_META[k].color }]}>
                                    {counts[k]}
                                </Text>
                                <Text style={styles.countLabel}>{STATUS_META[k].label}</Text>
                            </View>
                        ))}
                    </View>
                )}

                {/* Danh sách lớp */}
                <View style={styles.rosterSection}>
                    <Text style={styles.sectionTitle}>
                        Danh sách lớp ({counts?.total ?? roster.length})
                    </Text>
                    <Text style={styles.sectionHint}>Chạm vào một dòng để sửa tay</Text>

                    {roster.map((item) => (
                        <View key={item._id}>{renderRosterRow({ item })}</View>
                    ))}
                </View>

                <TouchableOpacity style={styles.closeSessionButton} onPress={handleClose}>
                    <Ionicons name="stop-circle-outline" size={20} color="#fff" />
                    <Text style={styles.closeSessionText}>Đóng phiên điểm danh</Text>
                </TouchableOpacity>
            </ScrollView>

            {/* Modal sửa tay */}
            <Modal
                visible={!!editing}
                transparent
                animationType="slide"
                onRequestClose={() => setEditing(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHandle} />

                        <Text style={styles.modalTitle}>{editing?.fullName}</Text>
                        <Text style={styles.modalSubtitle}>
                            {editing?.studentId} · Chọn trạng thái
                        </Text>

                        <TextInput
                            style={styles.noteInput}
                            value={editNote}
                            onChangeText={setEditNote}
                            placeholder="Ghi chú (lý do nghỉ phép...)"
                            placeholderTextColor="#999"
                            multiline
                        />

                        {(['present', 'late', 'excused', 'absent'] as const).map((k) => (
                            <TouchableOpacity
                                key={k}
                                style={[styles.statusOption, { backgroundColor: STATUS_META[k].bg }]}
                                onPress={() => saveManual(k)}
                                disabled={savingEdit}
                            >
                                <Text
                                    style={[styles.statusOptionText, { color: STATUS_META[k].color }]}
                                >
                                    {STATUS_META[k].label}
                                </Text>
                                {editing?.status === k && (
                                    <Ionicons
                                        name="checkmark-circle"
                                        size={18}
                                        color={STATUS_META[k].color}
                                    />
                                )}
                            </TouchableOpacity>
                        ))}

                        <TouchableOpacity
                            style={styles.cancelButton}
                            onPress={() => setEditing(null)}
                        >
                            <Text style={styles.cancelButtonText}>Hủy</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}