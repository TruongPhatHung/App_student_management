// app/lecturer/dashboard.tsx — Trang chủ giảng viên
//
// Mở app lên là thấy ngay: buổi dạy kế tiếp (đếm ngược, nút điểm danh),
// lịch hôm nay, và đề nghị nghỉ/đổi lịch vừa được trả lời.
//
// Dữ liệu lấy từ /teaching-requests/my-sessions và /teaching-requests/mine
// — hai API đã có ở chức năng xin nghỉ/đổi lịch.

import { useAuth } from '@/contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import Head from 'expo-router/head';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Easing,
    Image,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_lecturer_dashboard';
import { API_URL } from '../../config/api';
import { formatPeriodRange, getPeriod } from '../../constants/periods';

const NATIVE = Platform.OS !== 'web';

// ===================== Chức năng =====================

interface MenuItem {
    title: string;
    desc: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    route: string;
    badgeKey?: 'pendingRequests';
}

const MENU_ITEMS: MenuItem[] = [
    {
        title: 'Lịch giảng dạy',
        desc: 'Lịch dạy và gác thi theo tuần',
        icon: 'calendar',
        color: '#ef6b0c',
        route: '/lecturer/lecturer-schedule',
    },
    {
        title: 'Lớp giảng dạy',
        desc: 'Danh sách lớp bạn phụ trách',
        icon: 'people',
        color: '#4A90E2',
        route: '/lecturer/lecturer-class',
    },
    {
        title: 'Điểm danh',
        desc: 'Mở mã QR / mã điểm danh',
        icon: 'qr-code',
        color: '#1fae4b',
        route: '/lecturer/lecturer-attendance',
    },
    {
        title: 'Thống kê chuyên cần',
        desc: 'Tỷ lệ vắng, đề nghị cấm thi',
        icon: 'bar-chart',
        color: '#0aa5b0',
        route: '/lecturer/LE_AttendanceStatsScreen',
    },
    {
        title: 'Nhập điểm',
        desc: 'Điểm giữa kỳ, cuối kỳ, xuất Excel',
        icon: 'create',
        color: '#e8590c',
        route: '/lecturer/LE_GradeEntryScreen',
    },
    {
        title: 'Nghỉ / đổi lịch dạy',
        desc: 'Gửi và theo dõi đề nghị',
        icon: 'swap-horizontal',
        color: '#8e44ad',
        route: '/lecturer/LE_TeachingRequestScreen',
        badgeKey: 'pendingRequests',
    },
];

// ===================== Kiểu dữ liệu =====================

interface Session {
    _id: string;
    courseCode: string;
    courseName: string;
    specificDate: string;
    startPeriod: number;
    endPeriod: number;
    room: string;
    targetClass: string;
    targetGroup?: string;
    type: string;
    pendingType: string | null;
}

interface MyRequest {
    _id: string;
    type: 'leave' | 'reschedule';
    status: 'pending' | 'approved' | 'rejected' | 'cancelled';
    reviewedAt?: string;
    reviewNote?: string;
    original: { courseName: string; specificDate: string };
}

// ===================== Tiện ích =====================

const localToday = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const greetingByHour = () => {
    const h = new Date().getHours();
    if (h < 11) return 'Chào buổi sáng';
    if (h < 13) return 'Chào buổi trưa';
    if (h < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
};

const initialsOf = (name: string) => {
    const parts = (name || 'G').trim().split(/\s+/);
    return (parts[parts.length - 1] || 'G').charAt(0).toUpperCase();
};

const DOW = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

const dayLabel = (day: string, today: string) => {
    if (day === today) return 'Hôm nay';
    const d = new Date(`${day}T00:00:00`);
    const t = new Date(`${today}T00:00:00`);
    const diff = Math.round((d.getTime() - t.getTime()) / 86400000);
    if (diff === 1) return 'Ngày mai';
    return `${DOW[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** Mốc bắt đầu / kết thúc của một buổi theo giờ máy */
const sessionTimes = (s: Session) => {
    const a = getPeriod(s.startPeriod);
    const b = getPeriod(s.endPeriod);
    if (!a || !b) return null;
    const [y, m, d] = s.specificDate.split('-').map(Number);
    const [sh, sm] = a.start.split(':').map(Number);
    const [eh, em] = b.end.split(':').map(Number);
    return {
        start: new Date(y, m - 1, d, sh, sm).getTime(),
        end: new Date(y, m - 1, d, eh, em).getTime(),
    };
};

/** 'Còn 25 phút', 'Còn 2 giờ 10 phút', 'Đang diễn ra' */
const countdown = (s: Session, now: number): { text: string; live: boolean; done: boolean } => {
    const t = sessionTimes(s);
    if (!t) return { text: '', live: false, done: false };
    if (now >= t.end) return { text: 'Đã kết thúc', live: false, done: true };
    if (now >= t.start) {
        return { text: `Đang diễn ra · còn ${duration(t.end - now)}`, live: true, done: false };
    }
    const mins = Math.ceil((t.start - now) / 60000);
    if (mins >= 24 * 60) return { text: `Còn ${Math.round(mins / 1440)} ngày`, live: false, done: false };
    return { text: `Còn ${duration(t.start - now)}`, live: false, done: false };
};

/** 145 phút -> '2 giờ 25 phút', 40 phút -> '40 phút' */
const duration = (ms: number): string => {
    const mins = Math.max(1, Math.ceil(ms / 60000));
    if (mins < 60) return `${mins} phút`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h} giờ ${m} phút` : `${h} giờ`;
};

const TYPE_LABEL: Record<string, string> = { theory: 'Lý thuyết', practice: 'Thực hành' };

// ===================== Hiệu ứng =====================

function useEntrance(order: number, base = 0) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, {
            toValue: 1,
            duration: 420,
            delay: base + Math.min(order, 12) * 55,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: NATIVE,
        }).start();
    }, [v, order, base]);
    return {
        opacity: v,
        transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
    };
}

