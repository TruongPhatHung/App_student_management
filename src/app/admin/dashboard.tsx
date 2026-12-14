// app/admin/dashboard.tsx — Trang chủ quản trị
//
// Hiệu ứng:
//   - Header và từng thẻ trượt lên + hiện dần theo thứ tự lúc mở trang
//   - Thẻ nhún nhẹ khi bấm (lò xo)
//   - Chuông nhấp nháy khi có đề nghị chờ duyệt
//   - Menu cá nhân bung ra từ góc avatar
//
// Mọi hiệu ứng dùng Animated có sẵn của React Native — không thêm thư viện.

import { useAuth } from '@/contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Head from 'expo-router/head';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Animated,
    Easing,
    Image,
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_dashboard';
import { API_URL } from '../../config/api';

// Animated.native driver không có trên web — bật ở web sẽ in cảnh báo
const NATIVE = Platform.OS !== 'web';

// ===================== Danh mục chức năng =====================

interface MenuItem {
    title: string;
    desc: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    route: string;
    /** Từ khoá thêm cho ô tìm — gõ "excel" ra mục nhập sinh viên */
    keywords?: string;
    /** Khoá để gắn số đếm việc cần làm */
    badgeKey?: 'teachingRequests';
}

interface MenuSection {
    section: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    items: MenuItem[];
}

const MENU_SECTIONS: MenuSection[] = [
    {
        section: 'Tài khoản',
        icon: 'people',
        color: '#8e44ad',
        items: [
            {
                title: 'Quản trị viên',
                desc: 'Tạo và quản lý tài khoản admin',
                icon: 'shield-checkmark',
                color: '#e6250c',
                route: '/admin/admin-management',
                keywords: 'admin quan tri',
            },
            {
                title: 'Giảng viên',
                desc: 'Tạo và quản lý giảng viên',
                icon: 'people-circle',
                color: '#8e44ad',
                route: '/admin/lecturer-management',
                keywords: 'giang vien gv',
            },
            {
                title: 'Danh sách sinh viên',
                desc: 'Xem, sửa, khoá tài khoản',
                icon: 'list-circle',
                color: '#4A90E2',
                route: '/admin/student-management',
                keywords: 'sinh vien sv',
            },
            {
                title: 'Tạo sinh viên',
                desc: 'Thêm từng sinh viên',
                icon: 'person-add',
                color: '#2fba42',
                route: '/admin/create-student',
                keywords: 'them tao sinh vien',
            },
            {
                title: 'Nhập từ Excel',
                desc: 'Thêm cả lớp bằng file .xlsx',
                icon: 'cloud-upload',
                color: '#3F51B5',
                route: '/admin/import-students',
                keywords: 'excel xlsx nhap file import',
            },
        ],
    },
    {
        section: 'Cấu trúc đào tạo',
        icon: 'library',
        color: '#0a3ee8',
        items: [
            {
                title: 'Khoa và ngành',
                desc: 'Thêm, sửa, xoá khoa và ngành',
                icon: 'business',
                color: '#0a3ee8',
                route: '/admin/faculties',
                keywords: 'khoa nganh',
            },
            {
                title: 'Môn học',
                desc: 'Danh mục học phần',
                icon: 'book',
                color: '#e8590c',
                route: '/admin/courses',
                keywords: 'mon hoc hoc phan',
            },
            {
                title: 'Chương trình khung',
                desc: 'Lộ trình đào tạo từng ngành',
                icon: 'git-branch',
                color: '#0aa5b0',
                route: '/admin/mng_frameworkprogram',
                keywords: 'chuong trinh khung ctdt',
            },
        ],
    },
    {
        section: 'Giảng dạy',
        icon: 'easel',
        color: '#ef6b0c',
        items: [
            {
                title: 'Lịch học',
                desc: 'Xếp lịch cho từng lớp',
                icon: 'calendar',
                color: '#ef6b0c',
                route: '/admin/schedule',
                keywords: 'lich hoc tkb thoi khoa bieu',
            },
            {
                title: 'Phân công giảng dạy',
                desc: 'Gán giảng viên, phân gác thi',
                icon: 'git-network',
                color: '#00b894',
                route: '/admin/lecturer-schedule',
                keywords: 'phan cong giang vien gac thi',
            },
            {
                title: 'Lịch thi',
                desc: 'Xếp lịch thi cuối kỳ',
                icon: 'document-text',
                color: '#d63031',
                route: '/admin/exam-schedule',
                keywords: 'lich thi cuoi ky',
            },
            {
                title: 'Nghỉ / đổi lịch dạy',
                desc: 'Duyệt đề nghị của giảng viên',
                icon: 'swap-horizontal',
                color: '#FF9800',
                route: '/admin/teaching-requests',
                keywords: 'nghi phep doi lich duyet de nghi',
                badgeKey: 'teachingRequests',
            },
        ],
    },
    {
        section: 'Học tập & đánh giá',
        icon: 'stats-chart',
        color: '#9b59b6',
        items: [
            {
                title: 'Chuyên cần & cấm thi',
                desc: 'Duyệt đề nghị cấm thi',
                icon: 'checkmark-done-circle',
                color: '#24a33a',
                route: '/admin/exam-bans',
                keywords: 'diem danh chuyen can cam thi vang',
            },
            {
                title: 'Nhập điểm',
                desc: 'Điểm học phần toàn trường',
                icon: 'create',
                color: '#f5a623',
                route: '/admin/student-achievements',
                keywords: 'diem nhap diem thanh tich',
            },
            {
                title: 'Tổng kết học kỳ',
                desc: 'GPA, rèn luyện, xếp loại',
                icon: 'ribbon',
                color: '#9b59b6',
                route: '/admin/training-points',
                keywords: 'tong ket gpa ren luyen xep loai',
            },
            {
                title: 'Góp ý',
                desc: 'Phản hồi từ sinh viên',
                icon: 'chatbubbles',
                color: '#16a2b8',
                route: '/admin/FeedbackManagementScreen',
                keywords: 'gop y phan hoi feedback',
            },
        ],
    },

        {
        section: 'Truyền thông',
        icon: 'megaphone',
        color: '#c41d7f',
        items: [
            {
                title: 'Gửi thông báo',
                desc: 'Tới toàn trường, theo lớp, theo ngành',
                icon: 'notifications',
                color: '#c41d7f',
                route: '/admin/notifications',
                keywords: 'thong bao gui tin nhan announcement',
            },
        ],
    },

        {
        section: 'Tài chính',
        icon: 'wallet',
        color: '#237804',
        items: [
            {
                title: 'Học phí & công nợ',
                desc: 'Phát hành, thu tiền, đối soát chuyển khoản',
                icon: 'cash',
                color: '#237804',
                route: '/admin/tuition',
                keywords: 'hoc phi cong no thu tien vnpay chuyen khoan doi soat',
            },
        ],
    },
];

