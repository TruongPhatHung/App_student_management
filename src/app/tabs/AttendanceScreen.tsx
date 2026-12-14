// app/tabs/AttendanceScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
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
import { CameraView, useCameraPermissions } from 'expo-camera';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import { notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_student_attendance';

// ===================== Kiểu dữ liệu =====================

interface AttendanceRow {
    scheduleId: string;
    courseCode?: string;
    courseName?: string;
    scheduleType: 'theory' | 'practice';
    semester: string;

    totalSessions: number;
    present: number;
    late: number;
    excused: number;
    unexcused: number;
    absentTotal: number;

    attendedCount: number;
    attendanceRate: number;
    absentRate: number;

    threshold: number;
    remainingAllowed: number;
    shouldBan: boolean;
    banned: boolean;
}

const TYPE_LABEL: Record<string, string> = {
    theory: 'Lý thuyết',
    practice: 'Thực hành',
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

export default function AttendanceScreen() {
    const { token } = useAuth();

    const [tab, setTab] = useState<'checkin' | 'stats'>('checkin');

    // Nhập mã
    const [code, setCode] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

    // Quét QR
    const [scannerOpen, setScannerOpen] = useState(false);
    const [scanned, setScanned] = useState(false);
    const [permission, requestPermission] = useCameraPermissions();

    // Thống kê
    const [rows, setRows] = useState<AttendanceRow[]>([]);
    const [loading, setLoading] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');

    const authHeaders = useMemo(
        () => ({
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        }),
        [token]
    );

    // ---------- Gửi mã ----------

    const submitCode = useCallback(
        async (rawCode: string, sessionId?: string) => {
            if (submitting) return;

            const clean = rawCode.trim().toUpperCase();
            if (clean.length < 4) {
                setResult({ ok: false, message: 'Mã điểm danh chưa đủ ký tự' });
                return;
            }

            setSubmitting(true);
            setResult(null);
            try {
                const body = await requestJSON(`${API_URL}/attendance/check-in`, {
                    method: 'POST',
                    headers: authHeaders,
                    body: JSON.stringify(sessionId ? { code: clean, sessionId } : { code: clean }),
                });

                setResult({ ok: true, message: body?.message || 'Điểm danh thành công' });
                setCode('');
                // Làm tươi thống kê để sinh viên thấy số thay đổi ngay
                if (tab === 'stats') loadStats();
            } catch (err: any) {
                setResult({ ok: false, message: err.message });
            } finally {
                setSubmitting(false);
            }
        },
        [submitting, authHeaders, tab]
    );

    // ---------- Quét QR ----------

    const openScanner = async () => {
        if (!permission?.granted) {
            const res = await requestPermission();
            if (!res.granted) {
                await notify(
                    'Chưa cấp quyền camera',
                    'Bạn có thể nhập mã bằng tay thay cho quét QR.'
                );
                return;
            }
        }
        setScanned(false);
        setScannerOpen(true);
    };

    const handleBarcode = ({ data }: { data: string }) => {
        if (scanned) return;   // chặn quét nhiều lần trong một lần mở
        setScanned(true);
        setScannerOpen(false);

        // QR chứa JSON { s: sessionId, c: code }. Nếu không phải JSON
        // thì coi cả chuỗi là mã, để vẫn dùng được với QR tự tạo.
        try {
            const parsed = JSON.parse(data);
            if (parsed?.c) {
                submitCode(parsed.c, parsed.s);
                return;
            }
        } catch {
            // không phải JSON — rơi xuống dưới
        }
        submitCode(data);
    };

    // ---------- Thống kê ----------

    const loadStats = useCallback(async () => {
        if (!token) return;
        setLoadError('');
        try {
            const body = await requestJSON(`${API_URL}/attendance/my-attendance`, {
                headers: authHeaders,
            });
            setRows(body?.data || []);
        } catch (err: any) {
            setLoadError(err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token, authHeaders]);

    useEffect(() => {
        if (tab === 'stats') {
            setLoading(true);
            loadStats();
        }
    }, [tab, loadStats]);

    // ---------- Render ----------

    const renderStatRow = ({ item }: { item: AttendanceRow }) => {
        const danger = item.banned || item.shouldBan;
        const warning = !danger && item.remainingAllowed <= 1;

        return (
            <View
                style={[
                    styles.statCard,
                    danger && styles.statCardDanger,
                    warning && styles.statCardWarning,
                ]}
            >
                <View style={styles.statHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.courseName} numberOfLines={2}>
                            {item.courseName || 'Môn học'}
                        </Text>
                        <Text style={styles.courseMeta}>
                            {item.courseCode || ''} · {TYPE_LABEL[item.scheduleType]}
                        </Text>
                    </View>

                    {item.banned ? (
                        <View style={styles.bannedChip}>
                            <Text style={styles.bannedChipText}>Cấm thi</Text>
                        </View>
                    ) : null}
                </View>

                {/* Thanh tỷ lệ */}
                <View style={styles.barTrack}>
                    <View
                        style={[
                            styles.barFill,
                            { width: `${Math.round(item.attendanceRate * 100)}%` },
                            danger && styles.barFillDanger,
                        ]}
                    />
                </View>
                <Text style={styles.rateText}>
                    Tham dự {percent(item.attendanceRate)} ({item.attendedCount}/
                    {item.totalSessions} buổi)
                </Text>

                {/* Bốn con số */}
                <View style={styles.numbersRow}>
                    <View style={styles.numberBox}>
                        <Text style={[styles.numberValue, { color: '#237804' }]}>
                            {item.present}
                        </Text>
                        <Text style={styles.numberLabel}>Có mặt</Text>
                    </View>
                    <View style={styles.numberBox}>
                        <Text style={[styles.numberValue, { color: '#ad6800' }]}>{item.late}</Text>
                        <Text style={styles.numberLabel}>Đi trễ</Text>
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

                {/* Dòng quyết định cấm thi */}
                <View style={[styles.thresholdBox, danger && styles.thresholdBoxDanger]}>
                    <Ionicons
                        name={danger ? 'alert-circle' : warning ? 'warning-outline' : 'shield-checkmark-outline'}
                        size={16}
                        color={danger ? '#a8071a' : warning ? '#ad6800' : '#237804'}
                    />
                    <Text
                        style={[
                            styles.thresholdText,
                            danger && styles.thresholdTextDanger,
                            warning && styles.thresholdTextWarning,
                        ]}
                    >
                        {item.banned
                            ? 'Bạn đã bị cấm thi môn này'
                            : item.shouldBan
                                ? `Vắng không phép ${item.unexcused}/${item.threshold} — đang bị đề nghị cấm thi`
                                : item.remainingAllowed <= 1
                                    ? `Chỉ còn được vắng ${item.remainingAllowed} buổi không phép`
                                    : `Còn được vắng ${item.remainingAllowed} buổi không phép`}
                    </Text>
                </View>

                {item.excused > 0 && (
                    <Text style={styles.excusedNote}>
                        {item.excused} buổi vắng có phép không tính vào ngưỡng cấm thi
                    </Text>
                )}
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader
                title="Điểm danh"
                backFallback="/tabs/HomeScreen"
                actions={
                    tab === 'stats'
                        ? [
                            {
                                icon: 'refresh-outline',
                                onPress: () => {
                                    setRefreshing(true);
                                    loadStats();
                                },
                            },
                        ]
                        : []
                }
            />

            {/* Tab */}
            <View style={styles.tabBar}>
                <TouchableOpacity
                    style={[styles.tab, tab === 'checkin' && styles.tabActive]}
                    onPress={() => setTab('checkin')}
                >
                    <Text style={[styles.tabText, tab === 'checkin' && styles.tabTextActive]}>
                        Điểm danh
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, tab === 'stats' && styles.tabActive]}
                    onPress={() => setTab('stats')}
                >
                    <Text style={[styles.tabText, tab === 'stats' && styles.tabTextActive]}>
                        Thống kê
                    </Text>
                </TouchableOpacity>
            </View>

            {/* ===== Tab nhập mã ===== */}
            {tab === 'checkin' ? (
                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    <ScrollView
                        style={styles.container}
                        contentContainerStyle={styles.checkinContent}
                        keyboardShouldPersistTaps="handled"
                    >
                        <Ionicons
                            name="qr-code-outline"
                            size={64}
                            color="#214D8A"
                            style={{ alignSelf: 'center', marginBottom: 8 }}
                        />

                        <Text style={styles.checkinTitle}>Nhập mã điểm danh</Text>
                        <Text style={styles.checkinHint}>
                            Mã gồm 6 ký tự hiện trên màn hình của giảng viên và đổi sau vài chục
                            giây.
                        </Text>

                        <TextInput
                            style={styles.codeInput}
                            value={code}
                            onChangeText={(v) => {
                                setCode(v.toUpperCase());
                                setResult(null);
                            }}
                            placeholder="A1B2C3"
                            placeholderTextColor="#ccc"
                            autoCapitalize="characters"
                            autoCorrect={false}
                            maxLength={8}
                        />

                        <TouchableOpacity
                            style={[styles.submitButton, submitting && styles.buttonDisabled]}
                            onPress={() => submitCode(code)}
                            disabled={submitting || code.trim().length < 4}
                        >
                            {submitting ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={styles.submitButtonText}>Điểm danh</Text>
                            )}
                        </TouchableOpacity>

                        <View style={styles.dividerRow}>
                            <View style={styles.dividerLine} />
                            <Text style={styles.dividerText}>hoặc</Text>
                            <View style={styles.dividerLine} />
                        </View>

                        <TouchableOpacity style={styles.scanButton} onPress={openScanner}>
                            <Ionicons name="scan-outline" size={20} color="#214D8A" />
                            <Text style={styles.scanButtonText}>Quét mã QR</Text>
                        </TouchableOpacity>

                        {result && (
                            <View
                                style={[
                                    styles.resultBox,
                                    result.ok ? styles.resultOk : styles.resultFail,
                                ]}
                            >
                                <Ionicons
                                    name={result.ok ? 'checkmark-circle' : 'close-circle'}
                                    size={22}
                                    color={result.ok ? '#237804' : '#a8071a'}
                                />
                                <Text
                                    style={[
                                        styles.resultText,
                                        { color: result.ok ? '#237804' : '#a8071a' },
                                    ]}
                                >
                                    {result.message}
                                </Text>
                            </View>
                        )}
                    </ScrollView>
                </KeyboardAvoidingView>
            ) : (
                /* ===== Tab thống kê ===== */
                loading ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : (
                    <FlatList
                        data={rows}
                        keyExtractor={(item) => item.scheduleId}
                        renderItem={renderStatRow}
                        contentContainerStyle={styles.listContent}
                        refreshControl={
                            <RefreshControl
                                refreshing={refreshing}
                                onRefresh={() => {
                                    setRefreshing(true);
                                    loadStats();
                                }}
                            />
                        }
                        ListHeaderComponent={
                            loadError ? (
                                <TouchableOpacity style={styles.errorBanner} onPress={loadStats}>
                                    <Ionicons name="warning-outline" size={16} color="#ad6800" />
                                    <Text style={styles.errorBannerText}>{loadError}</Text>
                                </TouchableOpacity>
                            ) : null
                        }
                        ListEmptyComponent={
                            <View style={styles.centerBox}>
                                <Ionicons name="bar-chart-outline" size={52} color="#ccc" />
                                <Text style={styles.emptyText}>Chưa có dữ liệu điểm danh</Text>
                                <Text style={styles.emptySubText}>
                                    Số liệu xuất hiện sau khi giảng viên chốt buổi học đầu tiên
                                </Text>
                            </View>
                        }
                    />
                )
            )}

            {/* Modal quét QR */}
            <Modal
                visible={scannerOpen}
                animationType="slide"
                onRequestClose={() => setScannerOpen(false)}
            >
                <View style={styles.scannerContainer}>
                    <CameraView
                        style={{ flex: 1 }}
                        facing="back"
                        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                        onBarcodeScanned={scanned ? undefined : handleBarcode}
                    />

                   <View style={[styles.scannerOverlay, { pointerEvents: 'none' }]}>
                        <View style={styles.scannerFrame} />
                        <Text style={styles.scannerHint}>
                            Đưa mã QR của giảng viên vào khung
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={styles.scannerClose}
                        onPress={() => setScannerOpen(false)}
                    >
                        <Ionicons name="close" size={26} color="#fff" />
                    </TouchableOpacity>
                </View>
            </Modal>
        </SafeAreaView>
    );
}