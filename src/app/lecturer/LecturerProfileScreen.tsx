// app/lecturer/LecturerProfileScreen.tsx
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_lecturer_profile';

// ⚠️ Kiểm tra lại hai endpoint này cho khớp backend của bạn
const ME_ENDPOINT = `${API_URL}/auth/me`;

interface LecturerProfile {
    _id: string;
    fullName?: string;
    email?: string;
    phone?: string;
    lecturerId?: string;
    degree?: string;
    role?: string;
    status?: string;
    gender?: string;
    dateOfBirth?: string;
    address?: string;
    facultyId?: { _id: string; name?: string } | null;
    departmentId?: { _id: string; name?: string } | null;
}

const formatDate = (s?: string) => {
    if (!s) return '';
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) return s;
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

const GENDER_LABEL: Record<string, string> = {
    male: 'Nam',
    female: 'Nữ',
    other: 'Khác',
};

export default function LecturerProfileScreen() {
    const { token, logout } = useAuth();

    const [profile, setProfile] = useState<LecturerProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');

    const fetchProfile = useCallback(async () => {
        if (!token) {
            setLoading(false);
            return;
        }

        try {
            const res = await fetch(ME_ENDPOINT, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });

            const raw = await res.text();
            let body: any = null;
            try {
                body = raw ? JSON.parse(raw) : null;
            } catch {
                body = null;
            }

            if (res.status === 401) {
                // Token hết hạn — đưa thẳng về đăng nhập, không chặn bằng hộp thoại
                router.replace('/login?reason=expired');
                return;
            }

            if (!res.ok || !body?.success) {
                setLoadError(body?.message || `Máy chủ trả lỗi ${res.status}`);
                return;
            }

            setProfile(body.user || body.data || null);
            setLoadError('');
        } catch (error) {
            setLoadError('Không thể kết nối đến server');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token]);

    useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchProfile();
    };

    const handleLogout = async () => {
        const ok = await confirmAction(
            'Đăng xuất',
            'Bạn có chắc muốn đăng xuất khỏi tài khoản này?',
            'Đăng xuất',
            'Hủy'
        );
        if (!ok) return;

        await logout();
        router.replace('/login');
    };

    const initials = (profile?.fullName || '?').trim().charAt(0).toUpperCase();

    const InfoRow = ({
        icon,
        label,
        value,
    }: {
        icon: keyof typeof Ionicons.glyphMap;
        label: string;
        value?: string;
    }) => (
        <View style={styles.infoRow}>
            <Ionicons name={icon} size={18} color="#8a94a6" style={styles.infoIcon} />
            <Text style={styles.infoLabel}>{label}</Text>
            <Text style={styles.infoValue} numberOfLines={2}>
                {value?.trim() ? value : 'Chưa cập nhật'}
            </Text>
        </View>
    );

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader
                title="Thông tin cá nhân"
                backFallback="/lecturer/dashboard"
                actions={[{ icon: 'refresh-outline', onPress: onRefresh }]}
            />

            {loading ? (
                <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color="#214D8A" />
                </View>
            ) : (
                <ScrollView
                    style={styles.container}
                    contentContainerStyle={{ paddingBottom: 32 }}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    }
                >
                    {loadError ? (
                        <TouchableOpacity style={styles.errorBanner} onPress={fetchProfile}>
                            <Ionicons name="warning-outline" size={16} color="#ad6800" />
                            <Text style={styles.errorBannerText}>{loadError}</Text>
                        </TouchableOpacity>
                    ) : null}

                    {/* Thẻ đầu trang */}
                    <View style={styles.profileCard}>
                        <View style={styles.avatar}>
                            <Text style={styles.avatarText}>{initials}</Text>
                        </View>

                        <Text style={styles.profileName}>
                            {profile?.degree ? `${profile.degree}. ` : ''}
                            {profile?.fullName || 'Giảng viên'}
                        </Text>

                        {profile?.lecturerId ? (
                            <Text style={styles.profileCode}>Mã GV: {profile.lecturerId}</Text>
                        ) : null}

                        {profile?.facultyId?.name ? (
                            <Text style={styles.profileFaculty}>{profile.facultyId.name}</Text>
                        ) : null}
                    </View>

                    {/* Thông tin liên hệ */}
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Liên hệ</Text>
                        <InfoRow icon="mail-outline" label="Email" value={profile?.email} />
                        <InfoRow icon="call-outline" label="Điện thoại" value={profile?.phone} />
                        <InfoRow icon="home-outline" label="Địa chỉ" value={profile?.address} />
                    </View>

                    {/* Thông tin công tác */}
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Công tác</Text>
                        <InfoRow
                            icon="business-outline"
                            label="Khoa"
                            value={profile?.facultyId?.name}
                        />
                        <InfoRow
                            icon="git-branch-outline"
                            label="Bộ môn"
                            value={profile?.departmentId?.name}
                        />
                        <InfoRow icon="school-outline" label="Học vị" value={profile?.degree} />
                    </View>

                    {/* Thông tin cá nhân */}
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Cá nhân</Text>
                        <InfoRow
                            icon="person-outline"
                            label="Giới tính"
                            value={GENDER_LABEL[profile?.gender || ''] || ''}
                        />
                        <InfoRow
                            icon="calendar-outline"
                            label="Ngày sinh"
                            value={formatDate(profile?.dateOfBirth)}
                        />
                    </View>

                    {/* Hành động */}
                    <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => router.push('/lecturer/LE_ChangePasswordScreen')}
                    >
                        <Ionicons name="lock-closed-outline" size={20} color="#214D8A" />
                        <Text style={styles.actionButtonText}>Đổi mật khẩu</Text>
                        <Ionicons name="chevron-forward" size={18} color="#ccc" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.actionButton, styles.logoutButton]}
                        onPress={handleLogout}
                    >
                        <Ionicons name="log-out-outline" size={20} color="#dc3545" />
                        <Text style={[styles.actionButtonText, { color: '#dc3545' }]}>
                            Đăng xuất
                        </Text>
                    </TouchableOpacity>

                    <Text style={styles.hintText}>
                        Cần sửa thông tin cá nhân, vui lòng liên hệ quản trị viên.
                    </Text>
                </ScrollView>
            )}
        </SafeAreaView>
    );
}