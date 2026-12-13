// app/lecturer/LE_ChangePasswordScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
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
import { notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_lecturer_profile';

// ⚠️ Kiểm tra lại endpoint này cho khớp backend của bạn
const CHANGE_PASSWORD_ENDPOINT = `${API_URL}/auth/change-password`;

// Nên khai ở config và dùng chung với backend validator
const MIN_PASSWORD_LENGTH = 6;

export default function LE_ChangePasswordScreen() {
    const { token, logout } = useAuth();

    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const [submitting, setSubmitting] = useState(false);

    // Cảnh báo ngay dưới ô, không chặn bằng hộp thoại giữa lúc gõ
    const mismatch =
        confirmPassword.length > 0 && newPassword !== confirmPassword;
    const tooShort =
        newPassword.length > 0 && newPassword.length < MIN_PASSWORD_LENGTH;
    const sameAsOld =
        newPassword.length > 0 && newPassword === currentPassword;

    const handleSubmit = async () => {
        if (submitting) return;

        if (!currentPassword || !newPassword || !confirmPassword) {
            return notify('Thiếu thông tin', 'Vui lòng điền đầy đủ ba ô mật khẩu');
        }
        if (newPassword.length < MIN_PASSWORD_LENGTH) {
            return notify(
                'Mật khẩu quá ngắn',
                `Mật khẩu mới phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự`
            );
        }
        if (newPassword !== confirmPassword) {
            return notify('Không khớp', 'Mật khẩu xác nhận không khớp với mật khẩu mới');
        }
        if (newPassword === currentPassword) {
            return notify('Trùng mật khẩu cũ', 'Mật khẩu mới phải khác mật khẩu hiện tại');
        }

        setSubmitting(true);
        try {
            const res = await fetch(CHANGE_PASSWORD_ENDPOINT, {
                method: 'PUT',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ currentPassword, newPassword }),
            });

            const raw = await res.text();
            let body: any = null;
            try {
                body = raw ? JSON.parse(raw) : null;
            } catch {
                body = null;
            }

            if (res.ok && body?.success) {
                // Đổi mật khẩu xong thì token cũ phải mất hiệu lực:
                // bắt đăng nhập lại bằng mật khẩu mới.
                await notify(
                    'Đổi mật khẩu thành công',
                    'Vui lòng đăng nhập lại bằng mật khẩu mới.'
                );
                await logout();
                router.replace('/login');
                return;
            }

            // 401 ở endpoint này mơ hồ: có thể là token hết hạn,
            // cũng có thể là mật khẩu hiện tại sai.
            const msg =
                body?.message ||
                (res.status === 401
                    ? 'Mật khẩu hiện tại không đúng, hoặc phiên đăng nhập đã hết hạn'
                    : `Máy chủ trả lỗi ${res.status}`);

            await notify('Không đổi được mật khẩu', msg);
        } catch (error) {
            await notify('Lỗi', 'Không thể kết nối đến server');
        } finally {
            setSubmitting(false);
        }
    };

    const PasswordField = ({
        label,
        value,
        onChange,
        visible,
        toggle,
        placeholder,
        warning,
    }: {
        label: string;
        value: string;
        onChange: (v: string) => void;
        visible: boolean;
        toggle: () => void;
        placeholder: string;
        warning?: string;
    }) => (
        <View style={styles.formGroup}>
            <Text style={styles.label}>{label}</Text>
            <View style={styles.passwordWrap}>
                <TextInput
                    style={styles.passwordInput}
                    value={value}
                    onChangeText={onChange}
                    placeholder={placeholder}
                    placeholderTextColor="#999"
                    secureTextEntry={!visible}
                    autoCapitalize="none"
                    autoCorrect={false}
                />
                <TouchableOpacity onPress={toggle} hitSlop={10} style={styles.eyeButton}>
                    <Ionicons
                        name={visible ? 'eye-off-outline' : 'eye-outline'}
                        size={20}
                        color="#8a94a6"
                    />
                </TouchableOpacity>
            </View>
            {warning ? <Text style={styles.fieldWarning}>{warning}</Text> : null}
        </View>
    );

    const canSubmit =
        currentPassword.length > 0 &&
        newPassword.length >= MIN_PASSWORD_LENGTH &&
        newPassword === confirmPassword &&
        newPassword !== currentPassword &&
        !submitting;

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader title="Đổi mật khẩu" backFallback="/lecturer/dashboard" />

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    style={styles.container}
                    contentContainerStyle={styles.formContent}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.noteBox}>
                        <Ionicons name="information-circle-outline" size={18} color="#214D8A" />
                        <Text style={styles.noteText}>
                            Sau khi đổi mật khẩu, bạn sẽ được đăng xuất và cần đăng nhập lại
                            bằng mật khẩu mới.
                        </Text>
                    </View>

                    <PasswordField
                        label="Mật khẩu hiện tại"
                        value={currentPassword}
                        onChange={setCurrentPassword}
                        visible={showCurrent}
                        toggle={() => setShowCurrent((v) => !v)}
                        placeholder="Nhập mật khẩu đang dùng"
                    />

                    <PasswordField
                        label="Mật khẩu mới"
                        value={newPassword}
                        onChange={setNewPassword}
                        visible={showNew}
                        toggle={() => setShowNew((v) => !v)}
                        placeholder={`Ít nhất ${MIN_PASSWORD_LENGTH} ký tự`}
                        warning={
                            tooShort
                                ? `Mật khẩu phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự`
                                : sameAsOld
                                    ? 'Mật khẩu mới phải khác mật khẩu hiện tại'
                                    : undefined
                        }
                    />

                    <PasswordField
                        label="Xác nhận mật khẩu mới"
                        value={confirmPassword}
                        onChange={setConfirmPassword}
                        visible={showConfirm}
                        toggle={() => setShowConfirm((v) => !v)}
                        placeholder="Nhập lại mật khẩu mới"
                        warning={mismatch ? 'Hai mật khẩu không khớp' : undefined}
                    />

                    <TouchableOpacity
                        style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
                        onPress={handleSubmit}
                        disabled={!canSubmit}
                    >
                        {submitting ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.submitButtonText}>Đổi mật khẩu</Text>
                        )}
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}