// app/lecturer/LE_GradeEntryScreen.tsx — Nhập điểm lớp mình dạy
//
// Hai trạng thái trong một màn: chọn lớp học phần, rồi nhập điểm.
// Dùng chung style với màn nhập điểm bên admin.

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    RefreshControl,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { downloadWithAuth } from '../../utils/files';
import AppHeader from '../../components/AppHeader';
import Head from 'expo-router/head';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_grade_entry';

// ===================== Kiểu dữ liệu =====================

interface Course {
    _id: string;
    courseCode?: string;
    courseName?: string;
    credits?: number;
}

interface ClassItem {
    _id: string;                 // scheduleId
    courseId?: Course;
    targetClass: string;
    targetGroup?: string;
    type: 'theory' | 'practice' | 'exam';
    semester: string;
}

interface ServerRow {
    studentId: string;
    studentCode: string;
    fullName: string;
    midtermScore: number | null;
    finalScore: number | null;
    banned: boolean;
}

/** Dòng trên màn: giữ điểm dạng chuỗi để người dùng gõ tự nhiên */
interface Row {
    studentId: string;
    studentCode: string;
    fullName: string;
    banned: boolean;
    midterm: string;
    final: string;
    original: { midterm: string; final: string };
}

const TYPE_LABEL: Record<string, string> = {
    theory: 'Lý thuyết',
    practice: 'Thực hành',
};

const GROUP_LABEL: Record<string, string> = {
    group1: 'Nhóm 1',
    group2: 'Nhóm 2',
};

/** Điểm tổng kết: 30% giữa kỳ + 70% cuối kỳ. Đổi tỉ lệ ở đây nếu trường khác. */
const MIDTERM_WEIGHT = 0.4;

// ===================== Tiện ích =====================

