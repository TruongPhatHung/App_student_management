// app/admin/notifications.tsx — Gửi thông báo
//
// Soạn thông báo, chọn người nhận (toàn bộ sinh viên, theo lớp, theo ngành,
// giảng viên), xem trước số người nhận rồi gửi. Bên dưới là lịch sử các lần
// gửi kèm tỉ lệ đã đọc; gửi nhầm thì thu hồi được.

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_notifications';
import AppHeader from '../../components/AppHeader';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import { CATEGORY_META, notiApi, timeAgo, type NotiCategory } from '../../utils/notifications';

type AudienceType = 'all' | 'class' | 'department' | 'lecturer' | 'everyone';

const AUDIENCES: { key: AudienceType; label: string }[] = [
    { key: 'all', label: 'Toàn bộ sinh viên' },
    { key: 'class', label: 'Theo lớp' },
    { key: 'department', label: 'Theo ngành' },
    { key: 'lecturer', label: 'Giảng viên' },
    { key: 'everyone', label: 'Sinh viên + giảng viên' },
];

const SEND_CATEGORIES: NotiCategory[] = ['announcement', 'schedule', 'tuition', 'grade', 'system'];

const LINKS: { label: string; href: string }[] = [
    { label: 'Không', href: '' },
    { label: 'Lịch học', href: '/tabs/ScheduleScreen' },
    { label: 'Xem điểm', href: '/tabs/GradeScreen' },
    { label: 'Học phí', href: '/tabs/TuitionScreen' },
    { label: 'Điểm danh', href: '/tabs/AttendanceScreen' },
    { label: 'Tin tức', href: '/tabs/NewsScreen' },
];

interface Sent {
    batchId: string;
    title: string;
    body: string;
    category: NotiCategory;
    priority: 'normal' | 'high';
    createdAt: string;
    recipients: number;
    read: number;
    senderName: string;
}

