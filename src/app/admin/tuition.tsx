// app/admin/tuition.tsx — Quản lý học phí
//
// Ba thẻ:
//   Công nợ          : tổng thu/nợ, lọc, tìm không dấu, chi tiết từng hoá đơn
//                      (thu tiền mặt, miễn giảm, huỷ), xuất Excel
//   Chờ xác nhận     : lệnh chuyển khoản sinh viên báo — đối chiếu sao kê rồi duyệt
//   Đơn giá          : giá mỗi tín chỉ theo học kỳ (riêng từng ngành nếu cần),
//                      phát hành hoá đơn cho cả trường hoặc một lớp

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
import { styles } from '../../a_styles/style_tuition';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { currentSemester, generateSemesters } from '../../constants/semesters';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import { downloadWithAuth } from '../../utils/files';
import {
    api,
    dateTime,
    dmy,
    INVOICE_STATUS,
    parseVnd,
    PAYMENT_METHOD,
    PAYMENT_STATUS,
    vnd,
    type Invoice,
    type PaymentRow,
} from '../../utils/money';

type Tab = 'debt' | 'pending' | 'setup';
type StatusFilter = '' | 'debt' | 'overdue' | 'paid' | 'cancelled';

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
    { key: '', label: 'Tất cả' },
    { key: 'debt', label: 'Còn nợ' },
    { key: 'overdue', label: 'Quá hạn' },
    { key: 'paid', label: 'Đã đủ' },
    { key: 'cancelled', label: 'Đã huỷ' },
];

interface DebtSummary {
    count: number;
    totalDue: number;
    collected: number;
    remaining: number;
    rate: number;
    paid: number;
    partial: number;
    unpaid: number;
    overdue: number;
}

interface PendingTransfer extends PaymentRow {
    invoiceId: { _id: string; code: string; semester: string; studentCode: string; studentName: string; targetClass: string; total: number; paidAmount: number };
}

interface Rate {
    _id: string;
    semester: string;
    departmentId: { _id: string; name: string; code: string } | null;
    pricePerCredit: number;
    dueDate: string;
    note?: string;
}

interface Department {
    _id: string;
    name: string;
    code: string;
}

/** 'DD/MM/YYYY' -> 'YYYY-MM-DD' (rỗng nếu sai) */
const toIso = (s: string): string => {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim());
    if (!m) return '';
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

export default function TuitionAdminScreen() {
    const { token } = useAuth();
    const [tab, setTab] = useState<Tab>('debt');
    const [pendingCount, setPendingCount] = useState(0);

    const refreshPendingCount = useCallback(async () => {
        try {
            const b = await api(`${API_URL}/tuition/pending-transfers`, token);
            setPendingCount((b.data || []).length);
        } catch { }
    }, [token]);

    useEffect(() => {
        refreshPendingCount();
    }, [refreshPendingCount, tab]);

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader title="Quản lý học phí" backFallback="/admin/dashboard" />

                <View style={styles.tabs}>
                    {(
                        [
                            ['debt', 'Công nợ'],
                            ['pending', 'Chờ xác nhận'],
                            ['setup', 'Đơn giá'],
                        ] as const
                    ).map(([key, label]) => (
                        <TouchableOpacity key={key} style={[styles.tab, tab === key && styles.tabOn]} onPress={() => setTab(key)}>
                            <Text style={[styles.tabText, tab === key && styles.tabTextOn]} numberOfLines={1}>
                                {label}
                            </Text>
                            {key === 'pending' && pendingCount > 0 ? (
                                <View style={styles.tabBadge}>
                                    <Text style={styles.tabBadgeText}>{pendingCount}</Text>
                                </View>
                            ) : null}
                        </TouchableOpacity>
                    ))}
                </View>

                {tab === 'debt' ? <DebtTab token={token} /> : null}
                {tab === 'pending' ? <PendingTab token={token} onChanged={refreshPendingCount} /> : null}
                {tab === 'setup' ? <SetupTab token={token} /> : null}
            </View>
        </SafeAreaView>
    );
}

// ================================================================
// THẺ CÔNG NỢ
// ================================================================

