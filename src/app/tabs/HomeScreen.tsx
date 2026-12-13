// app/tabs/HomeScreen.tsx — Trang chủ sinh viên
//
// Toàn bộ số liệu lấy từ API thật: lịch học, điểm, chuyên cần.
//
// Nguyên tắc dựng màn này: phần nào KHÔNG cần mạng thì vẽ ngay — header,
// tên sinh viên, lưới chức năng. Chỉ hai thẻ cần dữ liệu mới quay spinner
// riêng của nó. Chặn cả màn bằng một cờ `loading` chung sẽ khiến người
// dùng nhìn màn trắng đúng bằng thời gian của API chậm nhất.

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Image,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Schedule } from '../../types/schedule';
import { API_URL } from '../../config/api';
import { formatPeriodRange, getPeriod } from '../../constants/periods';
import { academicRank, formatVN } from '../../constants/grading';
import { FEATURES, HOME_FEATURES } from '../../constants/features';
import { useAuth } from '../../contexts/AuthContext';
import { styles } from '../../a_styles/style_home';
import SuggestionPreview from '../../components/SuggestionPreview';
import { useUnreadCount } from '../../utils/notifications';

// ===================== Cấu hình =====================

// Danh sách chức năng lấy từ constants/features.ts — trang chủ và màn
// "Tất cả tính năng" dùng chung một nguồn, thêm mục mới chỉ sửa một chỗ.

const DAY_NAMES = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

// ===================== Tiện ích =====================