const parseScore = (v: string): number | null => {
    const t = v.trim();
    if (t === '') return null;
    const n = Number(t.replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
};

const scoreValid = (v: string): boolean => {
    const n = parseScore(v);
    return n === null || (!Number.isNaN(n) && n >= 0 && n <= 10);
};

const finalAverage = (m: string, f: string): number | null => {
    const mn = parseScore(m);
    const fn = parseScore(f);
    if (mn === null || fn === null || Number.isNaN(mn) || Number.isNaN(fn)) return null;
    return Math.floor((mn * MIDTERM_WEIGHT + fn * (1 - MIDTERM_WEIGHT)) * 10) / 10;
};

const toText = (n: number | null): string => (n === null || n === undefined ? '' : String(n));

/** Đọc body một lần, parse an toàn kể cả khi server trả HTML lỗi */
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

export default function LE_GradeEntryScreen() {
    const { token } = useAuth();

    const [classes, setClasses] = useState<ClassItem[]>([]);
    const [selected, setSelected] = useState<ClassItem | null>(null);

    const [rows, setRows] = useState<Row[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingRows, setLoadingRows] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    const authHeaders = useMemo(
        () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
        [token]
    );

    // ---------- Danh sách lớp học phần ----------

    const loadClasses = useCallback(async () => {
        try {
            const body = await requestJSON(`${API_URL}/lecturer/my-classes`, {
                headers: authHeaders,
            });

            const list: ClassItem[] = (body?.data || []).filter((s: any) => s.type !== 'exam');

            // Một môn có nhiều buổi — gộp lại thành một lớp học phần
            const seen = new Set<string>();
            const unique = list.filter((s) => {
                const key = `${s.courseId?._id}-${s.targetClass}-${s.type}-${s.targetGroup}-${s.semester}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });

            setClasses(unique);
            setLoadError('');
        } catch (err: any) {
            setLoadError(err.message);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [authHeaders]);

    useEffect(() => {
        if (!token) return;
        loadClasses();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    // ---------- Điểm của một lớp ----------

    const loadRows = useCallback(
        async (cls: ClassItem) => {
            setLoadingRows(true);
            setLoadError('');
            try {
                const body = await requestJSON(
                    `${API_URL}/lecturer/classes/${cls._id}/grades`,
                    { headers: authHeaders }
                );

                const server: ServerRow[] = body?.data?.rows || [];
                setRows(
                    server.map((r) => {
                        const m = toText(r.midtermScore);
                        const f = toText(r.finalScore);
                        return {
                            studentId: r.studentId,
                            studentCode: r.studentCode,
                            fullName: r.fullName,
                            banned: !!r.banned,
                            midterm: m,
                            final: f,
                            original: { midterm: m, final: f },
                        };
                    })
                );
            } catch (err: any) {
                setLoadError(err.message);
                setRows([]);
            } finally {
                setLoadingRows(false);
                setRefreshing(false);
            }
        },
        [authHeaders]
    );

    useEffect(() => {
        if (selected) loadRows(selected);
    }, [selected, loadRows]);

    // ---------- Sửa và lưu ----------

    const setCell = (studentId: string, key: 'midterm' | 'final', value: string) => {
        setRows((prev) =>
            prev.map((r) => (r.studentId === studentId ? { ...r, [key]: value } : r))
        );
    };

    const changed = useMemo(
        () => rows.filter((r) => r.midterm !== r.original.midterm || r.final !== r.original.final),
        [rows]
    );

    const invalid = useMemo(
        () => rows.filter((r) => !scoreValid(r.midterm) || !scoreValid(r.final)),
        [rows]
    );

    const bannedCount = useMemo(() => rows.filter((r) => r.banned).length, [rows]);

    const handleSave = async () => {
        if (saving || changed.length === 0 || !selected) return;

        if (invalid.length > 0) {
            return notify(
                'Điểm không hợp lệ',
                `${invalid.length} dòng có điểm ngoài khoảng 0–10 hoặc không phải số.`
            );
        }

        const ok = await confirmAction(
            'Lưu điểm',
            `Lưu ${changed.length} dòng điểm môn ${selected.courseId?.courseName}, lớp ${selected.targetClass}, ${selected.semester}?`,
            'Lưu',
            'Huỷ'
        );
        if (!ok) return;

        setSaving(true);
        try {
            const body = await requestJSON(
                `${API_URL}/lecturer/classes/${selected._id}/grades`,
                {
                    method: 'POST',
                    headers: authHeaders,
                    body: JSON.stringify({
                        rows: changed.map((r) => ({
                            studentId: r.studentId,
                            midtermScore: r.midterm,
                            finalScore: r.final,
                        })),
                    }),
                }
            );

            let msg = body?.message || 'Đã lưu điểm';
            if (Array.isArray(body?.failed) && body.failed.length > 0) {
                msg +=
                    '\n\nBỏ qua:\n' +
                    body.failed.slice(0, 5).map((f: any) => `• ${f.reason}`).join('\n');
            }

            await notify('Đã lưu', msg);
            await loadRows(selected);
        } catch (err: any) {
            await notify('Không lưu được', err.message);
        } finally {
            setSaving(false);
        }
    };

    // ---------- Render ----------

    const renderClassCard = ({ item }: { item: ClassItem }) => (
        <TouchableOpacity style={styles.classCard} onPress={() => setSelected(item)}>
            <View style={{ flex: 1 }}>
                <Text style={styles.className} numberOfLines={2}>
                    {item.courseId?.courseName || 'Môn học'}
                </Text>
                <Text style={styles.classMeta}>
                    {item.courseId?.courseCode || ''} · Lớp {item.targetClass}
                    {item.targetGroup && item.targetGroup !== 'all'
                        ? ` · ${GROUP_LABEL[item.targetGroup] || item.targetGroup}`
                        : ''}
                </Text>
                <Text style={styles.classMeta}>
                    {TYPE_LABEL[item.type] || item.type} · {item.semester}
                </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#ccc" />
        </TouchableOpacity>
    );

    const renderRow = ({ item, index }: { item: Row; index: number }) => {
        const avg = finalAverage(item.midterm, item.final);
        const mBad = !scoreValid(item.midterm);
        const fBad = !scoreValid(item.final);
        const edited =
            item.midterm !== item.original.midterm || item.final !== item.original.final;

        return (
            <View style={[styles.row, edited && styles.rowEdited]}>
                <Text style={styles.rowIndex}>{index + 1}</Text>

                <View style={{ flex: 1 }}>
                    <Text style={styles.rowName} numberOfLines={1}>
                        {item.fullName}
                    </Text>
                    <Text style={styles.rowCode}>
                        {item.studentCode}
                        {item.banned ? '  · Cấm thi' : ''}
                    </Text>
                </View>

                <TextInput
                    style={[styles.scoreInput, mBad && styles.scoreInputBad]}
                    value={item.midterm}
                    onChangeText={(v) => setCell(item.studentId, 'midterm', v)}
                    placeholder="—"
                    placeholderTextColor="#ccc"
                    keyboardType="decimal-pad"
                    maxLength={4}
                />

                {/* Bị cấm thi thì không có điểm cuối kỳ để nhập */}
                {item.banned ? (
                    <View style={[styles.scoreInput, styles.scoreInputLocked]}>
                        <Ionicons name="lock-closed" size={14} color="#a8071a" />
                    </View>
                ) : (
                    <TextInput
                        style={[styles.scoreInput, fBad && styles.scoreInputBad]}
                        value={item.final}
                        onChangeText={(v) => setCell(item.studentId, 'final', v)}
                        placeholder="—"
                        placeholderTextColor="#ccc"
                        keyboardType="decimal-pad"
                        maxLength={4}
                    />
                )}

                <Text style={[styles.avgText, avg != null && avg < 4 && styles.avgFail]}>
                    {item.banned ? '—' : avg != null ? avg.toFixed(1) : '—'}
                </Text>
            </View>
        );
    };

    // ===== Chưa chọn lớp =====
    if (!selected) {
        return (
            <SafeAreaView style={styles.safeContainer} edges={['top']}>
                <Head>
                    <title>Nhập điểm</title>
                </Head>
                <AppHeader
                    title="Nhập điểm"
                    subtitle="Chọn lớp học phần"
                    backFallback="/lecturer/dashboard"
                    actions={[{ icon: 'refresh-outline', onPress: loadClasses }]}
                />

                <View style={styles.container}>
                    {loading ? (
                        <View style={styles.centerBox}>
                            <ActivityIndicator size="large" color="#214D8A" />
                        </View>
                    ) : (
                        <FlatList
                            data={classes}
                            keyExtractor={(item) => item._id}
                            renderItem={renderClassCard}
                            contentContainerStyle={styles.classListContent}
                            refreshControl={
                                <RefreshControl
                                    refreshing={refreshing}
                                    onRefresh={() => {
                                        setRefreshing(true);
                                        loadClasses();
                                    }}
                                />
                            }
                            ListHeaderComponent={
                                loadError ? (
                                    <TouchableOpacity
                                        style={styles.errorBanner}
                                        onPress={loadClasses}
                                    >
                                        <Ionicons
                                            name="warning-outline"
                                            size={16}
                                            color="#ad6800"
                                        />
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
                title={selected.courseId?.courseName || 'Nhập điểm'}
                subtitle={`Lớp ${selected.targetClass} · ${selected.semester}`}
                onBack={() => {
                    if (changed.length > 0) {
                        confirmAction(
                            'Chưa lưu điểm',
                            `${changed.length} dòng đã sửa nhưng chưa lưu. Rời khỏi màn này?`,
                            'Rời đi',
                            'Ở lại'
                        ).then((ok) => {
                            if (ok) {
                                setSelected(null);
                                setRows([]);
                            }
                        });
                        return;
                    }
                    setSelected(null);
                    setRows([]);
                }}
                actions={[
                    {
                        icon: 'download-outline',
                        onPress: () => {
                            if (!selected) return;
                            downloadWithAuth(
                                `${API_URL}/grade-export/class/${selected._id}`,
                                token,
                                `bang-diem-${selected.targetClass}.xlsx`
                            ).catch((e) => notify('Không xuất được', e.message));
                        },
                    },
                    { icon: 'refresh-outline', onPress: () => selected && loadRows(selected) },
                ]}
            />

            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={80}
            >
                {bannedCount > 0 && (
                    <View style={styles.banNote}>
                        <Ionicons name="lock-closed-outline" size={15} color="#a8071a" />
                        <Text style={styles.banNoteText}>
                            {bannedCount} sinh viên bị cấm thi — ô điểm cuối kỳ đã khoá
                        </Text>
                    </View>
                )}

                {loadError ? (
                    <TouchableOpacity
                        style={styles.errorBanner}
                        onPress={() => loadRows(selected)}
                    >
                        <Ionicons name="warning-outline" size={16} color="#ad6800" />
                        <Text style={styles.errorBannerText}>{loadError}</Text>
                    </TouchableOpacity>
                ) : null}

                {rows.length > 0 && (
                    <View style={styles.headerRow}>
                        <Text style={styles.headerIndex}>STT</Text>
                        <Text style={styles.headerName}>Sinh viên</Text>
                        <Text style={styles.headerScore}>GK</Text>
                        <Text style={styles.headerScore}>CK</Text>
                        <Text style={styles.headerAvg}>TK</Text>
                    </View>
                )}

                {loadingRows ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : (
                    <FlatList
                        data={rows}
                        keyExtractor={(item) => item.studentId}
                        renderItem={renderRow}
                        contentContainerStyle={styles.listContent}
                        keyboardShouldPersistTaps="handled"
                        ListEmptyComponent={
                            <View style={styles.centerBox}>
                                <Ionicons name="people-outline" size={52} color="#ccc" />
                                <Text style={styles.emptyText}>
                                    Lớp này chưa có sinh viên nào
                                </Text>
                            </View>
                        }
                    />
                )}

                {rows.length > 0 && (
                    <View style={styles.saveBar}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.saveInfo}>
                                {changed.length === 0
                                    ? 'Chưa có thay đổi'
                                    : `${changed.length} dòng đã sửa`}
                            </Text>
                            {invalid.length > 0 && (
                                <Text style={styles.saveWarn}>
                                    {invalid.length} dòng điểm không hợp lệ
                                </Text>
                            )}
                        </View>

                        <TouchableOpacity
                            style={[
                                styles.saveButton,
                                (changed.length === 0 || invalid.length > 0 || saving) &&
                                styles.saveButtonDisabled,
                            ]}
                            onPress={handleSave}
                            disabled={changed.length === 0 || invalid.length > 0 || saving}
                        >
                            {saving ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <Ionicons name="save-outline" size={18} color="#fff" />
                                    <Text style={styles.saveButtonText}>Lưu</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                )}
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}