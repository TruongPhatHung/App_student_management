// app/index.tsx — trang giới thiệu, và cổng vào của app
//
// Trang này quyết định người mở app đi đâu:
//   - Đang đọc phiên từ bộ nhớ máy  -> màn chờ ngắn
//   - Đã đăng nhập                  -> vào thẳng khu vực theo vai trò
//   - Chưa đăng nhập                -> trang giới thiệu bên dưới
//
// Không có bước này thì mỗi lần mở lại app (hoặc reload trong Expo Go)
// người dùng lại thấy trang giới thiệu dù token vẫn còn.

import { Ionicons } from '@expo/vector-icons';
import { Redirect, router } from 'expo-router';
import Head from 'expo-router/head';
import {
    ActivityIndicator,
    Image,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Nơi vào của từng vai trò sau khi đăng nhập.
 * Sửa ở đây nếu đổi tên màn — cả app chỉ có một chỗ quy định việc này.
 */
const HOME_BY_ROLE: Record<string, string> = {
    admin: '/admin/dashboard',
    lecturer: '/lecturer/LecturerHome',
    student: '/tabs/HomeScreen',
};

/**
 * Bốn tính năng chính. Mô tả đúng những gì app làm được — không đặt
 * con số ở trang chưa đăng nhập, vì lúc này chưa biết người xem là ai
 * nên mọi con số đều là bịa.
 */
const FEATURES: {
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    title: string;
    desc: string;
}[] = [
        {
            icon: 'calendar-outline',
            color: '#007AFF',
            title: 'Lịch học theo tiết',
            desc: 'Xem cả tuần, biết ngay tiết mấy, phòng nào',
        },
        {
            icon: 'qr-code-outline',
            color: '#34C759',
            title: 'Điểm danh nhanh',
            desc: 'Quét mã QR hoặc nhập mã giảng viên đưa',
        },
        {
            icon: 'stats-chart-outline',
            color: '#FF9500',
            title: 'Theo dõi chuyên cần',
            desc: 'Biết còn được vắng bao nhiêu buổi nữa',
        },
        {
            icon: 'document-text-outline',
            color: '#AF52DE',
            title: 'Lịch thi cuối kỳ',
            desc: 'Ngày thi, phòng thi, hình thức và thời lượng',
        },
    ];

export default function LandingScreen() {
    const { user, isLoading } = useAuth();

    // Đang đọc token và hồ sơ từ bộ nhớ máy. Chưa biết đi đâu nên chưa
    // vẽ gì cả — vẽ trang giới thiệu rồi mới nhảy đi sẽ thấy nháy một cái.
    if (isLoading) {
        return (
            <ThemedView style={[styles.container, styles.splash]}>
                <Head>
                    <title>SLMS</title>
                </Head>
                <Image
                    source={require('@/assets/images/logo-ctut.png')}
                    style={styles.splashLogo}
                    resizeMode="contain"
                />
                <ActivityIndicator size="large" color="#007AFF" />
            </ThemedView>
        );
    }

    // Đã có phiên — vào thẳng, khỏi đăng nhập lại
    if (user) {
        return <Redirect href={(HOME_BY_ROLE[user.role] || '/tabs/HomeScreen') as any} />;
    }

    return (
        <ThemedView style={styles.container}>
            <SafeAreaView style={styles.safeArea} edges={['top']}>
                <Head>
                    <title>SLMS</title>
                </Head>

                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.logoContainer}>
                        <Ionicons name="school" size={30} color="#007AFF" />
                        <ThemedText type="subtitle" style={styles.logoText}>
                            SLMS
                        </ThemedText>
                    </View>

                    <TouchableOpacity
                        style={styles.loginButton}
                        onPress={() => router.push('/login')}
                        accessibilityRole="button"
                        accessibilityLabel="Đăng nhập"
                    >
                        <Ionicons name="log-in-outline" size={18} color="#fff" />
                        <ThemedText style={styles.loginText}> Đăng nhập </ThemedText>
                    </TouchableOpacity>
                </View>

                {/* Nội dung cuộn được — màn hình thấp hoặc chữ phóng to vẫn xem hết */}
                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                >
                    {/* Hero */}
                    <View style={styles.heroSection}>
                        <View style={styles.iconCircle}>
                            <Image
                                source={require('@/assets/images/logo-ctut.png')}
                                style={styles.logo}
                                resizeMode="contain"
                            />
                        </View>

                        <ThemedText type="title" style={styles.title}>
                            Chào mừng đến với SLMS
                        </ThemedText>
                        <ThemedText type="subtitle" style={styles.subtitle}>
                            Hệ thống quản lý học tập
                        </ThemedText>
                        <ThemedText style={styles.description}>
                            Lịch học, điểm danh và kết quả học tập của bạn — gọn trong một ứng dụng.
                        </ThemedText>

                        {/* Việc chính của trang này: đưa người dùng vào đăng nhập */}
                        <TouchableOpacity
                            style={styles.ctaButton}
                            onPress={() => router.push('/login')}
                            accessibilityRole="button"
                        >
                            <ThemedText style={styles.ctaText}>Bắt đầu</ThemedText>
                            <Ionicons name="arrow-forward" size={18} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    {/* Tính năng */}
                    <ThemedView type="backgroundElement" style={styles.featuresGrid}>
                        {FEATURES.map((f) => (
                            <View key={f.title} style={styles.featureCard}>
                                <View
                                    style={[styles.featureIcon, { backgroundColor: `${f.color}1A` }]}
                                >
                                    <Ionicons name={f.icon} size={26} color={f.color} />
                                </View>

                                <ThemedText type="defaultSemiBold" style={styles.featureTitle}>
                                    {f.title}
                                </ThemedText>
                                <ThemedText type="small" style={styles.featureDesc}>
                                    {f.desc}
                                </ThemedText>
                            </View>
                        ))}
                    </ThemedView>

                    {/* Hướng dẫn cho người chưa có tài khoản */}
                    <View style={styles.noteBox}>
                        <Ionicons name="information-circle-outline" size={18} color="#007AFF" />
                        <ThemedText type="small" style={styles.noteText}>
                            Tài khoản do nhà trường cấp. Chưa có tài khoản hoặc quên mật khẩu, liên
                            hệ phòng đào tạo.
                        </ThemedText>
                    </View>

                    <ThemedText type="small" style={styles.footerText}>
                        © 2026 SLMS
                    </ThemedText>
                </ScrollView>
            </SafeAreaView>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        flexDirection: 'row',
        justifyContent: 'center',
    },
    splash: {
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
    },
    splashLogo: {
        width: 110,
        height: 110,
    },
    safeArea: {
        flex: 1,
        width: '100%',
        maxWidth: MaxContentWidth,
        paddingHorizontal: Spacing.four,
    },

    // ===== Header =====
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: Spacing.two,
    },
    logoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    logoText: {
        fontSize: 20,
        fontWeight: '700',
        color: '#007AFF',
    },
    loginButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#007AFF',
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 20,
        gap: 6,
        minHeight: 38,
    },
    loginText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },

    // ===== Vùng cuộn =====
    scroll: {
        flex: 1,
    },
    scrollContent: {
        gap: Spacing.three,
        paddingBottom: BottomTabInset + Spacing.four,
    },

    // ===== Hero =====
    heroSection: {
        alignItems: 'center',
        gap: Spacing.two,
        paddingTop: Spacing.four,
        paddingBottom: Spacing.two,
    },
    iconCircle: {
        width: 88,
        height: 88,
        borderRadius: 44,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 4,
    },
    logo: {
        width: 100,
        height: 100,
    },
    title: {
        textAlign: 'center',
        fontSize: 26,
        fontWeight: '700',
    },
    subtitle: {
        textAlign: 'center',
        fontSize: 16,
        opacity: 0.8,
    },
    description: {
        textAlign: 'center',
        fontSize: 14,
        opacity: 0.7,
        lineHeight: 21,
        paddingHorizontal: 12,
    },
    ctaButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#007AFF',
        paddingHorizontal: 28,
        paddingVertical: 13,
        borderRadius: 24,
        gap: 8,
        marginTop: Spacing.two,
        minHeight: 48,
    },
    ctaText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },

    // ===== Tính năng =====
    featuresGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: 12,
        padding: Spacing.three,
        borderRadius: Spacing.four,
    },
    featureCard: {
        // Dùng width cố định theo phần trăm thay cho flex: 1.
        // flex: 1 khiến 4 thẻ dồn hết vào một hàng trên màn rộng.
        width: '47%',
        alignItems: 'center',
        paddingVertical: 16,
        paddingHorizontal: 10,
        gap: 6,
    },
    featureIcon: {
        width: 46,
        height: 46,
        borderRadius: 23,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 4,
    },
    featureTitle: {
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'center',
    },
    featureDesc: {
        fontSize: 12,
        opacity: 0.7,
        textAlign: 'center',
        lineHeight: 17,
    },

    // ===== Ghi chú =====
    noteBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        paddingHorizontal: Spacing.two,
    },
    noteText: {
        flex: 1,
        fontSize: 12,
        opacity: 0.7,
        lineHeight: 18,
    },
    footerText: {
        textAlign: 'center',
        opacity: 0.45,
        fontSize: 12,
        paddingTop: Spacing.two,
    },
});