function DebtTab({ token }: { token: string | null }) {
    const [semester, setSemester] = useState('');
    const [targetClass, setTargetClass] = useState('');
    const [status, setStatus] = useState<StatusFilter>('debt');
    const [q, setQ] = useState('');
    const [debouncedQ, setDebouncedQ] = useState('');

    const [rows, setRows] = useState<Invoice[]>([]);
    const [summary, setSummary] = useState<DebtSummary | null>(null);
    const [semesters, setSemesters] = useState<string[]>([]);
    const [classes, setClasses] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [picker, setPicker] = useState<'semester' | 'class' | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);

    // Gõ tìm thì chờ 300ms mới gọi máy chủ, không gọi theo từng phím
    useEffect(() => {
        const t = setTimeout(() => setDebouncedQ(q.trim()), 300);
        return () => clearTimeout(t);
    }, [q]);

    const load = useCallback(async () => {
        if (!token) return;
        try {
            const qs = new URLSearchParams();
            if (semester) qs.set('semester', semester);
            if (targetClass) qs.set('targetClass', targetClass);
            if (status) qs.set('status', status);
            if (debouncedQ) qs.set('q', debouncedQ);
            const b = await api(`${API_URL}/tuition/invoices?${qs.toString()}`, token);
            setRows(b.data || []);
            setSummary(b.summary);
            setSemesters(b.semesters || []);
            setClasses(b.classes || []);
            // Lần đầu: tự chọn học kỳ mới nhất có hoá đơn
            if (!semester && b.semesters?.length) setSemester(b.semesters[0]);
        } catch (e: any) {
            notify('Không tải được công nợ', e.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token, semester, targetClass, status, debouncedQ]);

    useEffect(() => {
        load();
    }, [load]);

    const exportExcel = async () => {
        const qs = new URLSearchParams();
        if (semester) qs.set('semester', semester);
        if (targetClass) qs.set('targetClass', targetClass);
        if (status) qs.set('status', status);
        try {
            await downloadWithAuth(
                `${API_URL}/tuition/export?${qs.toString()}`,
                token,
                `cong-no-${(semester || 'tat-ca').replace(/\s+/g, '-')}${targetClass ? `-${targetClass}` : ''}.xlsx`
            );
        } catch (e: any) {
            notify('Không xuất được', e.message);
        }
    };

    return (
        <>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
                keyboardShouldPersistTaps="handled"
            >
                {/* ===== Tổng hợp ===== */}
                <View style={styles.statGrid}>
                    <View style={styles.statCell}>
                        <View style={styles.statCard}>
                            <Text style={styles.statLabel}>Phải thu</Text>
                            <Text style={styles.statValue}>{vnd(summary?.totalDue)}</Text>
                            <Text style={styles.statSub}>{summary?.count || 0} hoá đơn</Text>
                        </View>
                    </View>
                    <View style={styles.statCell}>
                        <View style={styles.statCard}>
                            <Text style={styles.statLabel}>Đã thu</Text>
                            <Text style={[styles.statValue, { color: '#237804' }]}>{vnd(summary?.collected)}</Text>
                            <Text style={styles.statSub}>{summary?.rate || 0}% · {summary?.paid || 0} SV đã đủ</Text>
                        </View>
                    </View>
                    <View style={styles.statCell}>
                        <View style={styles.statCard}>
                            <Text style={styles.statLabel}>Còn nợ</Text>
                            <Text style={[styles.statValue, { color: '#a8071a' }]}>{vnd(summary?.remaining)}</Text>
                            <Text style={styles.statSub}>
                                {(summary?.unpaid || 0) + (summary?.partial || 0)} SV · {summary?.partial || 0} đóng một phần
                            </Text>
                        </View>
                    </View>
                    <View style={styles.statCell}>
                        <TouchableOpacity style={styles.statCard} onPress={() => setStatus('overdue')}>
                            <Text style={styles.statLabel}>Quá hạn</Text>
                            <Text style={[styles.statValue, { color: summary?.overdue ? '#d4380d' : '#1a1a2e' }]}>
                                {summary?.overdue || 0}
                            </Text>
                            <Text style={styles.statSub}>chạm để lọc</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* ===== Lọc ===== */}
                <View style={styles.filterRow}>
                    <TouchableOpacity style={styles.selectChip} onPress={() => setPicker('semester')}>
                        <Ionicons name="calendar-outline" size={15} color="#214D8A" />
                        <Text style={styles.selectText}>{semester || 'Mọi học kỳ'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.selectChip} onPress={() => setPicker('class')}>
                        <Ionicons name="people-outline" size={15} color="#214D8A" />
                        <Text style={styles.selectText}>{targetClass || 'Mọi lớp'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.selectChip, { marginLeft: 'auto' }]} onPress={exportExcel}>
                        <Ionicons name="download-outline" size={15} color="#214D8A" />
                        <Text style={styles.selectText}>Excel</Text>
                    </TouchableOpacity>
                </View>
                <View style={[styles.filterRow, { marginTop: 8 }]}>
                    <View style={styles.searchBox}>
                        <Ionicons name="search" size={16} color="#8a94a6" />
                        <TextInput
                            style={styles.searchInput}
                            value={q}
                            onChangeText={setQ}
                            placeholder="MSSV hoặc tên (gõ không dấu được)"
                            placeholderTextColor="#9aa4b5"
                        />
                    </View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.statusChips}>
                    {STATUS_FILTERS.map((f) => (
                        <TouchableOpacity
                            key={f.key || 'all'}
                            style={[styles.sChip, status === f.key && styles.sChipOn]}
                            onPress={() => setStatus(f.key)}
                        >
                            <Text style={[styles.sChipText, status === f.key && styles.sChipTextOn]}>{f.label}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                {/* ===== Danh sách ===== */}
                {loading ? (
                    <ActivityIndicator color="#214D8A" style={{ marginTop: 30 }} />
                ) : rows.length === 0 ? (
                    <View style={styles.empty}>
                        <Ionicons name="receipt-outline" size={44} color="#c3d0e4" />
                        <Text style={styles.emptyText}>
                            {semesters.length === 0 ? 'Chưa phát hành học phí học kỳ nào' : 'Không có hoá đơn khớp bộ lọc'}
                        </Text>
                    </View>
                ) : (
                    rows.map((r) => {
                        const st = INVOICE_STATUS[r.status];
                        return (
                            <TouchableOpacity key={r._id} style={styles.row} onPress={() => setOpenId(r._id)} activeOpacity={0.75}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.rowName} numberOfLines={1}>{r.studentName}</Text>
                                    <Text style={styles.rowMeta}>
                                        {r.studentCode} · {r.targetClass} · {r.semester}
                                    </Text>
                                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                                        <View style={[styles.badge, { backgroundColor: st.bg }]}>
                                            <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
                                        </View>
                                        {r.overdue ? (
                                            <View style={[styles.badge, { backgroundColor: '#fff1f0' }]}>
                                                <Text style={[styles.badgeText, { color: '#cf1322' }]}>Quá hạn</Text>
                                            </View>
                                        ) : null}
                                    </View>
                                </View>
                                <View>
                                    <Text style={[styles.rowAmount, { color: r.remaining ? '#a8071a' : '#237804' }]}>
                                        {r.remaining ? vnd(r.remaining) : 'Đủ'}
                                    </Text>
                                    <Text style={styles.rowAmountSub}>
                                        {vnd(r.paidAmount)} / {vnd(r.total)}
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={16} color="#c3cad6" />
                            </TouchableOpacity>
                        );
                    })
                )}
            </ScrollView>

            <PickerDialog
                visible={picker === 'semester'}
                title="Chọn học kỳ"
                options={['', ...semesters]}
                labelOf={(v) => v || 'Mọi học kỳ'}
                onPick={(v) => {
                    setSemester(v);
                    setTargetClass('');
                    setPicker(null);
                }}
                onClose={() => setPicker(null)}
            />
            <PickerDialog
                visible={picker === 'class'}
                title="Chọn lớp"
                options={['', ...classes]}
                labelOf={(v) => v || 'Mọi lớp'}
                onPick={(v) => {
                    setTargetClass(v);
                    setPicker(null);
                }}
                onClose={() => setPicker(null)}
            />

            {openId ? (
                <InvoiceDialog
                    token={token}
                    invoiceId={openId}
                    onClose={() => setOpenId(null)}
                    onChanged={load}
                />
            ) : null}
        </>
    );
}