export default function AdminNotifications() {
    const { token } = useAuth();

    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [category, setCategory] = useState<NotiCategory>('announcement');
    const [important, setImportant] = useState(false);
    const [link, setLink] = useState('');
    const [aud, setAud] = useState<AudienceType>('all');
    const [classes, setClasses] = useState<string[]>([]);
    const [departments, setDepartments] = useState<string[]>([]);

    const [options, setOptions] = useState<{ classes: string[]; departments: { _id: string; name: string; code?: string }[] } | null>(null);
    const [count, setCount] = useState<number | null>(null);
    const [counting, setCounting] = useState(false);
    const [sending, setSending] = useState(false);
    const [history, setHistory] = useState<Sent[]>([]);
    const [refreshing, setRefreshing] = useState(false);
    const [classFilter, setClassFilter] = useState('');

    const audience = useMemo(() => {
        switch (aud) {
            case 'class':
                return { type: 'class', classes };
            case 'department':
                return { type: 'department', departmentIds: departments };
            case 'lecturer':
                return { type: 'role', roles: ['lecturer'] };
            case 'everyone':
                return { type: 'role', roles: ['student', 'lecturer'] };
            default:
                return { type: 'all' };
        }
    }, [aud, classes, departments]);

    const loadHistory = useCallback(async () => {
        if (!token) return;
        try {
            const r = await notiApi<{ data: Sent[] }>('/sent', token);
            setHistory(r.data);
        } catch {
            // bỏ qua
        } finally {
            setRefreshing(false);
        }
    }, [token]);

    useEffect(() => {
        if (!token) return;
        notiApi<{ data: any }>('/audience-options', token)
            .then((r) => setOptions(r.data))
            .catch(() => setOptions({ classes: [], departments: [] }));
        loadHistory();
    }, [token, loadHistory]);

    // Đếm trước số người nhận mỗi khi đổi đối tượng
    useEffect(() => {
        if (!token) return;
        let alive = true;
        setCounting(true);
        const t = setTimeout(() => {
            notiApi<{ recipients: number }>('/send', token, {
                method: 'POST',
                body: JSON.stringify({ title: 'xem trước', audience, dryRun: true }),
            })
                .then((r) => alive && setCount(r.recipients))
                .catch(() => alive && setCount(null))
                .finally(() => alive && setCounting(false));
        }, 250);
        return () => {
            alive = false;
            clearTimeout(t);
        };
    }, [token, audience]);

    const canSend = title.trim().length >= 3 && !!count && !sending;

    const send = async () => {
        if (!canSend) return;
        const ok = await confirmAction('Gửi thông báo', `Gửi "${title.trim()}" tới ${count} người?`, 'Gửi', 'Huỷ');
        if (!ok) return;
        setSending(true);
        try {
            const r = await notiApi<{ message: string }>('/send', token, {
                method: 'POST',
                body: JSON.stringify({
                    title: title.trim(),
                    body: body.trim(),
                    category,
                    priority: important ? 'high' : 'normal',
                    link,
                    audience,
                }),
            });
            notify('Đã gửi', r.message);
            setTitle('');
            setBody('');
            setImportant(false);
            loadHistory();
        } catch (e: any) {
            notify('Không gửi được', e.message);
        } finally {
            setSending(false);
        }
    };

    const recall = async (s: Sent) => {
        const ok = await confirmAction('Thu hồi', `Xoá "${s.title}" khỏi hộp thư của ${s.recipients} người?`, 'Thu hồi', 'Huỷ');
        if (!ok) return;
        try {
            const r = await notiApi<{ message: string }>(`/sent/${s.batchId}`, token, { method: 'DELETE' });
            notify('Đã thu hồi', r.message);
            setHistory((h) => h.filter((x) => x.batchId !== s.batchId));
        } catch (e: any) {
            notify('Không thu hồi được', e.message);
        }
    };

    const toggle = (list: string[], v: string, set: (x: string[]) => void) =>
        set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

    const shownClasses = (options?.classes || []).filter((c) => c.toLowerCase().includes(classFilter.trim().toLowerCase()));
    const meta = CATEGORY_META[category];

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader title="Gửi thông báo" subtitle="Tới sinh viên, giảng viên" backFallback="/admin/dashboard" />
                <ScrollView
                    contentContainerStyle={styles.scroll}
                    keyboardShouldPersistTaps="handled"
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadHistory(); }} />}
                >
                    {/* ---------- Soạn ---------- */}
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Soạn thông báo</Text>

                        <Text style={styles.label}>Tiêu đề *</Text>
                        <TextInput style={styles.input} value={title} onChangeText={setTitle} maxLength={150} placeholder="VD: Lịch nghỉ lễ 2/9" placeholderTextColor="#9aa4b5" />

                        <Text style={styles.label}>Nội dung</Text>
                        <TextInput
                            style={[styles.input, styles.textarea]}
                            value={body}
                            onChangeText={setBody}
                            maxLength={2000}
                            multiline
                            placeholder="Chi tiết thông báo…"
                            placeholderTextColor="#9aa4b5"
                        />
                        <Text style={styles.counter}>{body.length}/2000</Text>

                        <Text style={styles.label}>Loại</Text>
                        <View style={styles.segment}>
                            {SEND_CATEGORIES.map((c) => (
                                <TouchableOpacity key={c} style={[styles.seg, category === c && styles.segActive]} onPress={() => setCategory(c)}>
                                    <Text style={[styles.segText, category === c && styles.segTextActive]}>{CATEGORY_META[c].label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <Text style={styles.label}>Bấm vào thì mở</Text>
                        <View style={styles.segment}>
                            {LINKS.map((l) => (
                                <TouchableOpacity key={l.label} style={[styles.seg, link === l.href && styles.segActive]} onPress={() => setLink(l.href)}>
                                    <Text style={[styles.segText, link === l.href && styles.segTextActive]}>{l.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View style={styles.switchRow}>
                            <Text style={styles.switchLabel}>Đánh dấu quan trọng</Text>
                            <Switch value={important} onValueChange={setImportant} />
                        </View>
                    </View>

                    {/* ---------- Người nhận ---------- */}
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Người nhận</Text>
                        <View style={styles.segment}>
                            {AUDIENCES.map((a) => (
                                <TouchableOpacity key={a.key} style={[styles.seg, aud === a.key && styles.segActive]} onPress={() => setAud(a.key)}>
                                    <Text style={[styles.segText, aud === a.key && styles.segTextActive]}>{a.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        {aud === 'class' ? (
                            <>
                                <Text style={styles.label}>Chọn lớp ({classes.length} đã chọn)</Text>
                                <TextInput style={styles.input} value={classFilter} onChangeText={setClassFilter} placeholder="Lọc lớp, VD KTPM23" placeholderTextColor="#9aa4b5" />
                                <View style={[styles.pickWrap, { marginTop: 8 }]}>
                                    {shownClasses.slice(0, 80).map((c) => (
                                        <TouchableOpacity key={c} style={[styles.pick, classes.includes(c) && styles.pickActive]} onPress={() => toggle(classes, c, setClasses)}>
                                            <Text style={[styles.pickText, classes.includes(c) && styles.pickTextActive]}>{c}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </>
                        ) : null}

                        {aud === 'department' ? (
                            <>
                                <Text style={styles.label}>Chọn ngành ({departments.length} đã chọn)</Text>
                                <View style={styles.pickWrap}>
                                    {(options?.departments || []).map((d) => (
                                        <TouchableOpacity key={d._id} style={[styles.pick, departments.includes(d._id) && styles.pickActive]} onPress={() => toggle(departments, d._id, setDepartments)}>
                                            <Text style={[styles.pickText, departments.includes(d._id) && styles.pickTextActive]}>{d.name}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </>
                        ) : null}

                        {/* Xem trước */}
                        <Text style={styles.label}>Xem trước</Text>
                        <View style={[styles.item, styles.itemUnread, styles.preview, { marginHorizontal: 0 }]}>
                            <View style={[styles.icon, { backgroundColor: `${meta.color}1A` }]}>
                                <Ionicons name={meta.icon} size={19} color={meta.color} />
                            </View>
                            <View style={styles.body}>
                                <View style={styles.titleRow}>
                                    {important ? (
                                        <View style={styles.important}>
                                            <Text style={styles.importantText}>Quan trọng</Text>
                                        </View>
                                    ) : null}
                                    <Text style={[styles.title, styles.titleUnread]}>{title.trim() || 'Tiêu đề thông báo'}</Text>
                                </View>
                                {body.trim() ? <Text style={styles.text} numberOfLines={3}>{body.trim()}</Text> : null}
                                <Text style={[styles.metaText, { marginTop: 6 }]}>{meta.label} · Vừa xong</Text>
                            </View>
                            <View style={styles.dot} />
                        </View>

                        <View style={styles.sendRow}>
                            <Text style={styles.recipients}>
                                {counting ? 'Đang đếm…' : count === null ? 'Không đếm được' : (
                                    <>
                                        Gửi tới <Text style={styles.recipientsStrong}>{count}</Text> người
                                    </>
                                )}
                            </Text>
                            <TouchableOpacity style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]} onPress={send} disabled={!canSend}>
                                {sending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={16} color="#fff" />}
                                <Text style={styles.sendText}>Gửi</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* ---------- Lịch sử ---------- */}
                    <View style={styles.card}>
                        <Text style={styles.cardTitle}>Đã gửi</Text>
                        {history.length === 0 ? <Text style={styles.emptyText}>Chưa gửi thông báo nào</Text> : null}
                        {history.map((s) => {
                            const ratio = s.recipients ? s.read / s.recipients : 0;
                            return (
                                <View key={s.batchId} style={styles.histRow}>
                                    <View style={{ flex: 1, minWidth: 0 }}>
                                        <Text style={styles.histTitle} numberOfLines={2}>
                                            {s.priority === 'high' ? '❗ ' : ''}
                                            {s.title}
                                        </Text>
                                        <Text style={styles.histMeta}>
                                            {CATEGORY_META[s.category]?.label} · {timeAgo(s.createdAt)}
                                            {s.senderName ? ` · ${s.senderName}` : ''} · {s.read}/{s.recipients} đã đọc
                                        </Text>
                                        <View style={styles.readBar}>
                                            <View style={[styles.readFill, { width: `${Math.round(ratio * 100)}%` }]} />
                                        </View>
                                    </View>
                                    <TouchableOpacity style={styles.recall} onPress={() => recall(s)}>
                                        <Text style={styles.recallText}>Thu hồi</Text>
                                    </TouchableOpacity>
                                </View>
                            );
                        })}
                    </View>
                </ScrollView>
            </View>
        </SafeAreaView>
    );
}
