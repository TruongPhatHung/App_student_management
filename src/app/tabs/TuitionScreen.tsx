// app/tabs/TuitionScreen.tsx — Học phí & công nợ của sinh viên
//
// Thanh toán VNPay:
//   - Web       : chuyển cả trang sang VNPay, xong quay về đúng trang này kèm
//                 ?payment=success|failed
//   - Điện thoại: mở trình duyệt trong app; VNPay xong thì tự đóng và quay lại
//
// Cần cài: npx expo install expo-web-browser expo-linking expo-clipboard

import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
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
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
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
} from '../../utils/money';

interface Methods {
    vnpay: boolean;
    transfer: { enabled: boolean; bankName?: string; accountNo?: string; accountName?: string };
    minAmount: number;
}

interface Summary {
    totalDue: number;
    totalPaid: number;
    totalRemaining: number;
    overdueCount: number;
    nextDue: string | null;
}

interface TransferInfo {
    paymentId: string;
    ref: string;
    amount: number;
    qrUrl: string;
    bankName: string;
    accountNo: string;
    accountName: string;
}


/** Thanh tiến độ chạy dần từ 0 lúc mở trang */
function ProgressBar({ ratio }: { ratio: number }) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, { toValue: Math.max(0, Math.min(1, ratio)), duration: 700, useNativeDriver: false }).start();
    }, [ratio, v]);
    return (
        <View style={styles.progressTrack}>
            <Animated.View
                style={[styles.progressFill, { width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
            />
        </View>
    );
}

export default function TuitionScreen() {
    const { token } = useAuth();
    const params = useLocalSearchParams<{ payment?: string; message?: string }>();

    const [invoices, setInvoices] = useState<Invoice[]>([]);
    const [summary, setSummary] = useState<Summary | null>(null);
    const [methods, setMethods] = useState<Methods | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

    // Bảng thanh toán
    const [paying, setPaying] = useState<Invoice | null>(null);
    const [amountText, setAmountText] = useState('');
    const [method, setMethod] = useState<'vnpay' | 'transfer'>('vnpay');
    const [busy, setBusy] = useState(false);
    const [transfer, setTransfer] = useState<TransferInfo | null>(null);

    const load = useCallback(async () => {
        if (!token) return;
        try {
            const body = await api(`${API_URL}/tuition/my`, token);
            setInvoices(body.data || []);
            setSummary(body.summary);
            setMethods(body.methods);
            // Mở sẵn hoá đơn còn nợ gần hạn nhất
            setExpanded((cur) => cur ?? (body.data || []).find((i: Invoice) => i.remaining > 0)?._id ?? null);
        } catch (e: any) {
            notify('Không tải được học phí', e.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token]);

    useEffect(() => {
        load();
    }, [load]);

    // Web: VNPay quay về trang này kèm ?payment=...
    useEffect(() => {
        if (!params.payment) return;
        setResult({
            ok: params.payment === 'success',
            message: params.message || (params.payment === 'success' ? 'Thanh toán thành công' : 'Thanh toán không thành công'),
        });
        load();
        // Xoá tham số khỏi URL để F5 không hiện lại thông báo cũ
        router.setParams({ payment: undefined, message: undefined, ref: undefined } as any);
    }, [params.payment, params.message, load]);

    const openInvoices = useMemo(() => invoices.filter((i) => i.status !== 'cancelled'), [invoices]);
    const paidRatio = summary && summary.totalDue > 0 ? summary.totalPaid / summary.totalDue : 0;

    // ---------- Thanh toán ----------

    const openPay = (inv: Invoice) => {
        setPaying(inv);
        setAmountText(String(inv.remaining));
        setTransfer(null);
        setMethod(methods?.vnpay ? 'vnpay' : 'transfer');
    };

    const closePay = () => {
        setPaying(null);
        setTransfer(null);
        if (transfer) load();
    };

    const amount = parseVnd(amountText);
    const min = Math.min(methods?.minAmount || 10000, paying?.remaining || 0);
    const amountError = !paying
        ? ''
        : amount <= 0
            ? 'Nhập số tiền'
            : amount < min
                ? `Tối thiểu ${vnd(min)}`
                : amount > paying.remaining
                    ? `Không vượt quá ${vnd(paying.remaining)}`
                    : '';

    const payVnpay = async () => {
        if (!paying) return;
        setBusy(true);
        try {
            // Nơi VNPay trả người dùng về sau khi thanh toán
            const appReturn =
                Platform.OS === 'web'
                    ? `${window.location.origin}/tabs/TuitionScreen`
                    : Linking.createURL('/tabs/TuitionScreen');

            const body = await api(`${API_URL}/payments/vnpay`, token, {
                method: 'POST',
                body: JSON.stringify({ invoiceId: paying._id, amount, appReturn }),
            });
            const url: string = body.data.paymentUrl;

            if (Platform.OS === 'web') {
                window.location.href = url;
                return;
            }

            setPaying(null);
            const r = await WebBrowser.openAuthSessionAsync(url, appReturn);
            if (r.type === 'success' && r.url) {
                const q = Linking.parse(r.url).queryParams || {};
                setResult({
                    ok: q.payment === 'success',
                    message: String(q.message || (q.payment === 'success' ? 'Thanh toán thành công' : 'Thanh toán không thành công')),
                });
            }
            load();
        } catch (e: any) {
            notify('Không mở được VNPay', e.message);
        } finally {
            setBusy(false);
        }
    };

    const createTransfer = async () => {
        if (!paying) return;
        setBusy(true);
        try {
            const body = await api(`${API_URL}/payments/transfer`, token, {
                method: 'POST',
                body: JSON.stringify({ invoiceId: paying._id, amount }),
            });
            setTransfer(body.data);
        } catch (e: any) {
            notify('Không tạo được lệnh chuyển khoản', e.message);
        } finally {
            setBusy(false);
        }
    };

    const cancelTransfer = async (paymentId: string) => {
        const ok = await confirmAction('Huỷ lệnh chuyển khoản', 'Chỉ huỷ khi bạn CHƯA chuyển tiền.', 'Huỷ lệnh', 'Không');
        if (!ok) return;
        try {
            await api(`${API_URL}/payments/${paymentId}/cancel`, token, { method: 'PATCH' });
            load();
        } catch (e: any) {
            notify('Không huỷ được', e.message);
        }
    };

    const copy = async (text: string, what: string) => {
        await Clipboard.setStringAsync(text);
        notify('Đã sao chép', what);
    };

    // ---------- Render ----------

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader
                    title="Học phí"
                    backFallback="/tabs/HomeScreen"
                    actions={[{ icon: 'refresh-outline', onPress: () => { setRefreshing(true); load(); } }]}
                />

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : (
                    <ScrollView
                        contentContainerStyle={styles.content}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
                    >
                        {/* Kết quả thanh toán vừa xong */}
                        {result ? (
                            <View style={[styles.resultBox, result.ok ? styles.resultOk : styles.resultFail]}>
                                <Ionicons
                                    name={result.ok ? 'checkmark-circle' : 'close-circle'}
                                    size={22}
                                    color={result.ok ? '#237804' : '#a8071a'}
                                />
                                <Text style={[styles.resultText, { color: result.ok ? '#237804' : '#a8071a' }]}>
                                    {result.message}
                                </Text>
                                <TouchableOpacity onPress={() => setResult(null)} hitSlop={10}>
                                    <Ionicons name="close" size={18} color="#8a94a6" />
                                </TouchableOpacity>
                            </View>
                        ) : null}

                        {/* ===== Tổng quan ===== */}
                        <View style={styles.hero}>
                            <View style={styles.heroBlob} />
                            <Text style={styles.heroLabel}>Tổng còn phải đóng</Text>
                            <Text style={styles.heroAmount}>{vnd(summary?.totalRemaining)}</Text>

                            {summary && summary.totalDue > 0 ? (
                                <>
                                    <ProgressBar ratio={paidRatio} />
                                    <View style={styles.heroRow}>
                                        <Text style={styles.heroSmall}>Đã đóng {vnd(summary.totalPaid)}</Text>
                                        <Text style={styles.heroSmall}>/ {vnd(summary.totalDue)}</Text>
                                    </View>
                                </>
                            ) : null}

                            {summary?.overdueCount ? (
                                <View style={styles.heroAlert}>
                                    <Ionicons name="alert-circle" size={15} color="#fff" />
                                    <Text style={styles.heroAlertText}>
                                        {summary.overdueCount} khoản đã quá hạn — đóng sớm để tránh ảnh hưởng đăng ký học
                                    </Text>
                                </View>
                            ) : summary?.nextDue ? (
                                <View style={styles.heroDue}>
                                    <Ionicons name="calendar-outline" size={14} color="rgba(255,255,255,0.85)" />
                                    <Text style={styles.heroDueText}>Hạn gần nhất {dmy(summary.nextDue)}</Text>
                                </View>
                            ) : summary && summary.totalDue > 0 ? (
                                <View style={styles.heroDue}>
                                    <Ionicons name="checkmark-done" size={14} color="#b7eb8f" />
                                    <Text style={styles.heroDueText}>Bạn đã đóng đủ học phí</Text>
                                </View>
                            ) : null}
                        </View>

                        {/* ===== Hoá đơn ===== */}
                        <Text style={styles.sectionTitle}>Hoá đơn theo học kỳ</Text>

                        {invoices.length === 0 ? (
                            <View style={styles.empty}>
                                <Ionicons name="receipt-outline" size={48} color="#c3d0e4" />
                                <Text style={styles.emptyText}>Chưa có hoá đơn học phí nào</Text>
                            </View>
                        ) : (
                            invoices.map((inv) => {
                                const st = INVOICE_STATUS[inv.status];
                                const open = expanded === inv._id;
                                const pendingTransfer = (inv.payments || []).find((p) => p.method === 'transfer' && p.status === 'pending');
                                return (
                                    <View key={inv._id} style={[styles.invCard, inv.overdue && styles.invOverdue]}>
                                        <Pressable onPress={() => setExpanded(open ? null : inv._id)}>
                                            <View style={styles.invTop}>
                                                <View style={{ flex: 1 }}>
                                                    <Text style={styles.invSemester}>{inv.semester}</Text>
                                                    <Text style={styles.invCode}>{inv.code}</Text>
                                                </View>
                                                <View style={[styles.badge, { backgroundColor: st.bg }]}>
                                                    <Text style={[styles.badgeText, { color: st.color }]}>{st.label}</Text>
                                                </View>
                                            </View>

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
                                                    <Text style={[styles.invNumValue, { color: inv.remaining ? '#a8071a' : '#8a94a6' }]}>
                                                        {vnd(inv.remaining)}
                                                    </Text>
                                                </View>
                                            </View>

                                            <View style={styles.invMetaRow}>
                                                <Text style={[styles.invMeta, inv.overdue && { color: '#a8071a', fontWeight: '700' }]}>
                                                    {inv.overdue ? 'Quá hạn ' : 'Hạn nộp '}
                                                    {dmy(inv.dueDate)} · {inv.totalCredits} tín chỉ
                                                </Text>
                                                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={17} color="#8a94a6" />
                                            </View>
                                        </Pressable>

                                        {open ? (
                                            <View style={styles.invBody}>
                                                {inv.items.map((it) => (
                                                    <View key={it.courseCode} style={styles.itemRow}>
                                                        <View style={{ flex: 1 }}>
                                                            <Text style={styles.itemName} numberOfLines={1}>{it.courseName}</Text>
                                                            <Text style={styles.itemMeta}>
                                                                {it.courseCode} · {it.credits} TC × {vnd(it.unitPrice)}
                                                            </Text>
                                                        </View>
                                                        <Text style={styles.itemAmount}>{vnd(it.amount)}</Text>
                                                    </View>
                                                ))}
                                                {inv.adjustments.map((a) => (
                                                    <View key={a._id} style={styles.itemRow}>
                                                        <Text style={[styles.itemName, { flex: 1 }]}>{a.label}</Text>
                                                        <Text style={[styles.itemAmount, { color: a.amount < 0 ? '#237804' : '#a8071a' }]}>
                                                            {a.amount > 0 ? '+' : ''}
                                                            {vnd(a.amount)}
                                                        </Text>
                                                    </View>
                                                ))}

                                                {(inv.payments || []).length > 0 ? (
                                                    <>
                                                        <Text style={styles.subTitle}>Lịch sử thanh toán</Text>
                                                        {(inv.payments || []).map((p) => {
                                                            const ps = PAYMENT_STATUS[p.status];
                                                            return (
                                                                <View key={p._id} style={styles.payRow}>
                                                                    <Ionicons name={PAYMENT_METHOD[p.method].icon} size={17} color="#5b6b85" />
                                                                    <View style={{ flex: 1 }}>
                                                                        <Text style={styles.payLine}>
                                                                            {PAYMENT_METHOD[p.method].label} · {vnd(p.amount)}
                                                                        </Text>
                                                                        <Text style={styles.payMeta}>
                                                                            {dateTime(p.createdAt)} · {p.ref}
                                                                            {p.status === 'rejected' && p.note ? ` · ${p.note}` : ''}
                                                                        </Text>
                                                                    </View>
                                                                    <Text style={[styles.payStatus, { color: ps.color }]}>{ps.label}</Text>
                                                                    {p.method === 'transfer' && p.status === 'pending' ? (
                                                                        <TouchableOpacity onPress={() => cancelTransfer(p._id)} hitSlop={8}>
                                                                            <Ionicons name="close-circle-outline" size={18} color="#a8071a" />
                                                                        </TouchableOpacity>
                                                                    ) : null}
                                                                </View>
                                                            );
                                                        })}
                                                    </>
                                                ) : null}

                                                {pendingTransfer ? (
                                                    <View style={styles.pendingNote}>
                                                        <Ionicons name="hourglass-outline" size={14} color="#d46b08" />
                                                        <Text style={styles.pendingNoteText}>
                                                            Lệnh chuyển khoản {vnd(pendingTransfer.amount)} đang chờ phòng tài vụ xác nhận
                                                        </Text>
                                                    </View>
                                                ) : null}
                                            </View>
                                        ) : null}

                                        {inv.remaining > 0 && inv.status !== 'cancelled' ? (
                                            <TouchableOpacity style={styles.payBtn} onPress={() => openPay(inv)} activeOpacity={0.85}>
                                                <Ionicons name="wallet-outline" size={17} color="#fff" />
                                                <Text style={styles.payBtnText}>Thanh toán</Text>
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>
                                );
                            })
                        )}

                        {openInvoices.length > 0 ? (
                            <Text style={styles.foot}>
                                Có thắc mắc về học phí, liên hệ phòng Kế hoạch – Tài vụ kèm mã hoá đơn.
                            </Text>
                        ) : null}
                    </ScrollView>
                )}

                {/* ================= BẢNG THANH TOÁN ================= */}
                <Modal visible={!!paying} transparent animationType="slide" onRequestClose={closePay}>
                    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                        <View style={styles.sheet}>
                            <View style={styles.sheetHead}>
                                <Text style={styles.sheetTitle}>{transfer ? 'Chuyển khoản' : 'Thanh toán học phí'}</Text>
                                <TouchableOpacity onPress={closePay} hitSlop={10}>
                                    <Ionicons name="close" size={22} color="#5b6b85" />
                                </TouchableOpacity>
                            </View>

                            {paying && !transfer ? (
                                <ScrollView keyboardShouldPersistTaps="handled">
                                    <Text style={styles.sheetSub}>
                                        {paying.semester} · còn nợ {vnd(paying.remaining)}
                                    </Text>

                                    <Text style={styles.label}>Số tiền</Text>
                                    <View style={[styles.amountBox, !!amountError && styles.amountBoxError]}>
                                        <TextInput
                                            style={styles.amountInput}
                                            keyboardType="number-pad"
                                            value={amount ? vnd(amount, '') : ''}
                                            onChangeText={setAmountText}
                                            placeholder="0"
                                            placeholderTextColor="#b0b8c6"
                                        />
                                        <Text style={styles.amountUnit}>đ</Text>
                                    </View>
                                    {amountError ? <Text style={styles.amountErr}>{amountError}</Text> : null}

                                    <View style={styles.chips}>
                                        {[
                                            { label: 'Đóng hết', value: paying.remaining },
                                            { label: '50%', value: Math.ceil(paying.remaining / 2 / 1000) * 1000 },
                                        ]
                                            .filter((c) => c.value >= min)
                                            .map((c) => (
                                                <TouchableOpacity
                                                    key={c.label}
                                                    style={[styles.chip, amount === c.value && styles.chipOn]}
                                                    onPress={() => setAmountText(String(c.value))}
                                                >
                                                    <Text style={[styles.chipText, amount === c.value && styles.chipTextOn]}>
                                                        {c.label} · {vnd(c.value)}
                                                    </Text>
                                                </TouchableOpacity>
                                            ))}
                                    </View>

                                    <Text style={styles.label}>Phương thức</Text>
                                    {(
                                        [
                                            {
                                                key: 'vnpay' as const,
                                                icon: 'card' as const,
                                                title: 'VNPay',
                                                desc: 'Thẻ ATM, QR ngân hàng — cập nhật ngay',
                                                enabled: !!methods?.vnpay,
                                            },
                                            {
                                                key: 'transfer' as const,
                                                icon: 'qr-code' as const,
                                                title: 'Chuyển khoản',
                                                desc: 'Quét VietQR — chờ phòng tài vụ xác nhận',
                                                enabled: !!methods?.transfer?.enabled,
                                            },
                                        ]
                                    ).map((m) => (
                                        <TouchableOpacity
                                            key={m.key}
                                            style={[styles.method, method === m.key && styles.methodOn, !m.enabled && styles.methodOff]}
                                            disabled={!m.enabled}
                                            onPress={() => setMethod(m.key)}
                                        >
                                            <View style={[styles.methodIcon, method === m.key && styles.methodIconOn]}>
                                                <Ionicons name={m.icon} size={20} color={method === m.key ? '#fff' : '#214D8A'} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.methodTitle}>{m.title}</Text>
                                                <Text style={styles.methodDesc}>{m.enabled ? m.desc : 'Chưa được cấu hình'}</Text>
                                            </View>
                                            <Ionicons
                                                name={method === m.key ? 'radio-button-on' : 'radio-button-off'}
                                                size={20}
                                                color={method === m.key ? '#214D8A' : '#c3cad6'}
                                            />
                                        </TouchableOpacity>
                                    ))}

                                    <TouchableOpacity
                                        style={[styles.submit, (!!amountError || busy) && { opacity: 0.5 }]}
                                        disabled={!!amountError || busy}
                                        onPress={method === 'vnpay' ? payVnpay : createTransfer}
                                    >
                                        {busy ? (
                                            <ActivityIndicator color="#fff" size="small" />
                                        ) : (
                                            <Ionicons name={method === 'vnpay' ? 'lock-closed' : 'qr-code'} size={16} color="#fff" />
                                        )}
                                        <Text style={styles.submitText}>
                                            {method === 'vnpay' ? `Thanh toán ${vnd(amount)}` : 'Tạo mã chuyển khoản'}
                                        </Text>
                                    </TouchableOpacity>
                                    {method === 'vnpay' ? (
                                        <Text style={styles.secureNote}>
                                            Bạn sẽ được chuyển sang cổng VNPay. App không lưu thông tin thẻ.
                                        </Text>
                                    ) : null}
                                </ScrollView>
                            ) : null}

                            {transfer ? (
                                <ScrollView>
                                    <View style={styles.qrWrap}>
                                        <Image source={{ uri: transfer.qrUrl }} style={styles.qr} resizeMode="contain" />
                                    </View>
                                    <Text style={styles.qrHint}>Mở app ngân hàng, quét mã — số tiền và nội dung đã điền sẵn</Text>

                                    {[
                                        { k: 'Ngân hàng', v: transfer.bankName },
                                        { k: 'Số tài khoản', v: transfer.accountNo, copy: true },
                                        { k: 'Chủ tài khoản', v: transfer.accountName },
                                        { k: 'Số tiền', v: vnd(transfer.amount), raw: String(transfer.amount), copy: true },
                                        { k: 'Nội dung', v: transfer.ref, copy: true, strong: true },
                                    ].map((row) => (
                                        <View key={row.k} style={styles.bankRow}>
                                            <Text style={styles.bankKey}>{row.k}</Text>
                                            <Text style={[styles.bankVal, row.strong && styles.bankValStrong]} selectable>
                                                {row.v}
                                            </Text>
                                            {row.copy ? (
                                                <TouchableOpacity onPress={() => copy(row.raw || row.v, row.k)} hitSlop={8}>
                                                    <Ionicons name="copy-outline" size={17} color="#214D8A" />
                                                </TouchableOpacity>
                                            ) : null}
                                        </View>
                                    ))}

                                    <View style={styles.warnBox}>
                                        <Ionicons name="information-circle" size={16} color="#d46b08" />
                                        <Text style={styles.warnText}>
                                            Ghi ĐÚNG nội dung <Text style={{ fontWeight: '800' }}>{transfer.ref}</Text> để phòng tài vụ đối
                                            chiếu. Học phí được cập nhật sau khi xác nhận.
                                        </Text>
                                    </View>

                                    <TouchableOpacity style={styles.submit} onPress={closePay}>
                                        <Ionicons name="checkmark" size={17} color="#fff" />
                                        <Text style={styles.submitText}>Tôi đã chuyển khoản</Text>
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