const todayString = (): string => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
    ).padStart(2, '0')}`;
};

/** Lời chào đổi theo giờ trong ngày */
const greetingByHour = (): string => {
    const h = new Date().getHours();
    if (h < 11) return 'Chào buổi sáng';
    if (h < 13) return 'Chào buổi trưa';
    if (h < 18) return 'Chào buổi chiều';
    return 'Chào buổi tối';
};

/** Phút từ bây giờ tới giờ bắt đầu một buổi học. Âm nghĩa là đã bắt đầu. */
const minutesUntil = (dateStr: string, startPeriod: number): number | null => {
    const p = getPeriod(startPeriod);
    if (!p) return null;
    const [hh, mm] = p.start.split(':').map(Number);
    const [y, mo, d] = dateStr.substring(0, 10).split('-').map(Number);
    const at = new Date(y, mo - 1, d, hh, mm);
    return Math.round((at.getTime() - Date.now()) / 60000);
};

/** '2 giờ 15 phút nữa', 'Đang diễn ra', '25 phút nữa' */
const countdownLabel = (
    mins: number | null,
    endPeriod: number,
    dateStr: string
): string => {
    if (mins === null) return '';
    if (mins <= 0) {
        const pe = getPeriod(endPeriod);
        if (pe) {
            const [eh, em] = pe.end.split(':').map(Number);
            const [y, mo, d] = dateStr.substring(0, 10).split('-').map(Number);
            const endAt = new Date(y, mo - 1, d, eh, em);
            if (Date.now() <= endAt.getTime()) return 'Đang diễn ra';
        }
        return 'Đã kết thúc';
    }
    if (mins < 60) return `${mins} phút nữa`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h >= 24) return `${Math.floor(h / 24)} ngày nữa`;
    return m > 0 ? `${h} giờ ${m} phút nữa` : `${h} giờ nữa`;
};

const courseNameOf = (s: any): string =>
    typeof s?.courseId === 'object' && s.courseId ? s.courseId.courseName : 'Môn học';

const initialsOf = (name?: string): string =>
    (name || '?')
        .trim()
        .split(/\s+/)
        .slice(-1)[0]
        .charAt(0)
        .toUpperCase();

async function requestJSON<T = any>(url: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(url, options);
    const raw = await res.text();
    let body: any = null;
    try {
        body = raw ? JSON.parse(raw) : null;
    } catch {
        body = null;
    }
    if (!res.ok) {
        throw new Error(
            body?.message ||
            (res.status === 401 ? 'Phiên đăng nhập đã hết hạn' : `Máy chủ trả lỗi ${res.status}`)
        );
    }
    return body as T;
}

// ===================== Màn hình =====================

export default function HomeScreen() {
    const router = useRouter();
    const { user, token } = useAuth();
    const unread = useUnreadCount(token ?? null);

    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [attendance, setAttendance] = useState<any[]>([]);
    const [loadingSchedule, setLoadingSchedule] = useState(true);
    const [loadingStats, setLoadingStats] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Hiện lên dần cho đỡ khô, chạy một lần lúc mở màn
    const fade = useRef(new Animated.Value(0)).current;
    const lift = useRef(new Animated.Value(18)).current;

    const authHeaders = useMemo(
        () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
        [token]
    );

    const studentName = user?.fullName || 'Sinh viên';
    const studentCode = user?.studentId || '';
    const avatarUri = user?.avatar && /^https?:\/\//.test(user.avatar) ? user.avatar : null;

    // ---------- Tải dữ liệu ----------

    const load = useCallback(async () => {
        const userId = user?._id || user?.id;
        if (!token || !userId) {
            setLoadingSchedule(false);
            setLoadingStats(false);
            setRefreshing(false);
            return;
        }

        // Ba API chạy song song nhưng KHÔNG chờ nhau. Lịch về trước thì
        // hiện lịch trước, không để cái chậm nhất giữ cả màn hình.
        requestJSON(`${API_URL}/schedules/student/${userId}`, { headers: authHeaders })
            .then((r) => setSchedules(r?.data || []))
            .catch(() => { })
            .finally(() => {
                setLoadingSchedule(false);
                // Vòng xoay kéo-để-tải chỉ tắt ở MỘT chỗ, nếu không nó sẽ
                // tắt sớm trong khi nhánh kia còn đang chạy.
                setRefreshing(false);
            });

        Promise.allSettled([
            requestJSON(`${API_URL}/grades/student/gpa`, { headers: authHeaders }),
            requestJSON(`${API_URL}/attendance/my-attendance`, { headers: authHeaders }),
        ]).then((r) => {
            if (r[0].status === 'fulfilled') setSummary((r[0].value as any)?.data || null);
            if (r[1].status === 'fulfilled') setAttendance((r[1].value as any)?.data || []);
            setLoadingStats(false);
        });
    }, [token, user, authHeaders]);

    // Phụ thuộc cả user._id: nhiều AuthContext trả token trước rồi mới lấy
    // hồ sơ, chạy một lần theo mỗi token sẽ rơi vào nhánh thiếu userId
    // rồi không bao giờ gọi lại — đúng cảnh "phải bấm refresh mới hiện".
    useEffect(() => {
        if (!token || !(user?._id || user?.id)) return;
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token, user?._id, user?.id]);

    // Hiệu ứng chạy ngay khi mở màn, KHÔNG chờ dữ liệu — chờ thì cả khối
    // nội dung nằm ở opacity 0 tới khi API xong, hệt như chặn cả màn.
    useEffect(() => {
        Animated.parallel([
            Animated.timing(fade, { toValue: 1, duration: 420, useNativeDriver: true }),
            Animated.timing(lift, { toValue: 0, duration: 420, useNativeDriver: true }),
        ]).start();
    }, [fade, lift]);

    // ---------- Dữ liệu dẫn xuất ----------

    const today = todayString();

    const todaySchedules = useMemo(
        () =>
            schedules
                .filter((s: any) => (s.specificDate || '').substring(0, 10) === today)
                .sort((a: any, b: any) => (a.startPeriod || 0) - (b.startPeriod || 0)),
        [schedules, today]
    );

    /** Buổi học gần nhất còn chưa kết thúc, tính từ bây giờ */
    const nextClass = useMemo(() => {
        const upcoming = (schedules as any[])
            .filter((s) => (s.specificDate || '').substring(0, 10) >= today)
            .sort((a, b) => {
                const d = (a.specificDate || '').localeCompare(b.specificDate || '');
                return d !== 0 ? d : (a.startPeriod || 0) - (b.startPeriod || 0);
            });

        for (const s of upcoming) {
            const mins = minutesUntil(s.specificDate, s.startPeriod ?? 0);
            const label = countdownLabel(mins, s.endPeriod ?? 0, s.specificDate);
            if (label !== 'Đã kết thúc') return { ...s, mins, label };
        }
        return null;
    }, [schedules, today]);

    /** Ca thi gần nhất */
    const nextExam = useMemo(
        () =>
            (schedules as any[])
                .filter((s) => s.type === 'exam' && (s.specificDate || '').substring(0, 10) >= today)
                .sort((a, b) => (a.specificDate || '').localeCompare(b.specificDate || ''))[0] ||
            null,
        [schedules, today]
    );

    /** Tỷ lệ chuyên cần trung bình các môn */
    const attendanceRate = useMemo(() => {
        const rows = attendance.filter((r) => r.totalSessions > 0);
        if (rows.length === 0) return null;
        const sum = rows.reduce((acc, r) => acc + (r.attendanceRate || 0), 0);
        return sum / rows.length;
    }, [attendance]);

    /** Môn sắp chạm ngưỡng cấm thi — cảnh báo sớm còn kịp cứu */
    const atRisk = useMemo(
        () => attendance.filter((r) => r.banned || r.shouldBan || r.remainingAllowed <= 1),
        [attendance]
    );

    // /grades/my-gpa trả về PHẲNG, không có lớp `cumulative`
    const gpa4 = summary?.gpa4 ?? null;
    const rank = academicRank(gpa4);
    const earnedCredits = summary?.earnedCredits ?? 0;
    const gradedCount = summary?.gradedCount ?? 0;

    const go = (href?: string) => {
        if (href) router.navigate(href as any);
    };

    // ---------- Render ----------

    // Chỉ chặn khi CHƯA CÓ phiên đăng nhập. Cái này đọc từ bộ nhớ máy,
    // xong trong vài chục ms — khác hẳn việc chờ mạng.
    if (!user) {
        return (
            <SafeAreaView style={styles.safeContainer} edges={['top']}>
                <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color="#214D8A" />
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <ScrollView
                style={styles.container}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 28 }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            setLoadingSchedule(true);
                            setLoadingStats(true);
                            load();
                        }}
                        tintColor="#fff"
                    />
                }
            >
                {/* ===== Header — không cần API, hiện ngay ===== */}
                <View style={styles.header}>
                    {/* Hai vòng tròn mờ cho nền đỡ phẳng */}
                    <View style={styles.headerBlobA} />
                    <View style={styles.headerBlobB} />

                    <View style={styles.headerRow}>
                        <View style={styles.userInfo}>
                            <View style={styles.avatar}>
                                {avatarUri ? (
                                    <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
                                ) : (
                                    <Text style={styles.avatarText}>{initialsOf(studentName)}</Text>
                                )}
                            </View>

                            <View style={{ flex: 1 }}>
                                <Text style={styles.greeting}>{greetingByHour()},</Text>
                                <Text style={styles.studentName} numberOfLines={1}>
                                    {studentName}
                                </Text>
                                {studentCode ? (
                                    <Text style={styles.studentId}>MSSV {studentCode}</Text>
                                ) : null}
                            </View>
                        </View>

                        <TouchableOpacity
                            style={styles.bellButton}
                            onPress={() => go('/tabs/NotificationScreen')}
                            hitSlop={10}
                        >
                            <Ionicons name="notifications-outline" size={22} color="#fff" />
                            {unread > 0 ? (
                                <View style={extra.bellBadge}>
                                    <Text style={extra.bellBadgeText}>{unread > 99 ? '99+' : unread}</Text>
                                </View>
                            ) : atRisk.length > 0 ? (
                                <View style={styles.bellDot} />
                            ) : null}
                        </TouchableOpacity>
                    </View>

                    {/* Ô tìm kiếm — bấm vào mở màn Tìm kiếm */}
                    <TouchableOpacity
                        style={extra.searchBar}
                        activeOpacity={0.85}
                        onPress={() => go('/tabs/SearchScreen')}
                    >
                        <Ionicons name="search" size={17} color="rgba(255,255,255,0.85)" />
                        <Text style={extra.searchText} numberOfLines={1}>
                            Tìm môn học, lịch, điểm, phòng…
                        </Text>
                    </TouchableOpacity>
                </View>

                <Animated.View style={{ opacity: fade, transform: [{ translateY: lift }] }}>
                    {/* ===== Buổi học tiếp theo ===== */}
                    <TouchableOpacity
                        style={styles.nextCard}
                        activeOpacity={0.85}
                        onPress={() => go('/tabs/ScheduleScreen')}
                    >
                        {loadingSchedule ? (
                            <View style={styles.nextEmpty}>
                                <ActivityIndicator color="#214D8A" />
                            </View>
                        ) : nextClass ? (
                            <>
                                <View style={styles.nextTop}>
                                    <View style={styles.nextBadge}>
                                        <View
                                            style={[
                                                styles.livePulse,
                                                nextClass.label === 'Đang diễn ra' &&
                                                styles.livePulseOn,
                                            ]}
                                        />
                                        <Text style={styles.nextBadgeText}>
                                            {nextClass.label === 'Đang diễn ra'
                                                ? 'ĐANG HỌC'
                                                : 'SẮP TỚI'}
                                        </Text>
                                    </View>
                                    <Text style={styles.nextCountdown}>{nextClass.label}</Text>
                                </View>

                                <Text style={styles.nextCourse} numberOfLines={2}>
                                    {courseNameOf(nextClass)}
                                </Text>

                                <View style={styles.nextMetaRow}>
                                    <View style={styles.nextMeta}>
                                        <Ionicons name="time-outline" size={14} color="#5b6b85" />
                                        <Text style={styles.nextMetaText}>
                                            {formatPeriodRange(
                                                nextClass.startPeriod,
                                                nextClass.endPeriod
                                            )}
                                        </Text>
                                    </View>
                                    <View style={styles.nextMeta}>
                                        <Ionicons
                                            name="location-outline"
                                            size={14}
                                            color="#5b6b85"
                                        />
                                        <Text style={styles.nextMetaText}>{nextClass.room}</Text>
                                    </View>
                                </View>

                                <Text style={styles.nextDate}>
                                    {(() => {
                                        const d = new Date(nextClass.specificDate);
                                        const isToday =
                                            nextClass.specificDate.substring(0, 10) === today;
                                        return isToday
                                            ? 'Hôm nay'
                                            : `${DAY_NAMES[d.getDay()]}, ${String(
                                                d.getDate()
                                            ).padStart(2, '0')}/${String(
                                                d.getMonth() + 1
                                            ).padStart(2, '0')}`;
                                    })()}
                                </Text>
                            </>
                        ) : (
                            <View style={styles.nextEmpty}>
                                <Ionicons name="cafe-outline" size={30} color="#c8ccd4" />
                                <Text style={styles.nextEmptyText}>
                                    Không có buổi học nào sắp tới
                                </Text>
                            </View>
                        )}
                    </TouchableOpacity>

                    {/* ===== Ba số liệu thật ===== */}
                    <View style={styles.statsRow}>
                        <TouchableOpacity
                            style={styles.statCard}
                            onPress={() => go('/tabs/GradeScreen')}
                        >
                            <Text style={[styles.statValue, { color: rank.color }]}>
                                {loadingStats ? '—' : formatVN(gpa4)}
                            </Text>
                            <Text style={styles.statLabel}>Điểm tích lũy</Text>
                            <Text style={[styles.statSub, { color: rank.color }]}>
                                {loadingStats ? '' : rank.label}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.statCard}
                            onPress={() => go('/tabs/GradeScreen')}
                        >
                            <Text style={styles.statValue}>{loadingStats ? '—' : earnedCredits}</Text>
                            <Text style={styles.statLabel}>Tín chỉ đạt</Text>
                            <Text style={styles.statSub}>
                                {loadingStats ? '' : `${gradedCount} môn`}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.statCard}
                            onPress={() => go('/tabs/AttendanceScreen')}
                        >
                            <Text
                                style={[
                                    styles.statValue,
                                    attendanceRate !== null &&
                                    attendanceRate < 0.8 && { color: '#fa8c16' },
                                ]}
                            >
                                {attendanceRate !== null
                                    ? `${Math.round(attendanceRate * 100)}%`
                                    : '—'}
                            </Text>
                            <Text style={styles.statLabel}>Chuyên cần</Text>
                            <Text style={styles.statSub}>
                                {loadingStats ? '' : `${attendance.length} môn`}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* ===== Cảnh báo chuyên cần ===== */}
                    {atRisk.length > 0 && (
                        <TouchableOpacity
                            style={styles.alertCard}
                            onPress={() => go('/tabs/AttendanceScreen')}
                        >
                            <View style={styles.alertIcon}>
                                <Ionicons name="alert-circle" size={20} color="#a8071a" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.alertTitle}>
                                    {atRisk.some((r) => r.banned)
                                        ? 'Bạn đang bị cấm thi một môn'
                                        : `${atRisk.length} môn sắp chạm ngưỡng vắng`}
                                </Text>
                                <Text style={styles.alertText} numberOfLines={1}>
                                    {atRisk[0].courseName} — chạm để xem chi tiết
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={18} color="#a8071a" />
                        </TouchableOpacity>
                    )}

                    {/* ===== Lịch thi sắp tới ===== */}
                    {nextExam && (
                        <TouchableOpacity
                            style={styles.examCard}
                            onPress={() => go('/tabs/ScheduleScreen')}
                        >
                            <View style={styles.examIcon}>
                                <Ionicons name="school" size={18} color="#fff" />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.examLabel}>Lịch thi sắp tới</Text>
                                <Text style={styles.examCourse} numberOfLines={1}>
                                    {courseNameOf(nextExam)}
                                </Text>
                                <Text style={styles.examMeta}>
                                    {nextExam.specificDate.substring(8, 10)}/
                                    {nextExam.specificDate.substring(5, 7)} ·{' '}
                                    {formatPeriodRange(nextExam.startPeriod, nextExam.endPeriod)} ·
                                    Phòng {nextExam.room}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    )}

                    {/* ===== Gợi ý thông minh ===== */}
                    <SuggestionPreview style={extra.suggestions} />

                    {/* ===== Chức năng — không cần API, hiện ngay ===== */}
                    <View style={styles.todayHeader}>
                        <Text style={styles.sectionTitleInline}>Chức năng</Text>
                        <TouchableOpacity onPress={() => go('/tabs/AllFeaturesScreen')}>
                            <Text style={styles.seeAll}>Xem tất cả</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.grid}>
                        {HOME_FEATURES.map((f) => (
                            <TouchableOpacity
                                key={f.key}
                                style={styles.featureItem}
                                activeOpacity={0.7}
                                onPress={() => go(f.href)}
                            >
                                <View
                                    style={[styles.iconWrapper, { backgroundColor: `${f.color}1A` }]}
                                >
                                    <Ionicons name={f.icon as any} size={23} color={f.color} />
                                </View>
                                <Text style={styles.featureText} numberOfLines={2}>
                                    {f.title}
                                </Text>
                            </TouchableOpacity>
                        ))}

                        {/* Ô thứ tám mở màn đầy đủ, viền nét đứt cho khác hẳn 7 ô kia */}
                        <TouchableOpacity
                            style={styles.featureItem}
                            activeOpacity={0.7}
                            onPress={() => go('/tabs/AllFeaturesScreen')}
                        >
                            <View style={[styles.iconWrapper, styles.iconWrapperAll]}>
                                <Ionicons name="grid-outline" size={22} color="#214D8A" />
                            </View>
                            <Text style={styles.featureText} numberOfLines={2}>
                                Tất cả
                            </Text>
                            <View style={styles.featureBadge}>
                                <Text style={styles.featureBadgeText}>{FEATURES.length}</Text>
                            </View>
                        </TouchableOpacity>
                    </View>

                    {/* ===== Lịch hôm nay ===== */}
                    <View style={styles.todayHeader}>
                        <Text style={styles.sectionTitleInline}>Hôm nay</Text>
                        <TouchableOpacity onPress={() => go('/tabs/ScheduleScreen')}>
                            <Text style={styles.seeAll}>Xem tuần</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.todayCard}>
                        {loadingSchedule ? (
                            <View style={styles.todayEmpty}>
                                <ActivityIndicator color="#214D8A" />
                            </View>
                        ) : todaySchedules.length === 0 ? (
                            <View style={styles.todayEmpty}>
                                <Ionicons name="sunny-outline" size={28} color="#c8ccd4" />
                                <Text style={styles.todayEmptyText}>
                                    Hôm nay bạn không có buổi học nào
                                </Text>
                            </View>
                        ) : (
                            todaySchedules.map((s: any, i: number) => {
                                const p = getPeriod(s.startPeriod);
                                const isExam = s.type === 'exam';
                                const mins = minutesUntil(s.specificDate, s.startPeriod ?? 0);
                                const live =
                                    countdownLabel(mins, s.endPeriod ?? 0, s.specificDate) ===
                                    'Đang diễn ra';

                                return (
                                    <View
                                        key={s._id}
                                        style={[
                                            styles.todayRow,
                                            i === todaySchedules.length - 1 && {
                                                borderBottomWidth: 0,
                                            },
                                        ]}
                                    >
                                        <View style={styles.todayTime}>
                                            <Text style={styles.todayHour}>{p?.start || '--'}</Text>
                                            <Text style={styles.todayPeriod}>
                                                T{s.startPeriod}
                                                {s.endPeriod !== s.startPeriod
                                                    ? `-${s.endPeriod}`
                                                    : ''}
                                            </Text>
                                        </View>

                                        <View
                                            style={[
                                                styles.todayLine,
                                                isExam && { backgroundColor: '#ff4d4f' },
                                                live && { backgroundColor: '#52c41a' },
                                            ]}
                                        />

                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.todayCourse} numberOfLines={1}>
                                                {courseNameOf(s)}
                                            </Text>
                                            <Text style={styles.todayRoom}>
                                                Phòng {s.room}
                                                {isExam ? ' · Thi' : ''}
                                            </Text>
                                        </View>

                                        {live && (
                                            <View style={styles.liveChip}>
                                                <Text style={styles.liveChipText}>Đang học</Text>
                                            </View>
                                        )}
                                    </View>
                                );
                            })
                        )}
                    </View>
                </Animated.View>
            </ScrollView>
        </SafeAreaView>
    );
}
// Kiểu riêng cho các phần mới thêm (tìm kiếm, số thông báo, gợi ý).
// Để ở đây cho khỏi phải sửa a_styles/style_home.tsx.
const extra = StyleSheet.create({
    bellBadge: {
        position: 'absolute',
        top: 2,
        right: 0,
        minWidth: 18,
        height: 18,
        borderRadius: 9,
        paddingHorizontal: 4,
        backgroundColor: '#ff4d4f',
        borderWidth: 1.5,
        borderColor: '#214D8A',
        alignItems: 'center',
        justifyContent: 'center',
    },
    bellBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        marginTop: 14,
        height: 40,
        borderRadius: 20,
        paddingHorizontal: 14,
        backgroundColor: 'rgba(255,255,255,0.16)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.22)',
    },
    searchText: { flex: 1, color: 'rgba(255,255,255,0.85)', fontSize: 14 },
    suggestions: { marginHorizontal: 16, marginTop: 12, marginBottom: 6 },
});