/** Chấm xanh nhấp nháy cho buổi đang diễn ra */
function LiveDot() {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(v, { toValue: 1, duration: 900, useNativeDriver: NATIVE }),
                Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: NATIVE }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [v]);
    return (
        <View style={styles.liveDotWrap}>
            <Animated.View
                style={[
                    styles.liveDotRing,
                    {
                        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.4] }) }],
                    },
                ]}
            />
            <View style={styles.liveDot} />
        </View>
    );
}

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
    const entrance = useEntrance(order, 260);
    const scale = useRef(new Animated.Value(1)).current;
    const pressTo = (to: number) =>
        Animated.spring(scale, { toValue: to, friction: 6, tension: 220, useNativeDriver: NATIVE }).start();

    return (
        <Animated.View style={[styles.cardCell, { width: width as any }, entrance]}>
            <Animated.View style={{ flex: 1, transform: [{ scale }] }}>
                <Pressable
                    onPressIn={() => pressTo(0.95)}
                    onPressOut={() => pressTo(1)}
                    onPress={() => router.push(item.route as any)}
                    style={({ hovered }: any) => [styles.card, hovered && styles.cardHover]}
                    accessibilityRole="button"
                    accessibilityLabel={item.title}
                >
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
                            <Text style={styles.cardBadgeText}>{badge}</Text>
                        </View>
                    ) : null}
                </Pressable>
            </Animated.View>
        </Animated.View>
    );
});

// ===================== Màn hình =====================