const TOTAL_FEATURES = MENU_SECTIONS.reduce((n, s) => n + s.items.length, 0);

// ===================== Tiện ích =====================

const noAccent = (s: string) =>
    (s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/đ/gi, 'd')
        .toLowerCase();

const greetingByHour = () => {
    const h = new Date().getHours();
    if (h < 11) return 'Chào buổi sáng';
    if (h < 13) return 'Chào buổi trưa';
    if (h < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
};

const initialsOf = (name: string) => {
    const parts = (name || 'A').trim().split(/\s+/);
    const last = parts[parts.length - 1] || 'A';
    return last.charAt(0).toUpperCase();
};

// ===================== Hiệu ứng =====================

/** Trượt lên + hiện dần, trễ theo thứ tự — thẻ sau xuất hiện sau thẻ trước */
function useEntrance(order: number, base = 0) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, {
            toValue: 1,
            duration: 420,
            delay: base + Math.min(order, 14) * 45,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: NATIVE,
        }).start();
    }, [v, order, base]);
    return {
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
    };
}

// ===================== Thẻ chức năng =====================

const FeatureCard = memo(function FeatureCard({
    item,
    order,
    width,
    badge,
}: {
    item: MenuItem;
    order: number;
    width: string;
    badge: number;
}) {
    const entrance = useEntrance(order, 180);
    const scale = useRef(new Animated.Value(1)).current;

    const pressTo = (to: number) =>
        Animated.spring(scale, {
            toValue: to,
            friction: 6,
            tension: 220,
            useNativeDriver: NATIVE,
        }).start();

    return (
        <Animated.View style={[styles.cardCell, { width: width as any }, entrance]}>
            <Animated.View style={{ transform: [{ scale }] }}>
                <Pressable
                    onPressIn={() => pressTo(0.95)}
                    onPressOut={() => pressTo(1)}
                    onPress={() => router.push(item.route as any)}
                    style={({ hovered }: any) => [styles.card, hovered && styles.cardHover]}
                    accessibilityRole="button"
                    accessibilityLabel={item.title}
                >
                    {/* Dải màu mảnh trên đỉnh thẻ — nhìn là nhận ra nhóm */}
                    <View style={[styles.cardAccent, { backgroundColor: item.color }]} />

                    <View style={[styles.cardIcon, { backgroundColor: `${item.color}17` }]}>
                        <Ionicons name={item.icon} size={24} color={item.color} />
                    </View>

                    <Text style={styles.cardTitle} numberOfLines={2}>
                        {item.title}
                    </Text>
                    <Text style={styles.cardDesc} numberOfLines={2}>
                        {item.desc}
                    </Text>

                    <View style={styles.cardFoot}>
                        <Ionicons name="arrow-forward" size={14} color={item.color} />
                    </View>

                    {badge > 0 ? (
                        <View style={styles.cardBadge}>
                            <Text style={styles.cardBadgeText}>{badge > 99 ? '99+' : badge}</Text>
                        </View>
                    ) : null}
                </Pressable>
            </Animated.View>
        </Animated.View>
    );
});

