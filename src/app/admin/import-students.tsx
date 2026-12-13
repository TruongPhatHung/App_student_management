// app/admin/import-students.tsx — Nhập danh sách sinh viên từ Excel
//
// Ba bước: chọn file -> kiểm tra (xem trước, chưa ghi gì) -> xác nhận nhập.
// Đổi file hoặc đổi tên miền email là bản xem trước bị huỷ, phải kiểm lại —
// kết quả kiểm tra phụ thuộc vào đúng hai thứ đó.

import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_import_students';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import { downloadWithAuth, formatSize, pickExcelFile, type PickedFile } from '../../utils/files';

// ===================== Kiểu dữ liệu =====================

interface PreviewRow {
    rowNumber: number;
    studentId: string;
    fullName: string;
    email: string;
    class: string;
    departmentName: string;
    errors: string[];
}

interface Preview {
    summary: { total: number; valid: number; invalid: number; columns: string[] };
    headerErrors: string[];
    rows: PreviewRow[];
}

interface CommitResult {
    insertedCount: number;
    message: string;
    skipped: { rowNumber: number; studentId: string; reason: string }[];
}

const MIN_PASSWORD_LENGTH = 6;
const PAGE = 50; // hiện dần, danh sách 2000 dòng vẽ một lượt sẽ khựng

const COLUMN_LABEL: Record<string, string> = {
    studentId: 'MSSV',
    fullName: 'Họ tên',
    lastName: 'Họ đệm',
    firstName: 'Tên',
    email: 'Email',
    class: 'Lớp',
    course: 'Khóa',
    gender: 'Giới tính',
    dateOfBirth: 'Ngày sinh',
    placeOfBirth: 'Nơi sinh',
    phone: 'SĐT',
    facultyCode: 'Mã khoa',
    departmentCode: 'Mã ngành',
};

// ===================== Màn hình =====================