// ================================================================
// HỘP CHI TIẾT HOÁ ĐƠN
// ================================================================

function InvoiceDialog({
    token,
    invoiceId,
    onClose,
    onChanged,
}: {
    token: string | null;
    invoiceId: string;
    onClose: () => void;
    onChanged: () => void;
}) {
    const [inv, setInv] = useState<Invoice | null>(null);
    const [mode, setMode] = useState<'' | 'pay' | 'adjust'>('');
    const [amountText, setAmountText] = useState('');
    const [payMethod, setPayMethod] = useState<'cash' | 'transfer'>('cash');
    const [note, setNote] = useState('');
    const [adjSign, setAdjSign] = useState<-1 | 1>(-1);
    const [adjLabel, setAdjLabel] = useState('');
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const b = await api(`${API_URL}/tuition/invoices/${invoiceId}`, token);
            setInv(b.data);
        } catch (e: any) {
            notify('Không tải được hoá đơn', e.message);
            onClose();
        }
    }, [invoiceId, token, onClose]);

    useEffect(() => {
        load();
    }, [load]);

    const after = async (msg?: string) => {
        setMode('');
        setAmountText('');
        setNote('');
        setAdjLabel('');
        await load();
        onChanged();
        if (msg) notify('Xong', msg);
    };

    const run = async (fn: () => Promise<any>) => {
        setBusy(true);
        try {
            const b = await fn();
            await after(b?.message);
        } catch (e: any) {
            notify('Không thực hiện được', e.message);
        } finally {
            setBusy(false);
        }
    };

    const recordPay = () =>
        run(() =>
            api(`${API_URL}/tuition/invoices/${invoiceId}/payments`, token, {
                method: 'POST',
                body: JSON.stringify({ amount: parseVnd(amountText), method: payMethod, note }),
            })
        );

    const addAdj = () =>
        run(() =>
            api(`${API_URL}/tuition/invoices/${invoiceId}/adjustments`, token, {
                method: 'POST',
                body: JSON.stringify({ label: adjLabel, amount: adjSign * parseVnd(amountText) }),
            })
        );

    const removeAdj = async (adjId: string, label: string) => {
        if (!(await confirmAction('Gỡ khoản điều chỉnh', `Gỡ "${label}"?`, 'Gỡ'))) return;
        run(() => api(`${API_URL}/tuition/invoices/${invoiceId}/adjustments/${adjId}`, token, { method: 'DELETE' }));
    };

    const cancelInv = async () => {
        if (!(await confirmAction('Huỷ hoá đơn', 'Dùng khi sinh viên bảo lưu, thôi học hoặc phát hành nhầm.', 'Huỷ hoá đơn'))) return;
        run(() => api(`${API_URL}/tuition/invoices/${invoiceId}/cancel`, token, { method: 'PATCH', body: JSON.stringify({ note: 'Huỷ bởi admin' }) }));
    };

    const reopenInv = () => run(() => api(`${API_URL}/tuition/invoices/${invoiceId}/reopen`, token, { method: 'PATCH' }));

    return (
        <Modal visible transparent animationType="fade" onRequestClose={onClose}>
            <KeyboardAvoidingView style={styles.dialogOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                <View style={styles.dialog}>
                    <View style={styles.sheetHead}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.sheetTitle} numberOfLines={1}>{inv?.studentName || 'Hoá đơn'}</Text>
                            <Text style={styles.sheetSub}>{inv ? `${inv.studentCode} · ${inv.targetClass} · ${inv.code}` : ''}</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} hitSlop={10}>
                            <Ionicons name="close" size={22} color="#5b6b85" />
                        </TouchableOpacity>
                    </View>

                    {!inv ? (
                        <ActivityIndicator color="#214D8A" style={{ marginVertical: 30 }} />
                    ) : (
                        <ScrollView keyboardShouldPersistTaps="handled" style={{ marginTop: 10 }}>
                            <View style={styles.invNumbers}>
                                <View style={styles.invNum}>
                                    <Text style={styles.invNumLabel}>Phải đóng</Text>
                                    <Text style={styles.invNumValue}>{vnd(inv.total)}</Text>
                                </View>
                                <View style={styles.invNum}>
                                    <Text style={styles.invNumLabel}>Đã đóng</Text>
                                    <Text style={[styles.invNumValue, { color: '#237804' }]}>{vnd(inv.paidAmount)}</Text>
                                </View>
                                <View style={styles.invNum}>
                                    <Text style={styles.invNumLabel}>Còn nợ</Text>
                                    <Text style={[styles.invNumValue, { color: inv.remaining ? '#a8071a' : '#8a94a6' }]}>{vnd(inv.remaining)}</Text>
                                </View>
                            </View>
                            <Text style={[styles.invMeta, { marginTop: 8 }]}>
                                {INVOICE_STATUS[inv.status].label} · hạn {dmy(inv.dueDate)}
                                {inv.overdue ? ' · QUÁ HẠN' : ''}
                            </Text>

                            <Text style={styles.subTitle}>Học phần ({inv.totalCredits} TC)</Text>
                            {inv.items.map((it) => (
                                <View key={it.courseCode} style={styles.itemRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.itemName} numberOfLines={1}>{it.courseName}</Text>
                                        <Text style={styles.itemMeta}>{it.courseCode} · {it.credits} TC × {vnd(it.unitPrice)}</Text>
                                    </View>
                                    <Text style={styles.itemAmount}>{vnd(it.amount)}</Text>
                                </View>
                            ))}

                            {inv.adjustments.length > 0 ? <Text style={styles.subTitle}>Điều chỉnh</Text> : null}
                            {inv.adjustments.map((a) => (
                                <View key={a._id} style={styles.itemRow}>
                                    <Text style={[styles.itemName, { flex: 1 }]}>{a.label}</Text>
                                    <Text style={[styles.itemAmount, { color: a.amount < 0 ? '#237804' : '#a8071a' }]}>
                                        {a.amount > 0 ? '+' : ''}
                                        {vnd(a.amount)}
                                    </Text>
                                    {inv.status !== 'cancelled' ? (
                                        <TouchableOpacity onPress={() => removeAdj(a._id, a.label)} hitSlop={8}>
                                            <Ionicons name="trash-outline" size={16} color="#a8071a" />
                                        </TouchableOpacity>
                                    ) : null}
                                </View>
                            ))}

                            <Text style={styles.subTitle}>Giao dịch</Text>
                            {(inv.payments || []).length === 0 ? (
                                <Text style={styles.invMeta}>Chưa có giao dịch nào</Text>
                            ) : (
                                (inv.payments || []).map((p) => (
                                    <View key={p._id} style={styles.payRow}>
                                        <Ionicons name={PAYMENT_METHOD[p.method].icon} size={17} color="#5b6b85" />
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.payLine}>{PAYMENT_METHOD[p.method].label} · {vnd(p.amount)}</Text>
                                            <Text style={styles.payMeta}>
                                                {dateTime(p.createdAt)} · {p.ref}
                                                {p.bankCode ? ` · ${p.bankCode}` : ''}
                                                {typeof p.confirmedBy === 'object' && p.confirmedBy?.fullName ? ` · ${p.confirmedBy.fullName}` : ''}
                                                {p.note ? ` · ${p.note}` : ''}
                                            </Text>
                                        </View>
                                        <Text style={[styles.payStatus, { color: PAYMENT_STATUS[p.status].color }]}>
                                            {PAYMENT_STATUS[p.status].label}
                                        </Text>
                                    </View>
                                ))
                            )}

                            {/* ===== Biểu mẫu ===== */}
                            {mode ? (
                                <View style={[styles.previewBox, { marginTop: 14 }]}>
                                    <Text style={styles.cardTitle}>{mode === 'pay' ? 'Ghi nhận khoản thu' : 'Miễn giảm / thu thêm'}</Text>

                                    {mode === 'pay' ? (
                                        <View style={[styles.inputRow, { marginTop: 10 }]}>
                                            {(['cash', 'transfer'] as const).map((m) => (
                                                <TouchableOpacity
                                                    key={m}
                                                    style={[styles.sChip, payMethod === m && styles.sChipOn]}
                                                    onPress={() => setPayMethod(m)}
                                                >
                                                    <Text style={[styles.sChipText, payMethod === m && styles.sChipTextOn]}>
                                                        {m === 'cash' ? 'Tiền mặt' : 'Chuyển khoản (đã đối chiếu)'}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    ) : (
                                        <>
                                            <View style={[styles.inputRow, { marginTop: 10 }]}>
                                                {([-1, 1] as const).map((s) => (
                                                    <TouchableOpacity key={s} style={[styles.sChip, adjSign === s && styles.sChipOn]} onPress={() => setAdjSign(s)}>
                                                        <Text style={[styles.sChipText, adjSign === s && styles.sChipTextOn]}>
                                                            {s < 0 ? 'Giảm (miễn giảm, học bổng)' : 'Thu thêm'}
                                                        </Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                            <TextInput
                                                style={[styles.input, { marginTop: 10 }]}
                                                value={adjLabel}
                                                onChangeText={setAdjLabel}
                                                placeholder="Nội dung, VD: Miễn giảm 50% diện chính sách"
                                                placeholderTextColor="#9aa4b5"
                                            />
                                        </>
                                    )}

                                    <TextInput
                                        style={[styles.input, { marginTop: 10 }]}
                                        value={parseVnd(amountText) ? vnd(parseVnd(amountText), '') : ''}
                                        onChangeText={setAmountText}
                                        keyboardType="number-pad"
                                        placeholder={mode === 'pay' ? `Số tiền (còn nợ ${vnd(inv.remaining)})` : 'Số tiền'}
                                        placeholderTextColor="#9aa4b5"
                                    />
                                    {mode === 'pay' ? (
                                        <TextInput
                                            style={[styles.input, { marginTop: 10 }]}
                                            value={note}
                                            onChangeText={setNote}
                                            placeholder="Ghi chú (số biên lai, mã giao dịch ngân hàng...)"
                                            placeholderTextColor="#9aa4b5"
                                        />
                                    ) : null}

                                    <View style={[styles.inputRow, { marginTop: 12 }]}>
                                        <TouchableOpacity style={[styles.btn, styles.btnGhost, { flex: 1 }]} onPress={() => setMode('')}>
                                            <Text style={[styles.btnText, styles.btnGhostText]}>Huỷ</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.btn, styles.btnGreen, { flex: 1.5 }, busy && { opacity: 0.5 }]}
                                            disabled={busy}
                                            onPress={mode === 'pay' ? recordPay : addAdj}
                                        >
                                            {busy ? <ActivityIndicator color="#fff" size="small" /> : null}
                                            <Text style={styles.btnText}>Lưu</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            ) : (
                                <View style={[styles.inputRow, { marginTop: 16, flexWrap: 'wrap' }]}>
                                    {inv.status !== 'cancelled' && inv.remaining > 0 ? (
                                        <TouchableOpacity
                                            style={[styles.btn, styles.btnGreen]}
                                            onPress={() => {
                                                setMode('pay');
                                                setAmountText(String(inv.remaining));
                                            }}
                                        >
                                            <Ionicons name="cash-outline" size={16} color="#fff" />
                                            <Text style={styles.btnText}>Thu tiền</Text>
                                        </TouchableOpacity>
                                    ) : null}
                                    {inv.status !== 'cancelled' ? (
                                        <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={() => setMode('adjust')}>
                                            <Ionicons name="pricetag-outline" size={16} color="#214D8A" />
                                            <Text style={[styles.btnText, styles.btnGhostText]}>Miễn giảm / thu thêm</Text>
                                        </TouchableOpacity>
                                    ) : null}
                                    {inv.status === 'cancelled' ? (
                                        <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={reopenInv}>
                                            <Text style={[styles.btnText, styles.btnGhostText]}>Mở lại hoá đơn</Text>
                                        </TouchableOpacity>
                                    ) : inv.paidAmount === 0 ? (
                                        <TouchableOpacity style={[styles.btn, styles.btnDanger]} onPress={cancelInv}>
                                            <Text style={[styles.btnText, styles.btnDangerText]}>Huỷ hoá đơn</Text>
                                        </TouchableOpacity>
                                    ) : null}
                                </View>
                            )}
                        </ScrollView>
                    )}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

// ================================================================
// THẺ CHỜ XÁC NHẬN
// ================================================================

function PendingTab({ token, onChanged }: { token: string | null; onChanged: () => void }) {
    const [rows, setRows] = useState<PendingTransfer[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [busyId, setBusyId] = useState<string | null>(null);
    const [rejecting, setRejecting] = useState<PendingTransfer | null>(null);
    const [note, setNote] = useState('');

    const load = useCallback(async () => {
        try {
            const b = await api(`${API_URL}/tuition/pending-transfers`, token);
            setRows(b.data || []);
        } catch (e: any) {
            notify('Không tải được', e.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token]);

    useEffect(() => {
        load();
    }, [load]);

    const confirm = async (p: PendingTransfer) => {
        const ok = await confirmAction(
            'Xác nhận đã nhận tiền',
            `Sao kê có giao dịch ${vnd(p.amount)} với nội dung "${p.ref}"?`,
            'Đã nhận'
        );
        if (!ok) return;
        setBusyId(p._id);
        try {
            await api(`${API_URL}/tuition/payments/${p._id}/confirm`, token, { method: 'PATCH' });
            await load();
            onChanged();
        } catch (e: any) {
            notify('Không xác nhận được', e.message);
        } finally {
            setBusyId(null);
        }
    };

    const reject = async () => {
        if (!rejecting) return;
        setBusyId(rejecting._id);
        try {
            await api(`${API_URL}/tuition/payments/${rejecting._id}/reject`, token, {
                method: 'PATCH',
                body: JSON.stringify({ note }),
            });
            setRejecting(null);
            setNote('');
            await load();
            onChanged();
        } catch (e: any) {
            notify('Không từ chối được', e.message);
        } finally {
            setBusyId(null);
        }
    };

    return (
        <>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
            >
                <Text style={styles.cardSub}>
                    Mở sao kê tài khoản nhận học phí, tìm giao dịch có ĐÚNG nội dung bên dưới rồi xác nhận.
                </Text>
                {loading ? (
                    <ActivityIndicator color="#214D8A" style={{ marginTop: 30 }} />
                ) : rows.length === 0 ? (
                    <View style={styles.empty}>
                        <Ionicons name="checkmark-done-circle-outline" size={44} color="#c3d0e4" />
                        <Text style={styles.emptyText}>Không có lệnh chuyển khoản nào đang chờ</Text>
                    </View>
                ) : (
                    rows.map((p) => (
                        <View key={p._id} style={[styles.card, { marginTop: 12, marginBottom: 0 }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.cardTitle}>{p.invoiceId?.studentName}</Text>
                                    <Text style={styles.cardSub}>
                                        {p.invoiceId?.studentCode} · {p.invoiceId?.targetClass} · {p.invoiceId?.semester}
                                    </Text>
                                </View>
                                <Text style={[styles.rowAmount, { color: '#214D8A', fontSize: 17 }]}>{vnd(p.amount)}</Text>
                            </View>
                            <View style={[styles.bankRow, { borderBottomWidth: 0 }]}>
                                <Text style={styles.bankKey}>Nội dung CK</Text>
                                <Text style={[styles.bankVal, styles.bankValStrong]} selectable>{p.ref}</Text>
                            </View>
                            <Text style={styles.payMeta}>Báo lúc {dateTime(p.createdAt)}</Text>
                            <View style={[styles.inputRow, { marginTop: 12 }]}>
                                <TouchableOpacity style={[styles.btn, styles.btnDanger, { flex: 1 }]} onPress={() => { setNote(''); setRejecting(p); }}>
                                    <Text style={[styles.btnText, styles.btnDangerText]}>Không thấy tiền</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[styles.btn, styles.btnGreen, { flex: 1.3 }, busyId === p._id && { opacity: 0.5 }]}
                                    disabled={busyId === p._id}
                                    onPress={() => confirm(p)}
                                >
                                    {busyId === p._id ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="checkmark" size={16} color="#fff" />}
                                    <Text style={styles.btnText}>Đã nhận tiền</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))
                )}
            </ScrollView>

            <Modal visible={!!rejecting} transparent animationType="fade" onRequestClose={() => setRejecting(null)}>
                <KeyboardAvoidingView style={styles.dialogOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <View style={styles.dialog}>
                        <Text style={styles.sheetTitle}>Từ chối lệnh chuyển khoản</Text>
                        <Text style={styles.sheetSub}>{rejecting ? `${rejecting.ref} · ${vnd(rejecting.amount)}` : ''}</Text>
                        <TextInput
                            style={[styles.input, { marginTop: 14, height: 80, paddingTop: 10, textAlignVertical: 'top' }]}
                            value={note}
                            onChangeText={setNote}
                            multiline
                            placeholder="Lý do (sinh viên sẽ thấy), VD: Không thấy giao dịch trong sao kê"
                            placeholderTextColor="#9aa4b5"
                        />
                        <View style={[styles.inputRow, { marginTop: 14 }]}>
                            <TouchableOpacity style={[styles.btn, styles.btnGhost, { flex: 1 }]} onPress={() => setRejecting(null)}>
                                <Text style={[styles.btnText, styles.btnGhostText]}>Đóng</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.btn, { flex: 1, backgroundColor: '#a8071a' }]} onPress={reject}>
                                <Text style={styles.btnText}>Từ chối</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </>
    );
}

// ================================================================
// THẺ ĐƠN GIÁ & PHÁT HÀNH
// ================================================================

function SetupTab({ token }: { token: string | null }) {
    const semesterOptions = useMemo(() => generateSemesters(1, 1).reverse(), []);
    const [semester, setSemester] = useState(currentSemester());
    const [rates, setRates] = useState<Rate[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [loading, setLoading] = useState(true);
    const [picker, setPicker] = useState<'semester' | 'dept' | null>(null);

    // Biểu mẫu đơn giá
    const [deptId, setDeptId] = useState<string>('');
    const [priceText, setPriceText] = useState('');
    const [dueText, setDueText] = useState('');

    // Phát hành
    const [genClass, setGenClass] = useState('');
    const [preview, setPreview] = useState<any>(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const [r, d] = await Promise.all([
                api(`${API_URL}/tuition/rates?semester=${encodeURIComponent(semester)}`, token),
                api(`${API_URL}/departments`, token).catch(() => ({ departments: [] })),
            ]);
            setRates(r.data || []);
            setDepartments(d.departments || d.data || []);
        } catch (e: any) {
            notify('Không tải được đơn giá', e.message);
        } finally {
            setLoading(false);
        }
    }, [semester, token]);

    useEffect(() => {
        load();
        setPreview(null);
    }, [load]);

    const deptName = (id: string) => departments.find((d) => d._id === id)?.name || '';

    const saveRate = async () => {
        const dueDate = toIso(dueText);
        if (!parseVnd(priceText)) return notify('Thiếu đơn giá', 'Nhập giá mỗi tín chỉ');
        if (!dueDate) return notify('Sai hạn nộp', 'Nhập hạn nộp dạng DD/MM/YYYY, VD 30/10/2026');
        setBusy(true);
        try {
            await api(`${API_URL}/tuition/rates`, token, {
                method: 'POST',
                body: JSON.stringify({ semester, departmentId: deptId || null, pricePerCredit: parseVnd(priceText), dueDate }),
            });
            setPriceText('');
            setDeptId('');
            await load();
        } catch (e: any) {
            notify('Không lưu được', e.message);
        } finally {
            setBusy(false);
        }
    };

    const removeRate = async (r: Rate) => {
        if (!(await confirmAction('Xoá đơn giá', `Xoá giá ${r.departmentId?.name || 'mặc định'}?`, 'Xoá'))) return;
        try {
            await api(`${API_URL}/tuition/rates/${r._id}`, token, { method: 'DELETE' });
            load();
        } catch (e: any) {
            notify('Không xoá được', e.message);
        }
    };

    const generate = async (dryRun: boolean) => {
        if (!dryRun) {
            const ok = await confirmAction(
                'Phát hành học phí',
                `Tạo ${preview?.summary?.create || 0} và cập nhật ${preview?.summary?.update || 0} hoá đơn cho ${semester}${genClass ? ` · lớp ${genClass}` : ''}? Sinh viên sẽ thấy ngay.`,
                'Phát hành'
            );
            if (!ok) return;
        }
        setBusy(true);
        try {
            const b = await api(`${API_URL}/tuition/generate`, token, {
                method: 'POST',
                body: JSON.stringify({ semester, targetClass: genClass.trim().toUpperCase(), dryRun }),
            });
            if (dryRun) setPreview(b);
            else {
                setPreview(null);
                notify('Đã phát hành', b.message);
            }
        } catch (e: any) {
            notify('Không phát hành được', e.message);
        } finally {
            setBusy(false);
        }
    };

    const hasDefault = rates.some((r) => !r.departmentId);

    return (
        <>
            <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                <TouchableOpacity style={[styles.selectChip, { alignSelf: 'flex-start' }]} onPress={() => setPicker('semester')}>
                    <Ionicons name="calendar-outline" size={15} color="#214D8A" />
                    <Text style={styles.selectText}>{semester}</Text>
                    <Ionicons name="chevron-down" size={14} color="#8a94a6" />
                </TouchableOpacity>

                {/* ===== Đơn giá ===== */}
                <View style={[styles.card, { marginTop: 12 }]}>
                    <Text style={styles.cardTitle}>1. Đơn giá {semester}</Text>
                    <Text style={styles.cardSub}>Giá mặc định áp cho mọi ngành. Ngành nào khác giá thì thêm dòng riêng.</Text>

                    {loading ? (
                        <ActivityIndicator color="#214D8A" style={{ marginVertical: 14 }} />
                    ) : rates.length === 0 ? (
                        <Text style={[styles.invMeta, { marginTop: 10 }]}>Chưa có đơn giá cho học kỳ này</Text>
                    ) : (
                        rates.map((r) => (
                            <View key={r._id} style={styles.rateRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.itemName}>{r.departmentId?.name || 'Mặc định (mọi ngành)'}</Text>
                                    <Text style={styles.itemMeta}>Hạn nộp {dmy(r.dueDate)}</Text>
                                </View>
                                <Text style={styles.itemAmount}>{vnd(r.pricePerCredit)}/TC</Text>
                                <TouchableOpacity onPress={() => removeRate(r)} hitSlop={8}>
                                    <Ionicons name="trash-outline" size={16} color="#a8071a" />
                                </TouchableOpacity>
                            </View>
                        ))
                    )}

                    <View style={[styles.previewBox]}>
                        <TouchableOpacity style={[styles.selectChip, { alignSelf: 'flex-start' }]} onPress={() => setPicker('dept')}>
                            <Ionicons name="business-outline" size={15} color="#214D8A" />
                            <Text style={styles.selectText}>{deptId ? deptName(deptId) : 'Mặc định (mọi ngành)'}</Text>
                            <Ionicons name="chevron-down" size={14} color="#8a94a6" />
                        </TouchableOpacity>
                        <View style={[styles.inputRow, { marginTop: 10 }]}>
                            <Text style={[styles.statLabel, { flex: 1 }]}>Giá mỗi tín chỉ (đ)</Text>
                            <Text style={[styles.statLabel, { flex: 1 }]}>Hạn nộp</Text>
                        </View>
                        <View style={[styles.inputRow, { marginTop: 5 }]}>
                            <TextInput
                                style={[styles.input, { flex: 1 }]}
                                value={parseVnd(priceText) ? vnd(parseVnd(priceText), '') : ''}
                                onChangeText={setPriceText}
                                keyboardType="number-pad"
                                placeholder="Giá / tín chỉ"
                                placeholderTextColor="#9aa4b5"
                            />
                            <TextInput
                                style={[styles.input, { flex: 1 }]}
                                value={dueText}
                                onChangeText={setDueText}
                                placeholder="dd/mm/yyyy"
                                placeholderTextColor="#9aa4b5"
                            />
                        </View>
                        <TouchableOpacity style={[styles.btn, { marginTop: 10 }, busy && { opacity: 0.5 }]} disabled={busy} onPress={saveRate}>
                            <Ionicons name="save-outline" size={16} color="#fff" />
                            <Text style={styles.btnText}>Lưu đơn giá</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* ===== Phát hành ===== */}
                <View style={styles.card}>
                    <Text style={styles.cardTitle}>2. Phát hành học phí</Text>
                    <Text style={styles.cardSub}>
                        Học phí mỗi sinh viên = tổng tín chỉ các môn lớp đó có lịch học trong {semester} × đơn giá. Chạy lại được:
                        hoá đơn chưa đóng sẽ cập nhật theo lịch mới, hoá đơn đã có tiền đóng giữ nguyên.
                    </Text>
                    <TextInput
                        style={[styles.input, { marginTop: 12 }]}
                        value={genClass}
                        onChangeText={(v) => {
                            setGenClass(v);
                            setPreview(null);
                        }}
                        autoCapitalize="characters"
                        placeholder="Lớp (để trống = toàn trường)"
                        placeholderTextColor="#9aa4b5"
                    />
                    <TouchableOpacity
                        style={[styles.btn, styles.btnGhost, { marginTop: 10 }, (!hasDefault && rates.length === 0) && { opacity: 0.5 }]}
                        disabled={busy || rates.length === 0}
                        onPress={() => generate(true)}
                    >
                        {busy ? <ActivityIndicator color="#214D8A" size="small" /> : <Ionicons name="eye-outline" size={16} color="#214D8A" />}
                        <Text style={[styles.btnText, styles.btnGhostText]}>Xem trước</Text>
                    </TouchableOpacity>

                    {preview ? (
                        <View style={styles.previewBox}>
                            <Text style={styles.previewLine}>Sinh viên xét: <Text style={{ fontWeight: '800' }}>{preview.summary.students}</Text></Text>
                            <Text style={styles.previewLine}>Tạo mới: <Text style={{ fontWeight: '800', color: '#237804' }}>{preview.summary.create}</Text> hoá đơn · {vnd(preview.summary.totalAmount)}</Text>
                            <Text style={styles.previewLine}>Cập nhật: <Text style={{ fontWeight: '800' }}>{preview.summary.update}</Text> · Không đổi: {preview.summary.unchanged}</Text>
                            {preview.summary.skipped ? (
                                <>
                                    <Text style={[styles.previewLine, { color: '#ad4e00' }]}>Bỏ qua {preview.summary.skipped}:</Text>
                                    {(preview.skipped || []).slice(0, 8).map((s: any, i: number) => (
                                        <Text key={i} style={styles.skipLine}>• {s.studentCode} ({s.class}): {s.reason}</Text>
                                    ))}
                                    {preview.summary.skipped > 8 ? <Text style={styles.skipLine}>...và {preview.summary.skipped - 8} sinh viên khác</Text> : null}
                                </>
                            ) : null}
                            <TouchableOpacity
                                style={[styles.btn, styles.btnGreen, { marginTop: 12 }, (busy || preview.summary.create + preview.summary.update === 0) && { opacity: 0.5 }]}
                                disabled={busy || preview.summary.create + preview.summary.update === 0}
                                onPress={() => generate(false)}
                            >
                                <Ionicons name="send" size={15} color="#fff" />
                                <Text style={styles.btnText}>Phát hành</Text>
                            </TouchableOpacity>
                        </View>
                    ) : null}
                </View>
            </ScrollView>

            <PickerDialog
                visible={picker === 'semester'}
                title="Chọn học kỳ"
                options={semesterOptions}
                labelOf={(v) => v}
                onPick={(v) => {
                    setSemester(v);
                    setPicker(null);
                }}
                onClose={() => setPicker(null)}
            />
            <PickerDialog
                visible={picker === 'dept'}
                title="Áp cho ngành"
                options={['', ...departments.map((d) => d._id)]}
                labelOf={(v) => (v ? deptName(v) : 'Mặc định (mọi ngành)')}
                onPick={(v) => {
                    setDeptId(v);
                    setPicker(null);
                }}
                onClose={() => setPicker(null)}
            />
        </>
    );
}

// ================================================================
// HỘP CHỌN DÙNG CHUNG
// ================================================================

function PickerDialog({
    visible,
    title,
    options,
    labelOf,
    onPick,
    onClose,
}: {
    visible: boolean;
    title: string;
    options: string[];
    labelOf: (v: string) => string;
    onPick: (v: string) => void;
    onClose: () => void;
}) {
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <TouchableOpacity style={styles.dialogOverlay} activeOpacity={1} onPress={onClose}>
                <View style={[styles.dialog, { maxWidth: 420 }]}>
                    <Text style={styles.sheetTitle}>{title}</Text>
                    <ScrollView style={{ marginTop: 8 }}>
                        {options.map((o) => (
                            <TouchableOpacity key={o || '__all'} style={styles.pickItem} onPress={() => onPick(o)}>
                                <Text style={styles.pickText}>{labelOf(o)}</Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            </TouchableOpacity>
        </Modal>
    );
}