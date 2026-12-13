// app/lecturer/LE_TeachingRequestScreen.tsx — Xin nghỉ / đổi lịch dạy
//
// Hai tab: chọn buổi dạy sắp tới để gửi đề nghị, và theo dõi đề nghị đã gửi.
// Chọn ngày bằng dải ngày cuộn ngang thay vì lịch bật lên: chạy giống hệt
// trên web và điện thoại, không cần thư viện chọn ngày.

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
import { formatPeriodRange, MAX_PERIOD, PERIODS } from '../../constants/periods';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import {
    nextDays,
    requestJSON,
    shortDay,
    slotText,
    STATUS_UI,
    timeAgo,
    TYPE_UI,
    type RequestType,
    type TeachingRequest,
} from '../../utils/requestUi';

interface Session {
    _id: string;
    courseCode: string;
    courseName: string;
    specificDate: string;
    startPeriod: number;
    endPeriod: number;
    room: string;
    targetClass: string;
    targetGroup?: string;
    type: string;
    pendingType: RequestType | null;
}

const DAY_CHOICES = 42; // 6 tuần tới

export default function LETeachingRequestScreen() {
    const { token } = useAuth();

    const [tab, setTab] = useState<'new' | 'mine'>('new');
    const [sessions, setSessions] = useState<Session[]>([]);
    const [requests, setRequests] = useState<TeachingRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // ---- Form ----
    const [picked, setPicked] = useState<Session | null>(null);
    const [type, setType] = useState<RequestType>('leave');
    const [reason, setReason] = useState('');
    const [newDay, setNewDay] = useState('');
    const [newStart, setNewStart] = useState(1);
    const [length, setLength] = useState(3);
    const [newRoom, setNewRoom] = useState('');
    const [conflicts, setConflicts] = useState<string[]>([]);
    const [sending, setSending] = useState(false);

    const headers = useMemo(
        () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
        [token]
    );
    const days = useMemo(() => nextDays(DAY_CHOICES), []);

    // ---------- Tải ----------

    const load = useCallback(async () => {
        if (!token) return;
        const [s, r] = await Promise.allSettled([
            requestJSON(`${API_URL}/teaching-requests/my-sessions`, { headers }),
            requestJSON(`${API_URL}/teaching-requests/mine`, { headers }),
        ]);
        if (s.status === 'fulfilled') setSessions(s.value.data || []);
        if (r.status === 'fulfilled') setRequests(r.value.data || []);
        if (s.status === 'rejected') console.warn('[Request] lịch dạy lỗi:', s.reason?.message);
        setLoading(false);
        setRefreshing(false);
    }, [token, headers]);

    useEffect(() => {
        load();
    }, [load]);

    // Gom buổi dạy theo ngày
    const byDay = useMemo(() => {
        const map = new Map<string, Session[]>();
        for (const s of sessions) {
            if (!map.has(s.specificDate)) map.set(s.specificDate, []);
            map.get(s.specificDate)!.push(s);
        }
        return [...map.entries()];
    }, [sessions]);

    const pendingCount = requests.filter((r) => r.status === 'pending').length;

    // ---------- Form ----------

    const openForm = (s: Session) => {
        setPicked(s);
        setType('leave');
        setReason('');
        setNewDay(s.specificDate);
        setNewStart(s.startPeriod || 1);
        setLength(Math.max(1, (s.endPeriod || 1) - (s.startPeriod || 1) + 1));
        setNewRoom(s.room || '');
        setConflicts([]);
    };

    const closeForm = () => {
        setPicked(null);
        setConflicts([]);
    };

    const newEnd = Math.min(MAX_PERIOD, newStart + length - 1);
    // Không cho khoảng tiết vượt quá tiết cuối
    const maxStart = MAX_PERIOD - length + 1;

    const submit = async () => {
        if (!picked) return;
        if (reason.trim().length < 5) {
            return notify('Thiếu lý do', 'Vui lòng nêu lý do (ít nhất 5 ký tự).');
        }
        if (type === 'reschedule' && !newRoom.trim()) {
            return notify('Thiếu phòng', 'Nhập phòng học cho buổi mới.');
        }

        setSending(true);
        setConflicts([]);
        try {
            await requestJSON(`${API_URL}/teaching-requests`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    scheduleId: picked._id,
                    type,
                    reason: reason.trim(),
                    proposed:
                        type === 'reschedule'
                            ? {
                                specificDate: newDay,
                                startPeriod: newStart,
                                endPeriod: newEnd,
                                room: newRoom.trim(),
                            }
                            : undefined,
                }),
            });
            closeForm();
            await notify('Đã gửi', 'Đề nghị đang chờ phòng đào tạo duyệt.');
            setTab('mine');
            load();
        } catch (e: any) {
            if (e.status === 409 && e.conflicts?.length) {
                // Trùng lịch: hiện ngay trong form để sửa, không đóng form
                setConflicts(e.conflicts);
            } else {
                await notify('Không gửi được', e.message);
            }
        } finally {
            setSending(false);
        }
    };

    const cancel = async (r: TeachingRequest) => {
        const ok = await confirmAction('Huỷ đề nghị', 'Rút lại đề nghị này?', 'Huỷ đề nghị', 'Không');
        if (!ok) return;
        try {
            await requestJSON(`${API_URL}/teaching-requests/${r._id}/cancel`, {
                method: 'PATCH',
                headers,
            });
            load();
        } catch (e: any) {
            notify('Không huỷ được', e.message);
        }
    };

    // ---------- Render ----------

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader title="Xin nghỉ / đổi lịch" backFallback="/lecturer/dashboard" />

                <View style={styles.tabs}>
                    {(
                        [
                            ['new', 'Gửi đề nghị'],
                            ['mine', `Đã gửi${pendingCount ? ` (${pendingCount})` : ''}`],
                        ] as const
                    ).map(([key, label]) => (
                        <TouchableOpacity
                            key={key}
                            style={[styles.tab, tab === key && styles.tabActive]}
                            onPress={() => setTab(key)}
                        >
                            <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
                                {label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : (
                    <ScrollView
                        contentContainerStyle={styles.content}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={() => {
                                    setRefreshing(true);
                                    load();
                                }}
                            />
                        }
                    >
                        {tab === 'new' ? (
                            byDay.length === 0 ? (
                                <View style={styles.empty}>
                                    <Ionicons name="calendar-clear-outline" size={52} color="#c3d0e4" />
                                    <Text style={styles.emptyText}>
                                        Không có buổi dạy nào trong 60 ngày tới
                                    </Text>
                                </View>
                            ) : (
                                <>
                                    <Text style={styles.lead}>
                                        Chọn buổi dạy muốn xin nghỉ hoặc đổi sang lịch khác.
                                    </Text>
                                    {byDay.map(([day, list]) => (
                                        <View key={day}>
                                            <Text style={styles.dayTitle}>{shortDay(day)}</Text>
                                            {list.map((s) => {
                                                const locked = !!s.pendingType;
                                                return (
                                                    <TouchableOpacity
                                                        key={s._id}
                                                        style={[styles.sessionCard, locked && styles.sessionLocked]}
                                                        disabled={locked}
                                                        onPress={() => openForm(s)}
                                                        activeOpacity={0.75}
                                                    >
                                                        <View style={{ flex: 1 }}>
                                                            <Text style={styles.sessionName} numberOfLines={1}>
                                                                {s.courseName}
                                                            </Text>
                                                            <Text style={styles.sessionMeta}>
                                                                {formatPeriodRange(s.startPeriod, s.endPeriod)} · {s.room}
                                                            </Text>
                                                            <Text style={styles.sessionMeta}>
                                                                Lớp {s.targetClass}
                                                                {s.targetGroup && s.targetGroup !== 'all'
                                                                    ? ` · Nhóm ${s.targetGroup}`
                                                                    : ''}
                                                            </Text>
                                                        </View>
                                                        {locked ? (
                                                            <View style={styles.pendingPill}>
                                                                <Text style={styles.pendingPillText}>
                                                                    Đang chờ {TYPE_UI[s.pendingType!].label.toLowerCase()}
                                                                </Text>
                                                            </View>
                                                        ) : (
                                                            <Ionicons name="chevron-forward" size={18} color="#b0b8c6" />
                                                        )}
                                                    </TouchableOpacity>
                                                );
                                            })}
                                        </View>
                                    ))}
                                </>
                            )
                        ) : requests.length === 0 ? (
                            <View style={styles.empty}>
                                <Ionicons name="document-outline" size={52} color="#c3d0e4" />
                                <Text style={styles.emptyText}>Bạn chưa gửi đề nghị nào</Text>
                            </View>
                        ) : (
                            requests.map((r) => {
                                const st = STATUS_UI[r.status];
                                const tp = TYPE_UI[r.type];
                                const after = r.final || r.proposed;
                                return (
                                    <View key={r._id} style={styles.reqCard}>
                                        <View style={styles.reqTop}>
                                            <View style={styles.typeChip}>
                                                <Ionicons name={tp.icon} size={13} color={tp.color} />
                                                <Text style={[styles.typeChipText, { color: tp.color }]}>
                                                    {tp.label}
                                                </Text>
                                            </View>
                                            <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
                                                <Ionicons name={st.icon} size={12} color={st.color} />
                                                <Text style={[styles.statusText, { color: st.color }]}>
                                                    {st.label}
                                                </Text>
                                            </View>
                                        </View>

                                        <Text style={styles.reqCourse} numberOfLines={1}>
                                            {r.original.courseName} · {r.original.targetClass}
                                        </Text>

                                        <Text style={[styles.slotLine, r.type === 'leave' && r.status === 'approved' && styles.strike]}>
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
                                                <Text style={styles.noteLabel}>
                                                    {r.reviewedBy?.fullName || 'Phòng đào tạo'}:
                                                </Text>
                                                <Text style={styles.noteText}>{r.reviewNote}</Text>
                                            </View>
                                        ) : null}

                                        <View style={styles.reqFoot}>
                                            <Text style={styles.time}>Gửi {timeAgo(r.createdAt)}</Text>
                                            {r.status === 'pending' ? (
                                                <TouchableOpacity onPress={() => cancel(r)}>
                                                    <Text style={styles.cancelText}>Huỷ đề nghị</Text>
                                                </TouchableOpacity>
                                            ) : null}
                                        </View>
                                    </View>
                                );
                            })
                        )}
                    </ScrollView>
                )}

                {/* ================= FORM ================= */}
                <Modal visible={!!picked} transparent animationType="slide" onRequestClose={closeForm}>
                    <KeyboardAvoidingView
                        style={styles.modalOverlay}
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    >
                        <View style={styles.sheet}>
                            <View style={styles.sheetHead}>
                                <Text style={styles.sheetTitle}>Đề nghị cho buổi dạy</Text>
                                <TouchableOpacity onPress={closeForm} hitSlop={10}>
                                    <Ionicons name="close" size={22} color="#5b6b85" />
                                </TouchableOpacity>
                            </View>

                            {picked ? (
                                <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                                    <View style={styles.pickedBox}>
                                        <Text style={styles.pickedName}>{picked.courseName}</Text>
                                        <Text style={styles.pickedMeta}>
                                            Lớp {picked.targetClass} · {slotText(picked)}
                                        </Text>
                                    </View>

                                    <View style={styles.segment}>
                                        {(['leave', 'reschedule'] as const).map((t) => (
                                            <TouchableOpacity
                                                key={t}
                                                style={[styles.segBtn, type === t && styles.segBtnActive]}
                                                onPress={() => {
                                                    setType(t);
                                                    setConflicts([]);
                                                }}
                                            >
                                                <Ionicons
                                                    name={TYPE_UI[t].icon}
                                                    size={15}
                                                    color={type === t ? '#fff' : '#5b6b85'}
                                                />
                                                <Text style={[styles.segText, type === t && styles.segTextActive]}>
                                                    {TYPE_UI[t].label}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>

                                    {type === 'leave' ? (
                                        <Text style={styles.hint}>
                                            Được duyệt thì buổi này bị huỷ khỏi lịch và không tính vào số buổi
                                            điểm danh. Cần dạy bù thì chọn "Đổi lịch".
                                        </Text>
                                    ) : (
                                        <>
                                            <Text style={styles.label}>Ngày mới</Text>
                                            <ScrollView
                                                horizontal
                                                showsHorizontalScrollIndicator={false}
                                                contentContainerStyle={styles.chipRow}
                                            >
                                                {days.map((d) => {
                                                    const [dow, dm] = shortDay(d).split(', ');
                                                    const on = d === newDay;
                                                    return (
                                                        <TouchableOpacity
                                                            key={d}
                                                            style={[styles.dayChip, on && styles.chipOn, dow === 'CN' && !on && styles.sunday]}
                                                            onPress={() => {
                                                                setNewDay(d);
                                                                setConflicts([]);
                                                            }}
                                                        >
                                                            <Text style={[styles.dayDow, on && styles.chipTextOn]}>{dow}</Text>
                                                            <Text style={[styles.dayDm, on && styles.chipTextOn]}>{dm}</Text>
                                                        </TouchableOpacity>
                                                    );
                                                })}
                                            </ScrollView>

                                            <View style={styles.rowBetween}>
                                                <Text style={styles.label}>Tiết bắt đầu</Text>
                                                <View style={styles.stepper}>
                                                    <Text style={styles.stepperLabel}>Số tiết</Text>
                                                    <TouchableOpacity
                                                        style={styles.stepBtn}
                                                        onPress={() => setLength((n) => Math.max(1, n - 1))}
                                                    >
                                                        <Ionicons name="remove" size={16} color="#214D8A" />
                                                    </TouchableOpacity>
                                                    <Text style={styles.stepValue}>{length}</Text>
                                                    <TouchableOpacity
                                                        style={styles.stepBtn}
                                                        onPress={() => {
                                                            const n = Math.min(6, length + 1);
                                                            setLength(n);
                                                            if (newStart > MAX_PERIOD - n + 1) setNewStart(MAX_PERIOD - n + 1);
                                                        }}
                                                    >
                                                        <Ionicons name="add" size={16} color="#214D8A" />
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                            <View style={styles.periodGrid}>
                                                {PERIODS.map((p) => {
                                                    const inRange = p.period >= newStart && p.period <= newEnd;
                                                    const disabled = p.period > maxStart;
                                                    return (
                                                        <TouchableOpacity
                                                            key={p.period}
                                                            disabled={disabled}
                                                            style={[
                                                                styles.periodChip,
                                                                inRange && styles.periodInRange,
                                                                p.period === newStart && styles.chipOn,
                                                                disabled && !inRange && styles.periodDisabled,
                                                            ]}
                                                            onPress={() => {
                                                                setNewStart(p.period);
                                                                setConflicts([]);
                                                            }}
                                                        >
                                                            <Text
                                                                style={[
                                                                    styles.periodNum,
                                                                    (inRange || p.period === newStart) && styles.periodNumOn,
                                                                    p.period === newStart && styles.chipTextOn,
                                                                ]}
                                                            >
                                                                {p.period}
                                                            </Text>
                                                            <Text
                                                                style={[styles.periodTime, p.period === newStart && styles.chipTextOn]}
                                                            >
                                                                {p.start}
                                                            </Text>
                                                        </TouchableOpacity>
                                                    );
                                                })}
                                            </View>

                                            <Text style={styles.label}>Phòng</Text>
                                            <TextInput
                                                style={styles.input}
                                                value={newRoom}
                                                onChangeText={(v) => {
                                                    setNewRoom(v);
                                                    setConflicts([]);
                                                }}
                                                autoCapitalize="characters"
                                                placeholder="VD: P101"
                                                placeholderTextColor="#b0b8c6"
                                            />

                                            <View style={styles.previewBox}>
                                                <Ionicons name="arrow-forward-circle" size={16} color="#214D8A" />
                                                <Text style={styles.previewText}>
                                                    {slotText({
                                                        specificDate: newDay,
                                                        startPeriod: newStart,
                                                        endPeriod: newEnd,
                                                        room: newRoom.trim(),
                                                    })}
                                                </Text>
                                            </View>
                                        </>
                                    )}

                                    <Text style={styles.label}>Lý do *</Text>
                                    <TextInput
                                        style={[styles.input, styles.textArea]}
                                        value={reason}
                                        onChangeText={setReason}
                                        placeholder={type === 'leave' ? 'VD: Ốm, đi công tác, họp hội đồng...' : 'VD: Trùng lịch họp khoa, dạy bù vào...'}
                                        placeholderTextColor="#b0b8c6"
                                        multiline
                                        maxLength={500}
                                    />

                                    {conflicts.length > 0 ? (
                                        <View style={styles.conflictBox}>
                                            <Text style={styles.conflictTitle}>Lịch mới bị trùng:</Text>
                                            {conflicts.map((c, i) => (
                                                <Text key={i} style={styles.conflictLine}>• {c}</Text>
                                            ))}
                                            <Text style={styles.conflictHint}>Chọn ngày, tiết hoặc phòng khác.</Text>
                                        </View>
                                    ) : null}

                                    <TouchableOpacity
                                        style={[styles.submitBtn, sending && { opacity: 0.6 }]}
                                        onPress={submit}
                                        disabled={sending}
                                    >
                                        {sending ? (
                                            <ActivityIndicator color="#fff" size="small" />
                                        ) : (
                                            <Ionicons name="send" size={16} color="#fff" />
                                        )}
                                        <Text style={styles.submitText}>Gửi đề nghị</Text>
                                    </TouchableOpacity>
                                </ScrollView>
                            ) : null}
                        </View>
                    </KeyboardAvoidingView>
                </Modal>
            </View>
        </SafeAreaView>
    );
}