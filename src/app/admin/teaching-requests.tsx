// app/admin/teaching-requests.tsx — Duyệt đề nghị xin nghỉ / đổi lịch dạy
//
// Duyệt đổi lịch mà máy chủ báo trùng (lịch đã thay đổi từ lúc giảng viên
// gửi) thì mở hộp đổi phòng ngay, khỏi phải từ chối rồi bắt gửi lại.

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_teaching_request';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import {
    requestJSON,
    slotText,
    STATUS_UI,
    timeAgo,
    TYPE_UI,
    type RequestStatus,
    type TeachingRequest,
} from '../../utils/requestUi';

type Filter = RequestStatus | 'all';

const FILTERS: { key: Filter; label: string }[] = [
    { key: 'pending', label: 'Chờ duyệt' },
    { key: 'approved', label: 'Đã duyệt' },
    { key: 'rejected', label: 'Từ chối' },
    { key: 'all', label: 'Tất cả' },
];

const lecturerName = (r: TeachingRequest) =>
    typeof r.lecturerId === 'object' && r.lecturerId ? r.lecturerId.fullName || '' : '';

export default function TeachingRequestsAdminScreen() {
    const { token } = useAuth();

    const [filter, setFilter] = useState<Filter>('pending');
    const [items, setItems] = useState<TeachingRequest[]>([]);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);

    // Hộp từ chối
    const [rejecting, setRejecting] = useState<TeachingRequest | null>(null);
    const [note, setNote] = useState('');

    // Hộp đổi phòng khi duyệt bị trùng
    const [roomFix, setRoomFix] = useState<{ req: TeachingRequest; conflicts: string[] } | null>(null);
    const [room, setRoom] = useState('');

    const headers = useMemo(
        () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
        [token]
    );

    const load = useCallback(async () => {
        if (!token) return;
        try {
            const body = await requestJSON(`${API_URL}/teaching-requests?status=${filter}`, { headers });
            setItems(body.data || []);
            setCounts(body.counts || {});
        } catch (e: any) {
            notify('Không tải được', e.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token, headers, filter]);

    useEffect(() => {
        setLoading(true);
        load();
    }, [load]);

    // ---------- Duyệt ----------

    const approve = async (r: TeachingRequest, overrideRoom?: string) => {
        if (!overrideRoom) {
            const what =
                r.type === 'leave'
                    ? `Buổi ${slotText(r.original)} sẽ bị HUỶ khỏi lịch lớp ${r.original.targetClass}.`
                    : `Buổi học sẽ chuyển sang ${slotText(r.proposed)}.`;
            const ok = await confirmAction('Duyệt đề nghị', what, 'Duyệt');
            if (!ok) return;
        }

        setBusyId(r._id);
        try {
            const body = await requestJSON(`${API_URL}/teaching-requests/${r._id}/approve`, {
                method: 'PATCH',
                headers,
                body: JSON.stringify(overrideRoom ? { room: overrideRoom } : {}),
            });
            setRoomFix(null);
            notify('Đã duyệt', body.message);
            load();
        } catch (e: any) {
            if (e.status === 409 && r.type === 'reschedule') {
                // Trùng lịch — mở hộp đổi phòng, giữ nguyên đề nghị ở trạng thái chờ
                setRoom(overrideRoom || r.proposed?.room || '');
                setRoomFix({ req: r, conflicts: e.conflicts || [] });
            } else {
                notify('Không duyệt được', e.message);
            }
        } finally {
            setBusyId(null);
        }
    };

    // ---------- Từ chối ----------

    const submitReject = async () => {
        if (!rejecting) return;
        if (note.trim().length < 3) return notify('Thiếu lý do', 'Ghi lý do để giảng viên biết.');
        setBusyId(rejecting._id);
        try {
            await requestJSON(`${API_URL}/teaching-requests/${rejecting._id}/reject`, {
                method: 'PATCH',
                headers,
                body: JSON.stringify({ note: note.trim() }),
            });
            setRejecting(null);
            setNote('');
            load();
        } catch (e: any) {
            notify('Không từ chối được', e.message);
        } finally {
            setBusyId(null);
        }
    };

    // ---------- Render ----------

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader
                    title="Đề nghị nghỉ / đổi lịch"
                    subtitle={counts.pending ? `${counts.pending} đề nghị đang chờ` : undefined}
                    backFallback="/admin/dashboard"
                    actions={[{ icon: 'refresh-outline', onPress: () => { setRefreshing(true); load(); } }]}
                />

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.filterBar}
                    contentContainerStyle={styles.filterRow}
                >
                    {FILTERS.map((f) => {
                        const on = filter === f.key;
                        const n = f.key === 'all' ? undefined : counts[f.key];
                        return (
                            <TouchableOpacity
                                key={f.key}
                                style={[styles.filterChip, on && styles.filterChipOn]}
                                onPress={() => setFilter(f.key)}
                            >
                                <Text style={[styles.filterText, on && styles.filterTextOn]}>{f.label}</Text>
                                {n ? (
                                    <View style={[styles.countBadge, f.key === 'pending' && styles.countBadgeHot]}>
                                        <Text style={styles.countText}>{n}</Text>
                                    </View>
                                ) : null}
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : (
                    <ScrollView
                        contentContainerStyle={styles.content}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
                        }
                    >
                        {items.length === 0 ? (
                            <View style={styles.empty}>
                                <Ionicons name="checkmark-done-circle-outline" size={52} color="#c3d0e4" />
                                <Text style={styles.emptyText}>
                                    {filter === 'pending' ? 'Không còn đề nghị nào chờ duyệt' : 'Không có đề nghị nào'}
                                </Text>
                            </View>
                        ) : (
                            items.map((r) => {
                                const st = STATUS_UI[r.status];
                                const tp = TYPE_UI[r.type];
                                const busy = busyId === r._id;
                                const after = r.final || r.proposed;
                                return (
                                    <View key={r._id} style={styles.reqCard}>
                                        <View style={styles.reqTop}>
                                            <View style={styles.typeChip}>
                                                <Ionicons name={tp.icon} size={13} color={tp.color} />
                                                <Text style={[styles.typeChipText, { color: tp.color }]}>{tp.label}</Text>
                                            </View>
                                            <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                                                <Ionicons name={st.icon} size={12} color={st.color} />
                                                <Text style={[styles.statusText, { color: st.color }]}>{st.label}</Text>
                                            </View>
                                        </View>

                                        <Text style={styles.lecturer}>{lecturerName(r) || 'Giảng viên'}</Text>
                                        <Text style={styles.reqCourse} numberOfLines={1}>
                                            {r.original.courseName} · Lớp {r.original.targetClass}
                                            {r.original.targetGroup && r.original.targetGroup !== 'all'
                                                ? ` · Nhóm ${r.original.targetGroup}`
                                                : ''}
                                        </Text>

                                        <Text
                                            style={[
                                                styles.slotLine,
                                                r.type === 'leave' && r.status === 'approved' && styles.strike,
                                            ]}
                                        >
                                            {slotText(r.original)}
                                        </Text>
                                        {r.type === 'reschedule' && after ? (
                                            <View style={styles.arrowRow}>
                                                <Ionicons name="arrow-forward" size={13} color="#214D8A" />
                                                <Text style={styles.slotNew}>{slotText(after)}</Text>
                                            </View>
                                        ) : null}

                                        <Text style={styles.reason}>“{r.reason}”</Text>

                                        {r.reviewNote ? (
                                            <View style={styles.noteBox}>
                                                <Text style={styles.noteLabel}>{r.reviewedBy?.fullName || 'Admin'}:</Text>
                                                <Text style={styles.noteText}>{r.reviewNote}</Text>
                                            </View>
                                        ) : null}

                                        <View style={styles.reqFoot}>
                                            <Text style={styles.time}>Gửi {timeAgo(r.createdAt)}</Text>
                                        </View>

                                        {r.status === 'pending' ? (
                                            <View style={styles.actionRow}>
                                                <TouchableOpacity
                                                    style={[styles.rejectBtn, busy && { opacity: 0.5 }]}
                                                    disabled={busy}
                                                    onPress={() => {
                                                        setNote('');
                                                        setRejecting(r);
                                                    }}
                                                >
                                                    <Ionicons name="close" size={16} color="#a8071a" />
                                                    <Text style={styles.rejectText}>Từ chối</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    style={[styles.approveBtn, busy && { opacity: 0.5 }]}
                                                    disabled={busy}
                                                    onPress={() => approve(r)}
                                                >
                                                    {busy ? (
                                                        <ActivityIndicator color="#fff" size="small" />
                                                    ) : (
                                                        <Ionicons name="checkmark" size={16} color="#fff" />
                                                    )}
                                                    <Text style={styles.approveText}>Duyệt</Text>
                                                </TouchableOpacity>
                                            </View>
                                        ) : null}
                                    </View>
                                );
                            })
                        )}
                    </ScrollView>
                )}

                {/* ================= HỘP TỪ CHỐI ================= */}
                <Modal visible={!!rejecting} transparent animationType="fade" onRequestClose={() => setRejecting(null)}>
                    <KeyboardAvoidingView
                        style={styles.dialogOverlay}
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    >
                        <View style={styles.dialog}>
                            <Text style={styles.dialogTitle}>Từ chối đề nghị</Text>
                            <Text style={styles.dialogSub}>
                                {rejecting ? `${lecturerName(rejecting)} · ${slotText(rejecting.original)}` : ''}
                            </Text>
                            <TextInput
                                style={[styles.input, styles.textArea]}
                                value={note}
                                onChangeText={setNote}
                                placeholder="Lý do từ chối (giảng viên sẽ thấy)"
                                placeholderTextColor="#b0b8c6"
                                multiline
                                autoFocus
                                maxLength={500}
                            />
                            <View style={styles.dialogButtons}>
                                <TouchableOpacity style={styles.dialogCancel} onPress={() => setRejecting(null)}>
                                    <Text style={styles.dialogCancelText}>Huỷ</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.dialogDanger} onPress={submitReject}>
                                    <Text style={styles.dialogOkText}>Từ chối</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>

                {/* ================= HỘP ĐỔI PHÒNG KHI TRÙNG ================= */}
                <Modal visible={!!roomFix} transparent animationType="fade" onRequestClose={() => setRoomFix(null)}>
                    <KeyboardAvoidingView
                        style={styles.dialogOverlay}
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    >
                        <View style={styles.dialog}>
                            <Text style={styles.dialogTitle}>Lịch mới đang bị trùng</Text>
                            <Text style={styles.dialogSub}>
                                Lịch đã thay đổi kể từ lúc giảng viên gửi. Đổi sang phòng khác rồi duyệt, hoặc
                                từ chối để giảng viên chọn lịch khác.
                            </Text>
                            <View style={styles.conflictBox}>
                                {(roomFix?.conflicts || []).map((c, i) => (
                                    <Text key={i} style={styles.conflictLine}>• {c}</Text>
                                ))}
                            </View>
                            <Text style={styles.label}>Phòng mới</Text>
                            <TextInput
                                style={styles.input}
                                value={room}
                                onChangeText={setRoom}
                                autoCapitalize="characters"
                                placeholder="VD: P303"
                                placeholderTextColor="#b0b8c6"
                            />
                            <Text style={styles.hint}>
                                Đổi phòng chỉ gỡ được trùng phòng. Trùng giảng viên hoặc trùng lớp thì phải từ chối.
                            </Text>
                            <View style={styles.dialogButtons}>
                                <TouchableOpacity style={styles.dialogCancel} onPress={() => setRoomFix(null)}>
                                    <Text style={styles.dialogCancelText}>Đóng</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.dialogOk}
                                    onPress={() => roomFix && room.trim() && approve(roomFix.req, room.trim())}
                                    disabled={!!busyId}
                                >
                                    {busyId ? (
                                        <ActivityIndicator color="#fff" size="small" />
                                    ) : (
                                        <Text style={styles.dialogOkText}>Duyệt với phòng này</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </KeyboardAvoidingView>
                </Modal>
            </View>
        </SafeAreaView>
    );
}