export default function ImportStudentsScreen() {
    const { token } = useAuth();

    const [file, setFile] = useState<PickedFile | null>(null);
    const [emailDomain, setEmailDomain] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const [preview, setPreview] = useState<Preview | null>(null);
    const [result, setResult] = useState<CommitResult | null>(null);
    const [tab, setTab] = useState<'invalid' | 'valid'>('invalid');
    const [shown, setShown] = useState(PAGE);

    const [busy, setBusy] = useState<'' | 'template' | 'pick' | 'check' | 'commit'>('');

    const headers = useMemo(
        () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
        [token]
    );

    const invalidRows = useMemo(
        () => (preview?.rows || []).filter((r) => r.errors.length > 0),
        [preview]
    );
    const validRows = useMemo(
        () => (preview?.rows || []).filter((r) => r.errors.length === 0),
        [preview]
    );
    const listed = tab === 'invalid' ? invalidRows : validRows;

    // ---------- Hành động ----------

    const resetPreview = () => {
        setPreview(null);
        setResult(null);
        setShown(PAGE);
    };

    const handleTemplate = async () => {
        setBusy('template');
        try {
            await downloadWithAuth(
                `${API_URL}/student-import/template`,
                token,
                'mau-nhap-sinh-vien.xlsx'
            );
        } catch (e: any) {
            await notify('Không tải được file mẫu', e.message);
        } finally {
            setBusy('');
        }
    };

    const handlePick = async () => {
        setBusy('pick');
        try {
            const picked = await pickExcelFile();
            if (picked) {
                setFile(picked);
                resetPreview();
            }
        } catch (e: any) {
            await notify('Không mở được file', e.message);
        } finally {
            setBusy('');
        }
    };

    const post = async (dryRun: boolean) => {
        const res = await fetch(`${API_URL}/student-import`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                fileBase64: file!.base64,
                emailDomain: emailDomain.trim(),
                defaultPassword: password,
                dryRun,
            }),
        });

        // 413 do express.json() chưa nâng giới hạn — trả HTML chứ không phải JSON
        if (res.status === 413) {
            throw new Error(
                'File vượt giới hạn máy chủ. Kiểm tra server.js đã có express.json({ limit: "10mb" }).'
            );
        }
        const body = await res.json();
        if (!body.success) throw new Error(body.message || 'Máy chủ từ chối yêu cầu');
        return body;
    };

    const handleCheck = async () => {
        if (!file) return;
        setBusy('check');
        try {
            const body = await post(true);
            setPreview({ summary: body.summary, headerErrors: body.headerErrors || [], rows: body.rows });
            setTab(body.summary.invalid > 0 ? 'invalid' : 'valid');
            setShown(PAGE);
        } catch (e: any) {
            resetPreview();
            await notify('Không kiểm tra được file', e.message);
        } finally {
            setBusy('');
        }
    };

    const handleCommit = async () => {
        if (!preview || preview.summary.valid === 0) return;

        if (password.length < MIN_PASSWORD_LENGTH) {
            return notify(
                'Thiếu mật khẩu ban đầu',
                `Nhập mật khẩu ít nhất ${MIN_PASSWORD_LENGTH} ký tự. Sinh viên sẽ phải đổi ở lần đăng nhập đầu.`
            );
        }

        const skippedNote =
            preview.summary.invalid > 0 ? `\n\n${preview.summary.invalid} dòng lỗi sẽ bị bỏ qua.` : '';
        const ok = await confirmAction(
            'Xác nhận nhập',
            `Tạo ${preview.summary.valid} tài khoản sinh viên với mật khẩu ban đầu bạn vừa đặt?${skippedNote}`,
            'Nhập'
        );
        if (!ok) return;

        setBusy('commit');
        try {
            const body = await post(false);
            setResult({
                insertedCount: body.insertedCount,
                message: body.message,
                skipped: body.skipped || [],
            });
        } catch (e: any) {
            await notify('Nhập thất bại', e.message);
        } finally {
            setBusy('');
        }
    };

    const startOver = () => {
        setFile(null);
        resetPreview();
    };

    // ---------- Render ----------

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader
                    title="Nhập sinh viên từ Excel"
                    backFallback="/admin/dashboard"
                />

                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                >
                    {result ? (
                        /* ================= KẾT QUẢ ================= */
                        <View style={styles.card}>
                            <View style={styles.resultIcon}>
                                <Ionicons name="checkmark-circle" size={54} color="#52c41a" />
                            </View>
                            <Text style={styles.resultTitle}>{result.message}</Text>
                            <Text style={styles.resultSub}>
                                Sinh viên đăng nhập bằng email và mật khẩu ban đầu, rồi đổi mật
                                khẩu ở lần đầu tiên.
                            </Text>

                            {result.skipped.length > 0 ? (
                                <View style={styles.skipBox}>
                                    <Text style={styles.skipTitle}>
                                        {result.skipped.length} dòng bị bỏ qua
                                    </Text>
                                    {result.skipped.slice(0, 100).map((s, i) => (
                                        <Text key={`${s.rowNumber}-${i}`} style={styles.skipLine}>
                                            Dòng {s.rowNumber}
                                            {s.studentId ? ` (${s.studentId})` : ''}: {s.reason}
                                        </Text>
                                    ))}
                                    {result.skipped.length > 100 ? (
                                        <Text style={styles.skipMore}>
                                            ...và {result.skipped.length - 100} dòng nữa
                                        </Text>
                                    ) : null}
                                </View>
                            ) : null}

                            <TouchableOpacity style={styles.primaryBtn} onPress={startOver}>
                                <Ionicons name="document-attach-outline" size={18} color="#fff" />
                                <Text style={styles.primaryBtnText}>Nhập file khác</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <>
                            {/* ================= BƯỚC 1: FILE MẪU ================= */}
                            <View style={styles.card}>
                                <View style={styles.stepHead}>
                                    <View style={styles.stepNum}>
                                        <Text style={styles.stepNumText}>1</Text>
                                    </View>
                                    <Text style={styles.stepTitle}>Chuẩn bị file</Text>
                                </View>
                                <Text style={styles.stepText}>
                                    Bắt buộc có cột <Text style={styles.bold}>MSSV</Text> và{' '}
                                    <Text style={styles.bold}>Họ tên</Text>. Các cột khác (email,
                                    lớp, ngày sinh, mã ngành...) có thì nhập, không có thì bỏ trống.
                                    Tên cột viết có dấu hay không dấu đều được.
                                </Text>
                                <TouchableOpacity
                                    style={styles.outlineBtn}
                                    onPress={handleTemplate}
                                    disabled={!!busy}
                                >
                                    {busy === 'template' ? (
                                        <ActivityIndicator size="small" color="#214D8A" />
                                    ) : (
                                        <Ionicons name="download-outline" size={17} color="#214D8A" />
                                    )}
                                    <Text style={styles.outlineBtnText}>Tải file mẫu</Text>
                                </TouchableOpacity>
                            </View>

                            {/* ================= BƯỚC 2: CHỌN FILE ================= */}
                            <View style={styles.card}>
                                <View style={styles.stepHead}>
                                    <View style={styles.stepNum}>
                                        <Text style={styles.stepNumText}>2</Text>
                                    </View>
                                    <Text style={styles.stepTitle}>Chọn file và cài đặt</Text>
                                </View>

                                <TouchableOpacity
                                    style={[styles.dropZone, file && styles.dropZoneFilled]}
                                    onPress={handlePick}
                                    disabled={!!busy}
                                    activeOpacity={0.7}
                                >
                                    {busy === 'pick' ? (
                                        <ActivityIndicator color="#214D8A" />
                                    ) : file ? (
                                        <>
                                            <Ionicons name="document-text" size={30} color="#237804" />
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.fileName} numberOfLines={1}>
                                                    {file.name}
                                                </Text>
                                                <Text style={styles.fileMeta}>
                                                    {formatSize(file.size)} · chạm để đổi file
                                                </Text>
                                            </View>
                                        </>
                                    ) : (
                                        <>
                                            <Ionicons
                                                name="cloud-upload-outline"
                                                size={30}
                                                color="#8a94a6"
                                            />
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.fileName}>Chọn file .xlsx</Text>
                                                <Text style={styles.fileMeta}>
                                                    Tối đa 2.000 sinh viên mỗi lần
                                                </Text>
                                            </View>
                                        </>
                                    )}
                                </TouchableOpacity>

                                <Text style={styles.label}>Tên miền email</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="student.ctut.edu.vn"
                                    placeholderTextColor="#b0b8c6"
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    value={emailDomain}
                                    onChangeText={(v) => {
                                        setEmailDomain(v);
                                        if (preview) resetPreview();
                                    }}
                                />
                                <Text style={styles.hint}>
                                    Dòng nào không có email sẽ được tạo thành MSSV@tên-miền. Để
                                    trống nếu file đã có đủ email.
                                </Text>

                                <Text style={styles.label}>Mật khẩu ban đầu *</Text>
                                <View style={styles.passwordWrap}>
                                    <TextInput
                                        style={styles.passwordInput}
                                        placeholder={`Ít nhất ${MIN_PASSWORD_LENGTH} ký tự`}
                                        placeholderTextColor="#b0b8c6"
                                        secureTextEntry={!showPassword}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        value={password}
                                        onChangeText={setPassword}
                                    />
                                    <TouchableOpacity
                                        onPress={() => setShowPassword((v) => !v)}
                                        hitSlop={10}
                                    >
                                        <Ionicons
                                            name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                                            size={19}
                                            color="#8a94a6"
                                        />
                                    </TouchableOpacity>
                                </View>
                                <Text style={styles.hint}>
                                    Dùng chung cho cả đợt. Sinh viên bắt buộc đổi ở lần đăng nhập đầu.
                                </Text>

                                <TouchableOpacity
                                    style={[styles.primaryBtn, (!file || !!busy) && styles.btnDisabled]}
                                    onPress={handleCheck}
                                    disabled={!file || !!busy}
                                >
                                    {busy === 'check' ? (
                                        <ActivityIndicator size="small" color="#fff" />
                                    ) : (
                                        <Ionicons name="search" size={17} color="#fff" />
                                    )}
                                    <Text style={styles.primaryBtnText}>
                                        {preview ? 'Kiểm tra lại' : 'Kiểm tra file'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* ================= BƯỚC 3: XEM TRƯỚC ================= */}
                            {preview ? (
                                <View style={styles.card}>
                                    <View style={styles.stepHead}>
                                        <View style={styles.stepNum}>
                                            <Text style={styles.stepNumText}>3</Text>
                                        </View>
                                        <Text style={styles.stepTitle}>Xem trước</Text>
                                    </View>

                                    <View style={styles.summaryRow}>
                                        <View style={styles.summaryItem}>
                                            <Text style={styles.summaryValue}>
                                                {preview.summary.total}
                                            </Text>
                                            <Text style={styles.summaryLabel}>Tổng dòng</Text>
                                        </View>
                                        <View style={styles.summaryItem}>
                                            <Text style={[styles.summaryValue, { color: '#237804' }]}>
                                                {preview.summary.valid}
                                            </Text>
                                            <Text style={styles.summaryLabel}>Hợp lệ</Text>
                                        </View>
                                        <View style={styles.summaryItem}>
                                            <Text
                                                style={[
                                                    styles.summaryValue,
                                                    {
                                                        color:
                                                            preview.summary.invalid > 0
                                                                ? '#a8071a'
                                                                : '#8a94a6',
                                                    },
                                                ]}
                                            >
                                                {preview.summary.invalid}
                                            </Text>
                                            <Text style={styles.summaryLabel}>Có lỗi</Text>
                                        </View>
                                    </View>

                                    {/* Cột nhận ra được — để admin biết cột nào bị bỏ sót */}
                                    <Text style={styles.columnsLine}>
                                        Đã nhận cột:{' '}
                                        {preview.summary.columns
                                            .map((c) => COLUMN_LABEL[c] || c)
                                            .join(', ')}
                                    </Text>

                                    {preview.headerErrors.map((h, i) => (
                                        <View key={i} style={styles.warnBox}>
                                            <Ionicons name="warning" size={15} color="#d46b08" />
                                            <Text style={styles.warnText}>{h}</Text>
                                        </View>
                                    ))}

                                    <View style={styles.tabs}>
                                        {(['invalid', 'valid'] as const).map((t) => (
                                            <TouchableOpacity
                                                key={t}
                                                style={[styles.tab, tab === t && styles.tabActive]}
                                                onPress={() => {
                                                    setTab(t);
                                                    setShown(PAGE);
                                                }}
                                            >
                                                <Text
                                                    style={[
                                                        styles.tabText,
                                                        tab === t && styles.tabTextActive,
                                                    ]}
                                                >
                                                    {t === 'invalid'
                                                        ? `Có lỗi (${invalidRows.length})`
                                                        : `Hợp lệ (${validRows.length})`}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>

                                    {listed.length === 0 ? (
                                        <Text style={styles.emptyText}>
                                            {tab === 'invalid'
                                                ? 'Không có dòng lỗi nào 🎉'
                                                : 'Chưa có dòng hợp lệ nào'}
                                        </Text>
                                    ) : (
                                        listed.slice(0, shown).map((r) => (
                                            <View
                                                key={r.rowNumber}
                                                style={[
                                                    styles.rowCard,
                                                    r.errors.length > 0 && styles.rowCardError,
                                                ]}
                                            >
                                                <View style={styles.rowTop}>
                                                    <Text style={styles.rowNum}>Dòng {r.rowNumber}</Text>
                                                    <Text style={styles.rowId}>{r.studentId || '—'}</Text>
                                                </View>
                                                <Text style={styles.rowName} numberOfLines={1}>
                                                    {r.fullName || '(không có tên)'}
                                                </Text>
                                                <Text style={styles.rowMeta} numberOfLines={1}>
                                                    {[r.email, r.class, r.departmentName]
                                                        .filter(Boolean)
                                                        .join(' · ')}
                                                </Text>
                                                {r.errors.map((e, i) => (
                                                    <View key={i} style={styles.errLine}>
                                                        <Ionicons
                                                            name="close-circle"
                                                            size={13}
                                                            color="#a8071a"
                                                        />
                                                        <Text style={styles.errText}>{e}</Text>
                                                    </View>
                                                ))}
                                            </View>
                                        ))
                                    )}

                                    {listed.length > shown ? (
                                        <TouchableOpacity
                                            style={styles.moreBtn}
                                            onPress={() => setShown((n) => n + PAGE)}
                                        >
                                            <Text style={styles.moreText}>
                                                Xem thêm ({listed.length - shown} dòng)
                                            </Text>
                                        </TouchableOpacity>
                                    ) : null}

                                    {invalidRows.length > 0 ? (
                                        <Text style={styles.hint}>
                                            Sửa các dòng lỗi trong Excel rồi chọn lại file, hoặc nhập
                                            luôn — dòng lỗi sẽ bị bỏ qua, dòng hợp lệ vẫn được tạo.
                                        </Text>
                                    ) : null}

                                    <TouchableOpacity
                                        style={[
                                            styles.commitBtn,
                                            (preview.summary.valid === 0 || !!busy) &&
                                            styles.btnDisabled,
                                        ]}
                                        onPress={handleCommit}
                                        disabled={preview.summary.valid === 0 || !!busy}
                                    >
                                        {busy === 'commit' ? (
                                            <ActivityIndicator size="small" color="#fff" />
                                        ) : (
                                            <Ionicons name="person-add" size={17} color="#fff" />
                                        )}
                                        <Text style={styles.primaryBtnText}>
                                            Nhập {preview.summary.valid} sinh viên
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            ) : null}
                        </>
                    )}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
}