export default function LecturerDashboard() {
    const { user, token, logout, isLoading } = useAuth();
    const { width } = useWindowDimensions();

    const [sessions, setSessions] = useState<Session[]>([]);
    const [requests, setRequests] = useState<MyRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    // Đồng hồ để đếm ngược tự cập nhật mỗi 30 giây
    const [now, setNow] = useState(Date.now());

    const userName = user?.fullName || user?.username || 'Giảng viên';
    const avatar = user?.avatar && /^https?:\/\//.test(user.avatar) ? user.avatar : null;
    const today = localToday();

    const columns = width >= 1100 ? 3 : width >= 720 ? 3 : 2;
    const cellWidth = `${100 / columns}%`;
    const wide = width >= 900;

    // ---------- Chặn quyền ----------
    useEffect(() => {
        if (isLoading) return;
        if (!user || user.role !== 'lecturer') router.replace('/login');
    }, [user, isLoading]);

    // ---------- Tải ----------
    const load = useCallback(async () => {
        if (!token) return;
        const headers = { Authorization: `Bearer ${token}` };
        const [s, r] = await Promise.allSettled([
            fetch(`${API_URL}/teaching-requests/my-sessions`, { headers }).then((x) => x.json()),
            fetch(`${API_URL}/teaching-requests/mine`, { headers }).then((x) => x.json()),
        ]);
        if (s.status === 'fulfilled' && s.value?.success) setSessions(s.value.data || []);
        else console.warn('[Dashboard] lịch dạy lỗi');
        if (r.status === 'fulfilled' && r.value?.success) setRequests(r.value.data || []);
        setNow(Date.now());
        setLoading(false);
        setRefreshing(false);
    }, [token]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 30000);
        return () => clearInterval(t);
    }, []);

    // ---------- Dẫn xuất ----------
    const upcoming = useMemo(
        () => sessions.filter((s) => !countdown(s, now).done),
        [sessions, now]
    );
    const next = upcoming[0] || null;
    const nextInfo = next ? countdown(next, now) : null;
    const todayList = useMemo(() => sessions.filter((s) => s.specificDate === today), [sessions, today]);
    const weekCount = useMemo(() => {
        const end = new Date(`${today}T00:00:00`).getTime() + 7 * 86400000;
        return sessions.filter((s) => new Date(`${s.specificDate}T00:00:00`).getTime() < end).length;
    }, [sessions, today]);

    const pendingRequests = requests.filter((r) => r.status === 'pending').length;

    // Đề nghị vừa được trả lời trong 3 ngày — báo cho giảng viên biết
    const recentReply = useMemo(() => {
        const since = Date.now() - 3 * 86400000;
        return (
            requests.find(
                (r) =>
                    (r.status === 'approved' || r.status === 'rejected') &&
                    r.reviewedAt &&
                    new Date(r.reviewedAt).getTime() >= since
            ) || null
        );
    }, [requests]);

    // ---------- Hiệu ứng ----------
    const headerIn = useEntrance(0);
    const heroIn = useEntrance(1, 80);
    const todayIn = useEntrance(2, 140);

    const menuAnim = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(menuAnim, {
            toValue: menuOpen ? 1 : 0,
            duration: menuOpen ? 200 : 140,
            easing: Easing.out(Easing.quad),
            useNativeDriver: NATIVE,
        }).start();
    }, [menuOpen, menuAnim]);

    const go = (route: string) => {
        setMenuOpen(false);
        router.push(route as any);
    };

    const handleLogout = async () => {
        setMenuOpen(false);
        try {
            await logout();
        } finally {
            router.replace('/login');
        }
    };

    // ---------- Khối buổi dạy kế tiếp ----------
    const heroCard = (
        <Animated.View style={[styles.heroCard, heroIn]}>
            {loading ? (
                <View style={styles.heroEmpty}>
                    <ActivityIndicator color="#214D8A" />
                </View>
            ) : next && nextInfo ? (
                <>
                    <View style={styles.heroTop}>
                        <View style={[styles.heroBadge, nextInfo.live && styles.heroBadgeLive]}>
                            {nextInfo.live ? <LiveDot /> : <Ionicons name="time" size={12} color="#214D8A" />}
                            <Text style={[styles.heroBadgeText, nextInfo.live && styles.heroBadgeTextLive]}>
                                {nextInfo.live ? 'ĐANG DẠY' : 'BUỔI DẠY KẾ TIẾP'}
                            </Text>
                        </View>
                        <Text style={[styles.heroCountdown, nextInfo.live && { color: '#237804' }]}>
                            {nextInfo.text}
                        </Text>
                    </View>

                    <Text style={styles.heroCourse} numberOfLines={2}>
                        {next.courseName}
                    </Text>

                    <View style={styles.heroMetaRow}>
                        <View style={styles.heroMeta}>
                            <Ionicons name="calendar-outline" size={14} color="#5b6b85" />
                            <Text style={styles.heroMetaText}>{dayLabel(next.specificDate, today)}</Text>
                        </View>
                        <View style={styles.heroMeta}>
                            <Ionicons name="time-outline" size={14} color="#5b6b85" />
                            <Text style={styles.heroMetaText}>{formatPeriodRange(next.startPeriod, next.endPeriod)}</Text>
                        </View>
                        <View style={styles.heroMeta}>
                            <Ionicons name="location-outline" size={14} color="#5b6b85" />
                            <Text style={styles.heroMetaText}>{next.room}</Text>
                        </View>
                        <View style={styles.heroMeta}>
                            <Ionicons name="people-outline" size={14} color="#5b6b85" />
                            <Text style={styles.heroMetaText}>
                                {next.targetClass}
                                {next.targetGroup && next.targetGroup !== 'all' ? ` · N${next.targetGroup}` : ''}
                            </Text>
                        </View>
                    </View>

                    {next.pendingType ? (
                        <View style={styles.heroWarn}>
                            <Ionicons name="hourglass-outline" size={13} color="#d46b08" />
                            <Text style={styles.heroWarnText}>
                                Buổi này đang có đề nghị {next.pendingType === 'leave' ? 'xin nghỉ' : 'đổi lịch'} chờ duyệt
                            </Text>
                        </View>
                    ) : null}

                    <View style={styles.heroActions}>
                        <TouchableOpacity
                            style={styles.heroPrimary}
                            onPress={() => go('/lecturer/lecturer-attendance')}
                        >
                            <Ionicons name="qr-code" size={16} color="#fff" />
                            <Text style={styles.heroPrimaryText}>Mở điểm danh</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.heroSecondary}
                            onPress={() => go('/lecturer/lecturer-schedule')}
                        >
                            <Text style={styles.heroSecondaryText}>Xem lịch tuần</Text>
                        </TouchableOpacity>
                    </View>
                </>
            ) : (
                <View style={styles.heroEmpty}>
                    <Ionicons name="cafe-outline" size={34} color="#c3d0e4" />
                    <Text style={styles.heroEmptyText}>Không có buổi dạy nào trong 60 ngày tới</Text>
                </View>
            )}
        </Animated.View>
    );

    // ---------- Khối hôm nay ----------
    const todayCard = (
        <Animated.View style={[styles.todayCard, todayIn]}>
            <View style={styles.blockHead}>
                <Text style={styles.blockTitle}>Hôm nay</Text>
                <Text style={styles.blockMeta}>
                    {todayList.length ? `${todayList.length} buổi` : ''}
                </Text>
            </View>

            {loading ? null : todayList.length === 0 ? (
                <View style={styles.todayEmpty}>
                    <Ionicons name="sunny-outline" size={26} color="#c3d0e4" />
                    <Text style={styles.todayEmptyText}>Hôm nay bạn không có buổi dạy nào</Text>
                </View>
            ) : (
                todayList.map((s, i) => {
                    const c = countdown(s, now);
                    const p = getPeriod(s.startPeriod);
                    return (
                        <View
                            key={s._id}
                            style={[styles.timelineRow, i === todayList.length - 1 && { borderBottomWidth: 0 }]}
                        >
                            <View style={styles.timelineTime}>
                                <Text style={[styles.timelineHour, c.done && styles.dim]}>{p?.start || '--'}</Text>
                                <Text style={styles.timelinePeriod}>
                                    T{s.startPeriod}
                                    {s.endPeriod !== s.startPeriod ? `-${s.endPeriod}` : ''}
                                </Text>
                            </View>
                            <View
                                style={[
                                    styles.timelineBar,
                                    s.type === 'practice' && { backgroundColor: '#0aa5b0' },
                                    c.live && { backgroundColor: '#52c41a' },
                                    c.done && { backgroundColor: '#d9dee8' },
                                ]}
                            />
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.timelineCourse, c.done && styles.dim]} numberOfLines={1}>
                                    {s.courseName}
                                </Text>
                                <Text style={styles.timelineMeta} numberOfLines={1}>
                                    {s.room} · {s.targetClass} · {TYPE_LABEL[s.type] || s.type}
                                </Text>
                            </View>
                            {c.live ? (
                                <View style={styles.livePill}>
                                    <Text style={styles.livePillText}>Đang dạy</Text>
                                </View>
                            ) : c.done ? (
                                <Ionicons name="checkmark-circle" size={18} color="#b7eb8f" />
                            ) : null}
                        </View>
                    );
                })
            )}
        </Animated.View>
    );

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <Head>
                <title>SLMS · Giảng viên</title>
            </Head>

            <View style={styles.container}>
                <ScrollView
                    style={{ flex: 1 }}
                    contentContainerStyle={{ paddingBottom: 30 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => {
                                setRefreshing(true);
                                load();
                            }}
                            tintColor="#fff"
                        />
                    }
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
                                            <Ionicons name="school" size={11} color="#fff" />
                                            <Text style={styles.rolePillText}>Giảng viên</Text>
                                        </View>
                                        {user?.lecturerId ? (
                                            <Text style={styles.headerSub}>{user.lecturerId}</Text>
                                        ) : null}
                                    </View>
                                </View>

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

                            {/* Ba con số nhanh */}
                            <View style={styles.statRow}>
                                <View style={styles.stat}>
                                    <Text style={styles.statValue}>{loading ? '–' : todayList.length}</Text>
                                    <Text style={styles.statLabel}>Buổi hôm nay</Text>
                                </View>
                                <View style={styles.statDivider} />
                                <View style={styles.stat}>
                                    <Text style={styles.statValue}>{loading ? '–' : weekCount}</Text>
                                    <Text style={styles.statLabel}>7 ngày tới</Text>
                                </View>
                                <View style={styles.statDivider} />
                                <View style={styles.stat}>
                                    <Text style={styles.statValue}>{loading ? '–' : pendingRequests}</Text>
                                    <Text style={styles.statLabel}>Đề nghị chờ</Text>
                                </View>
                            </View>
                        </Animated.View>
                    </View>

                    <View style={styles.body}>
                        {/* Đề nghị vừa được trả lời */}
                        {recentReply ? (
                            <TouchableOpacity
                                style={[
                                    styles.replyBanner,
                                    recentReply.status === 'rejected' && styles.replyBannerRejected,
                                ]}
                                activeOpacity={0.85}
                                onPress={() => go('/lecturer/LE_TeachingRequestScreen')}
                            >
                                <Ionicons
                                    name={recentReply.status === 'approved' ? 'checkmark-circle' : 'close-circle'}
                                    size={22}
                                    color={recentReply.status === 'approved' ? '#237804' : '#a8071a'}
                                />
                                <View style={{ flex: 1 }}>
                                    <Text
                                        style={[
                                            styles.replyTitle,
                                            recentReply.status === 'rejected' && { color: '#a8071a' },
                                        ]}
                                    >
                                        Đề nghị {recentReply.type === 'leave' ? 'xin nghỉ' : 'đổi lịch'}{' '}
                                        {recentReply.status === 'approved' ? 'đã được duyệt' : 'bị từ chối'}
                                    </Text>
                                    <Text style={styles.replySub} numberOfLines={1}>
                                        {recentReply.original.courseName} ·{' '}
                                        {dayLabel(recentReply.original.specificDate, today)}
                                        {recentReply.reviewNote ? ` — ${recentReply.reviewNote}` : ''}
                                    </Text>
                                </View>
                                <Ionicons name="chevron-forward" size={16} color="#8a94a6" />
                            </TouchableOpacity>
                        ) : null}

                        {/* Màn rộng: hai khối đứng cạnh nhau */}
                        <View style={[styles.topBlocks, wide && styles.topBlocksWide]}>
                            <View style={wide ? styles.half : undefined}>{heroCard}</View>
                            <View style={wide ? styles.half : undefined}>{todayCard}</View>
                        </View>

                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Chức năng</Text>
                            <View style={styles.sectionLine} />
                        </View>

                        <View style={styles.grid}>
                            {MENU_ITEMS.map((item, i) => (
                                <FeatureCard
                                    key={item.route}
                                    item={item}
                                    order={i}
                                    width={cellWidth}
                                    badge={item.badgeKey === 'pendingRequests' ? pendingRequests : 0}
                                />
                            ))}
                        </View>

                        <Text style={styles.footNote}>SLMS · Hệ thống quản lý học tập</Text>
                    </View>
                </ScrollView>

                {/* ================= THANH DƯỚI ================= */}
                <View style={styles.footer}>
                    <TouchableOpacity style={styles.footerItem} onPress={() => load()}>
                        <Ionicons name="home" size={24} color="#214D8A" />
                        <Text style={[styles.footerLabel, styles.footerLabelActive]}>Trang chủ</Text>
                        <View style={styles.footerDot} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.footerItem} onPress={() => go('/lecturer/lecturer-schedule')}>
                        <Ionicons name="calendar-outline" size={24} color="#8a94a6" />
                        <Text style={styles.footerLabel}>Lịch dạy</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.footerItem} onPress={() => setMenuOpen(true)}>
                        <Ionicons name="person-circle-outline" size={24} color="#8a94a6" />
                        <Text style={styles.footerLabel}>Cá nhân</Text>
                    </TouchableOpacity>
                </View>

                {/* ================= MENU CÁ NHÂN ================= */}
                {menuOpen ? (
                    <Pressable style={styles.overlay} onPress={() => setMenuOpen(false)}>
                        <Animated.View style={[styles.overlayDim, { opacity: menuAnim }]} />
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
                                            {user?.email || 'Giảng viên'}
                                        </Text>
                                    </View>
                                </View>

                                <TouchableOpacity style={styles.menuItem} onPress={() => go('/lecturer/LecturerProfileScreen')}>
                                    <View style={[styles.menuItemIcon, { backgroundColor: '#eef2f9' }]}>
                                        <Ionicons name="person-outline" size={18} color="#214D8A" />
                                    </View>
                                    <Text style={styles.menuItemText}>Thông tin cá nhân</Text>
                                    <Ionicons name="chevron-forward" size={16} color="#c3cad6" />
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.menuItem} onPress={() => go('/lecturer/LE_ChangePasswordScreen')}>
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