// ===================== Màn hình =====================

export default function AdminDashboard() {
    const { user, token, logout, isLoading } = useAuth();
    const { width } = useWindowDimensions();

    const [query, setQuery] = useState('');
    const [menuOpen, setMenuOpen] = useState(false);
    const [counts, setCounts] = useState({ teachingRequests: 0 });

    const userName = user?.fullName || user?.username || 'Quản trị viên';
    const avatar = user?.avatar && /^https?:\/\//.test(user.avatar) ? user.avatar : null;

    const today = useMemo(
        () =>
            new Date().toLocaleDateString('vi-VN', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
            }),
        []
    );

    // Lưới co giãn: điện thoại 2 cột, máy tính bảng 3, màn rộng 4
    const columns = width >= 1100 ? 4 : width >= 720 ? 3 : 2;
    const cellWidth = `${100 / columns}%`;

    // ---------- Chặn quyền ----------
    // Chờ AuthContext đọc xong bộ nhớ máy rồi mới kiểm tra, không thì đá
    // người dùng về đăng nhập mỗi lần mở lại app.
    useEffect(() => {
        if (isLoading) return;
        if (!user || user.role !== 'admin') router.replace('/login');
    }, [user, isLoading]);

    // ---------- Việc cần làm ----------
    const loadCounts = useCallback(async () => {
        if (!token) return;
        try {
            const res = await fetch(`${API_URL}/teaching-requests?status=pending`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const body = await res.json();
            if (body?.success) setCounts({ teachingRequests: body.counts?.pending || 0 });
        } catch {
            // Số đếm chỉ để nhắc việc — lỗi thì thôi, không chặn trang
        }
    }, [token]);

    useEffect(() => {
        loadCounts();
    }, [loadCounts]);

    // ---------- Hiệu ứng header ----------
    const headerIn = useEntrance(0);
    const bannerIn = useEntrance(2, 60);

    // Chuông rung nhẹ lặp lại khi có việc chờ
    const ring = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (counts.teachingRequests <= 0) return;
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(ring, { toValue: 1, duration: 90, useNativeDriver: NATIVE }),
                Animated.timing(ring, { toValue: -1, duration: 140, useNativeDriver: NATIVE }),
                Animated.timing(ring, { toValue: 0.6, duration: 120, useNativeDriver: NATIVE }),
                Animated.timing(ring, { toValue: 0, duration: 120, useNativeDriver: NATIVE }),
                Animated.delay(2600),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [counts.teachingRequests, ring]);
    const bellRotate = ring.interpolate({ inputRange: [-1, 1], outputRange: ['-16deg', '16deg'] });

    // Menu cá nhân bung ra
    const menuAnim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(menuAnim, {
            toValue: menuOpen ? 1 : 0,
            duration: menuOpen ? 200 : 140,
            easing: Easing.out(Easing.quad),
            useNativeDriver: NATIVE,
        }).start();
    }, [menuOpen, menuAnim]);

    // ---------- Tìm chức năng ----------
    const sections = useMemo(() => {
        const q = noAccent(query.trim());
        if (!q) return MENU_SECTIONS;
        return MENU_SECTIONS.map((s) => ({
            ...s,
            items: s.items.filter((i) =>
                noAccent(`${i.title} ${i.desc} ${i.keywords || ''} ${s.section}`).includes(q)
            ),
        })).filter((s) => s.items.length > 0);
    }, [query]);

    const matchCount = sections.reduce((n, s) => n + s.items.length, 0);

    const handleLogout = async () => {
        setMenuOpen(false);
        try {
            await logout();
        } finally {
            router.replace('/login');
        }
    };

    const go = (route: string) => {
        setMenuOpen(false);
        router.push(route as any);
    };

    // Thứ tự xuất hiện chạy liên tục qua các nhóm
    let order = 0;

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <Head>
                <title>SLMS · Quản trị</title>
            </Head>

            <View style={styles.container}>
                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* ================= HEADER ================= */}
                    <View style={styles.header}>
                        <View style={styles.blobA} />
                        <View style={styles.blobB} />
                        <View style={styles.blobC} />

                        <Animated.View style={[styles.headerInner, headerIn]}>
                            <View style={styles.headerRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.greeting}>{greetingByHour()} 👋</Text>
                                    <Text style={styles.userName} numberOfLines={1}>
                                        {userName}
                                    </Text>
                                    <View style={styles.roleRow}>
                                        <View style={styles.rolePill}>
                                            <Ionicons name="shield-checkmark" size={11} color="#fff" />
                                            <Text style={styles.rolePillText}>Quản trị viên</Text>
                                        </View>
                                        <Text style={styles.dateText}>{today}</Text>
                                    </View>
                                </View>

                                <TouchableOpacity
                                    style={styles.iconBtn}
                                    onPress={() => go('/admin/teaching-requests')}
                                    accessibilityLabel="Việc cần duyệt"
                                >
                                    <Animated.View style={{ transform: [{ rotate: bellRotate }] }}>
                                        <Ionicons name="notifications-outline" size={23} color="#fff" />
                                    </Animated.View>
                                    {counts.teachingRequests > 0 ? (
                                        <View style={styles.bellBadge}>
                                            <Text style={styles.bellBadgeText}>
                                                {counts.teachingRequests > 9 ? '9+' : counts.teachingRequests}
                                            </Text>
                                        </View>
                                    ) : null}
                                </TouchableOpacity>

                                <TouchableOpacity onPress={() => setMenuOpen((v) => !v)} accessibilityLabel="Tài khoản">
                                    {avatar ? (
                                        <Image source={{ uri: avatar }} style={styles.avatar} />
                                    ) : (
                                        <View style={[styles.avatar, styles.avatarFallback]}>
                                            <Text style={styles.avatarText}>{initialsOf(userName)}</Text>
                                        </View>
                                    )}
                                </TouchableOpacity>
                            </View>

                            {/* Ô tìm chức năng */}
                            <View style={styles.searchBox}>
                                <Ionicons name="search" size={18} color="#8a94a6" />
                                <TextInput
                                    style={styles.searchInput}
                                    placeholder={`Tìm trong ${TOTAL_FEATURES} chức năng...`}
                                    placeholderTextColor="#9aa4b5"
                                    value={query}
                                    onChangeText={setQuery}
                                    autoCorrect={false}
                                />
                                {query ? (
                                    <TouchableOpacity onPress={() => setQuery('')} hitSlop={10}>
                                        <Ionicons name="close-circle" size={18} color="#b0b8c6" />
                                    </TouchableOpacity>
                                ) : null}
                            </View>
                        </Animated.View>
                    </View>

                    {/* ================= VIỆC CẦN LÀM ================= */}
                    {counts.teachingRequests > 0 && !query ? (
                        <Animated.View style={[styles.wrap, bannerIn]}>
                            <TouchableOpacity
                                style={styles.todoBanner}
                                activeOpacity={0.85}
                                onPress={() => go('/admin/teaching-requests')}
                            >
                                <View style={styles.todoIcon}>
                                    <Ionicons name="hourglass" size={20} color="#d46b08" />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.todoTitle}>
                                        {counts.teachingRequests} đề nghị nghỉ / đổi lịch đang chờ
                                    </Text>
                                    <Text style={styles.todoSub}>
                                        Giảng viên đang đợi phản hồi — chạm để duyệt
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color="#d46b08" />
                            </TouchableOpacity>
                        </Animated.View>
                    ) : null}

                    {/* ================= CHỨC NĂNG ================= */}
                    {query ? (
                        <View style={styles.wrap}>
                            <Text style={styles.resultLine}>
                                {matchCount > 0
                                    ? `${matchCount} chức năng khớp với “${query.trim()}”`
                                    : `Không có chức năng nào khớp với “${query.trim()}”`}
                            </Text>
                        </View>
                    ) : null}

                    {sections.map((section) => (
                        <View key={section.section} style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <View style={[styles.sectionIcon, { backgroundColor: `${section.color}17` }]}>
                                    <Ionicons name={section.icon} size={16} color={section.color} />
                                </View>
                                <Text style={styles.sectionTitle}>{section.section}</Text>
                                <View style={styles.sectionLine} />
                                <Text style={styles.sectionCount}>{section.items.length}</Text>
                            </View>

                            <View style={styles.grid}>
                                {section.items.map((item) => (
                                    <FeatureCard
                                        key={item.route}
                                        item={item}
                                        order={order++}
                                        width={cellWidth}
                                        badge={item.badgeKey ? counts[item.badgeKey] : 0}
                                    />
                                ))}
                            </View>
                        </View>
                    ))}

                    {sections.length === 0 ? (
                        <View style={styles.emptyBox}>
                            <Ionicons name="search-outline" size={46} color="#c3d0e4" />
                            <Text style={styles.emptyText}>Thử từ khoá khác, ví dụ “lịch”, “điểm”, “excel”</Text>
                        </View>
                    ) : null}

                    <Text style={styles.footNote}>SLMS · Hệ thống quản lý học tập</Text>
                </ScrollView>

                {/* ================= THANH DƯỚI ================= */}
                <View style={styles.footer}>
                    <TouchableOpacity style={styles.footerItem} onPress={() => setQuery('')}>
                        <Ionicons name="home" size={24} color="#214D8A" />
                        <Text style={[styles.footerLabel, styles.footerLabelActive]}>Trang chủ</Text>
                        <View style={styles.footerDot} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.footerItem} onPress={() => setMenuOpen(true)}>
                        <Ionicons name="person-circle-outline" size={24} color="#8a94a6" />
                        <Text style={styles.footerLabel}>Cá nhân</Text>
                    </TouchableOpacity>
                </View>

                {/* ================= MENU CÁ NHÂN ================= */}
                {menuOpen ? (
                    <Pressable style={styles.overlay} onPress={() => setMenuOpen(false)}>
                        <Animated.View
                            style={[
                                styles.overlayDim,
                                { opacity: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }) },
                            ]}
                        />
                        <Animated.View
                            style={[
                                styles.profileMenu,
                                {
                                    opacity: menuAnim,
                                    transform: [
                                        { translateY: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
                                        { scale: menuAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
                                    ],
                                },
                            ]}
                        >
                            {/* Chặn bấm xuyên qua menu xuống lớp phủ */}
                            <Pressable onPress={() => { }}>
                                <View style={styles.profileHeader}>
                                    {avatar ? (
                                        <Image source={{ uri: avatar }} style={styles.profileAvatar} />
                                    ) : (
                                        <View style={[styles.profileAvatar, styles.avatarFallbackDark]}>
                                            <Text style={styles.avatarText}>{initialsOf(userName)}</Text>
                                        </View>
                                    )}
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.profileName} numberOfLines={1}>
                                            {userName}
                                        </Text>
                                        <Text style={styles.profileRole} numberOfLines={1}>
                                            {user?.email || 'Quản trị viên'}
                                        </Text>
                                    </View>
                                </View>

                                <TouchableOpacity style={styles.menuItem} onPress={() => go('/admin/AdminProfileScreen')}>
                                    <View style={[styles.menuItemIcon, { backgroundColor: '#eef2f9' }]}>
                                        <Ionicons name="person-outline" size={18} color="#214D8A" />
                                    </View>
                                    <Text style={styles.menuItemText}>Thông tin cá nhân</Text>
                                    <Ionicons name="chevron-forward" size={16} color="#c3cad6" />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.menuItem}
                                    onPress={() => go('/admin/AD_ChangePasswordScreen')}
                                >
                                    <View style={[styles.menuItemIcon, { backgroundColor: '#f3eefb' }]}>
                                        <Ionicons name="lock-closed-outline" size={18} color="#8e44ad" />
                                    </View>
                                    <Text style={styles.menuItemText}>Đổi mật khẩu</Text>
                                    <Ionicons name="chevron-forward" size={16} color="#c3cad6" />
                                </TouchableOpacity>

                                <TouchableOpacity style={[styles.menuItem, styles.logoutItem]} onPress={handleLogout}>
                                    <View style={[styles.menuItemIcon, { backgroundColor: '#fff1f0' }]}>
                                        <Ionicons name="log-out-outline" size={18} color="#dc3545" />
                                    </View>
                                    <Text style={[styles.menuItemText, styles.logoutText]}>Đăng xuất</Text>
                                </TouchableOpacity>
                            </Pressable>
                        </Animated.View>
                    </Pressable>
                ) : null}
            </View>
        </SafeAreaView>
    );
}