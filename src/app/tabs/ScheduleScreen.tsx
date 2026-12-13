// app/tabs/ScheduleScreen.tsx — Lịch học của sinh viên
//
// Nhìn vào là biết ngay:
//   • Đang xem TUẦN NÀO: "Tuần này", "Tuần trước", "Tuần sau", "3 tuần nữa"…
//     kèm khoảng ngày. Xa tuần hiện tại thì có nút "Về tuần này".
//   • HÔM NAY ở đâu trong tuần: ô ngày được viền, có vạch "Bây giờ 14:20"
//     chen giữa buổi đã học và buổi sắp học.
//   • Trạng thái từng buổi: Đã học (mờ đi) · Đang học (xanh lá) · Sắp tới
//     (còn bao lâu) · Thi (cam đỏ, nổi bật).
//
// Hai cách xem: CẢ TUẦN (mặc định, các ngày xếp dọc, bấm ô ngày để nhảy tới)
// và TỪNG NGÀY (chia Sáng / Chiều / Tối).

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    LayoutChangeEvent,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_student_schedule';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { getPeriod } from '../../constants/periods';
import { useAuth } from '../../contexts/AuthContext';

// ===================== Kiểu dữ liệu =====================

interface Schedule {
    _id: string;
    courseId: { _id: string; courseName: string; courseCode: string; credits?: number } | string | null;
    lecturerId?: { _id: string; fullName: string; degree?: string } | string | null;
    lecturer?: string;
    room: string;
    invigilatorIds?: ({ _id: string; fullName: string } | string)[];
    exam?: { format?: string; durationMinutes?: number; note?: string };
    specificDate: string;
    startPeriod?: number;
    endPeriod?: number;
    session?: string;
    startTime?: string;
    endTime?: string;
    semester: string;
    type: string;
    targetClass: string;
    targetGroup: string;
    studentIds?: any[];
}

type Status = 'done' | 'live' | 'soon' | 'later';

interface Item {
    s: Schedule;
    day: string; // YYYY-MM-DD
    start: string; // HH:MM
    end: string;
    startAt: number; // ms
    endAt: number;
    session: 'morning' | 'afternoon' | 'evening';
}

type Filter = 'all' | 'study' | 'exam';
type Mode = 'week' | 'day';

// ===================== Hằng số =====================

const DAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const DAY_LONG = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

const TYPE: Record<string, { label: string; color: string; bg: string }> = {
    theory: { label: 'Lý thuyết', color: '#1d6fe0', bg: '#e8f1fe' },
    practice: { label: 'Thực hành', color: '#2e9e44', bg: '#e9f7ec' },
    exam: { label: 'Thi', color: '#d4380d', bg: '#fff1eb' },
};

const SESSION_META = {
    morning: { label: 'Sáng', icon: 'partly-sunny-outline' },
    afternoon: { label: 'Chiều', icon: 'sunny-outline' },
    evening: { label: 'Tối', icon: 'moon-outline' },
} as const;

const DAY_MS = 86400000;

// ===================== Tiện ích ngày giờ =====================

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (s: string) => {
    const [y, m, d] = s.slice(0, 10).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
};
const ddmm = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
const at = (day: string, hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    const d = parseDay(day);
    d.setHours(h || 0, m || 0, 0, 0);
    return d.getTime();
};

/** Thứ Hai của tuần chứa ngày d */
const mondayOf = (d: Date) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    const wd = x.getDay();
    x.setDate(x.getDate() - (wd === 0 ? 6 : wd - 1));
    return x;
};

const addDays = (d: Date, n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
};

/** "Tuần này", "Tuần trước", "Tuần sau", "3 tuần nữa", "2 tuần trước" */
const weekLabel = (offset: number) => {
    if (offset === 0) return 'Tuần này';
    if (offset === -1) return 'Tuần trước';
    if (offset === 1) return 'Tuần sau';
    return offset > 0 ? `${offset} tuần nữa` : `${-offset} tuần trước`;
};

/** "còn 25 phút", "còn 2 giờ 10 phút", "còn 3 ngày" */
const untilLabel = (ms: number) => {
    const m = Math.round(ms / 60000);
    if (m < 60) return `còn ${m} phút`;
    const h = Math.floor(m / 60);
    if (h < 24) return `còn ${h} giờ${m % 60 ? ` ${m % 60} phút` : ''}`;
    return `còn ${Math.round(h / 24)} ngày`;
};

const courseOf = (s: Schedule) =>
    s.courseId && typeof s.courseId === 'object' ? s.courseId : { courseName: 'Môn học', courseCode: '', credits: undefined };

const lecturerOf = (s: Schedule) => {
    if (s.type === 'exam') {
        const names = (s.invigilatorIds || [])
            .map((x) => (typeof x === 'object' && x ? x.fullName : null))
            .filter(Boolean);
        return names.length ? `Coi thi: ${names.join(', ')}` : 'Chưa phân công coi thi';
    }
    const l = s.lecturerId && typeof s.lecturerId === 'object' ? s.lecturerId : null;
    return l?.fullName ? `${l.degree ? `${l.degree} ` : ''}${l.fullName}` : s.lecturer || 'Chưa phân công giảng viên';
};

/** Giờ bắt đầu/kết thúc: ưu tiên theo tiết, lịch cũ thì dùng startTime/endTime */
function toItem(s: Schedule): Item | null {
    if (!s.specificDate) return null;
    const day = s.specificDate.slice(0, 10);
    const a = getPeriod(s.startPeriod);
    const b = getPeriod(s.endPeriod ?? s.startPeriod);
    const start = a?.start || s.startTime || '00:00';
    const end = b?.end || s.endTime || start;
    const session =
        (a?.session as Item['session']) ||
        (s.session === 'afternoon' || s.session === 'evening' ? s.session : null) ||
        (Number(start.slice(0, 2)) >= 18 ? 'evening' : Number(start.slice(0, 2)) >= 12 ? 'afternoon' : 'morning');
    return { s, day, start, end, startAt: at(day, start), endAt: at(day, end), session };
}

const statusOf = (it: Item, now: number): Status => {
    if (now >= it.endAt) return 'done';
    if (now >= it.startAt) return 'live';
    if (it.startAt - now <= 3 * 3600000) return 'soon';
    return 'later';
};

// ===================== Thẻ một buổi học =====================

function SessionCard({ it, now }: { it: Item; now: number }) {
    const { s } = it;
    const t = TYPE[s.type] || TYPE.theory;
    const c = courseOf(s);
    const st = statusOf(it, now);
    const isExam = s.type === 'exam';
    const periods =
        s.startPeriod != null ? (s.startPeriod === s.endPeriod || s.endPeriod == null ? `Tiết ${s.startPeriod}` : `Tiết ${s.startPeriod}–${s.endPeriod}`) : '';
    const group =
        s.type === 'practice' && s.targetGroup && s.targetGroup !== 'all'
            ? `Nhóm ${String(s.targetGroup).replace(/^group/i, '')}`
            : '';

    return (
        <View style={[styles.card, isExam && styles.cardExam, st === 'live' && styles.cardLive, st === 'done' && styles.cardDone]}>
            <View style={styles.timeCol}>
                <Text style={[styles.timeStart, st === 'done' && styles.textDone]}>{it.start}</Text>
                <View style={[styles.timeBar, { backgroundColor: st === 'live' ? '#2e9e44' : t.color }, st === 'done' && { opacity: 0.35 }]} />
                <Text style={styles.timeEnd}>{it.end}</Text>
            </View>

            <View style={styles.cardBody}>
                <View style={styles.cardTop}>
                    <View style={[styles.typePill, { backgroundColor: t.bg }]}>
                        <Text style={[styles.typePillText, { color: t.color }]}>{t.label}</Text>
                    </View>
                    {st === 'live' ? (
                        <View style={styles.livePill}>
                            <View style={styles.liveDot} />
                            <Text style={styles.livePillText}>Đang học</Text>
                        </View>
                    ) : st === 'done' ? (
                        <View style={styles.donePill}>
                            <Ionicons name="checkmark" size={11} color="#8a94a6" />
                            <Text style={styles.donePillText}>{isExam ? 'Đã thi' : 'Đã học'}</Text>
                        </View>
                    ) : st === 'soon' ? (
                        <Text style={styles.soonText}>{untilLabel(it.startAt - now)}</Text>
                    ) : null}
                </View>

                <Text style={[styles.course, st === 'done' && styles.textDone]} numberOfLines={2}>
                    {isExam ? `Thi ${c.courseName}` : c.courseName}
                </Text>

                <View style={styles.metaRow}>
                    <View style={styles.meta}>
                        <Ionicons name="location-outline" size={13} color="#5b6b85" />
                        <Text style={styles.metaStrong}>{s.room || '—'}</Text>
                    </View>
                    {periods ? (
                        <View style={styles.meta}>
                            <Ionicons name="time-outline" size={13} color="#5b6b85" />
                            <Text style={styles.metaText}>{periods}</Text>
                        </View>
                    ) : null}
                    {group ? (
                        <View style={styles.meta}>
                            <Ionicons name="people-outline" size={13} color="#5b6b85" />
                            <Text style={styles.metaText}>{group}</Text>
                        </View>
                    ) : null}
                </View>

                <Text style={styles.lecturer} numberOfLines={1}>
                    {lecturerOf(s)}
                    {c.courseCode ? ` · ${c.courseCode}` : ''}
                </Text>

                {isExam && (s.exam?.format || s.exam?.durationMinutes) ? (
                    <Text style={styles.examInfo}>
                        {[s.exam?.format, s.exam?.durationMinutes ? `${s.exam.durationMinutes} phút` : ''].filter(Boolean).join(' · ')}
                        {s.exam?.note ? ` — ${s.exam.note}` : ''}
                    </Text>
                ) : null}
            </View>
        </View>
    );
}

/** Vạch "Bây giờ" chen giữa buổi đã qua và buổi sắp tới của hôm nay */
const NowLine = ({ now }: { now: number }) => {
    const d = new Date(now);
    return (
        <View style={styles.nowLine}>
            <View style={styles.nowDot} />
            <Text style={styles.nowText}>
                Bây giờ {pad(d.getHours())}:{pad(d.getMinutes())}
            </Text>
            <View style={styles.nowRule} />
        </View>
    );
};

/**
 * Danh sách buổi của một ngày. Vạch "Bây giờ" đặt trước buổi đầu tiên chưa
 * kết thúc (hoặc cuối danh sách nếu đã học hết). `nowBefore` / `nowAtEnd`
 * cho phép màn Theo ngày tính một lần cho cả ngày rồi chia theo buổi, để
 * vạch chỉ xuất hiện đúng MỘT chỗ.
 */
const nowAnchor = (items: Item[], now: number) => {
    const i = items.findIndex((it) => it.endAt > now);
    if (i === -1) return { before: null as string | null, atEnd: items.length > 0 };
    // Đang học thì thẻ đã nổi bật màu xanh — không cần vạch
    return { before: statusOf(items[i], now) === 'live' ? null : items[i].s._id, atEnd: false };
};

function DayList({ items, now, nowBefore = null, nowAtEnd = false }: { items: Item[]; now: number; nowBefore?: string | null; nowAtEnd?: boolean }) {
    return (
        <>
            {items.map((it) => (
                <View key={it.s._id}>
                    {it.s._id === nowBefore ? <NowLine now={now} /> : null}
                    <SessionCard it={it} now={now} />
                </View>
            ))}
            {nowAtEnd ? <NowLine now={now} /> : null}
        </>
    );
}

// ===================== Màn hình =====================

export default function ScheduleScreen() {
    const { token, user } = useAuth();
    const [all, setAll] = useState<Schedule[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [now, setNow] = useState(Date.now());

    const today = useMemo(() => ymd(new Date(now)), [now]);
    const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
    const [selectedDay, setSelectedDay] = useState(() => ymd(new Date()));
    const [mode, setMode] = useState<Mode>('week');
    const [filter, setFilter] = useState<Filter>('all');

    const scrollRef = useRef<ScrollView>(null);
    const dayY = useRef<Record<string, number>>({});

    // Đồng hồ: cập nhật trạng thái "đang học / còn x phút" mỗi phút
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(t);
    }, []);

    const load = useCallback(async () => {
        const userId = user?._id || user?.id;
        if (!token || !userId) return;
        try {
            setError('');
            const res = await fetch(`${API_URL}/schedules/student/${userId}?t=${Date.now()}`, {
                headers: { Authorization: `Bearer ${token}`, 'Cache-Control': 'no-cache' },
            });
            const body = await res.json();
            if (!res.ok || !body?.success) throw new Error(body?.message || `Máy chủ trả lỗi ${res.status}`);
            setAll(body.data || []);
        } catch (e: any) {
            setError(e.message || 'Không tải được lịch học');
        } finally {
            setLoading(false);
            setRefreshing(false);
            setNow(Date.now());
        }
    }, [token, user?._id, user?.id]);

    useEffect(() => {
        load();
    }, [load]);

    // ---------- Dữ liệu ----------

    /** Buổi thực hành chia nhóm: chỉ giữ nhóm có mình */
    const mine = useMemo(() => {
        const ids = [user?.studentId, user?._id, user?.id].filter(Boolean).map(String);
        return all.filter((s) => {
            if (s.type !== 'practice' || !s.targetGroup || s.targetGroup === 'all') return true;
            if (!Array.isArray(s.studentIds) || !s.studentIds.length) return true;
            return s.studentIds.some((st) => ids.includes(String(typeof st === 'object' && st ? st.studentId || st._id || st.id : st)));
        });
    }, [all, user?.studentId, user?._id, user?.id]);

    const items = useMemo(
        () =>
            mine
                .filter((s) => (filter === 'all' ? true : filter === 'exam' ? s.type === 'exam' : s.type !== 'exam'))
                .map(toItem)
                .filter((x): x is Item => !!x)
                .sort((a, b) => a.startAt - b.startAt),
        [mine, filter]
    );

    const byDay = useMemo(() => {
        const m = new Map<string, Item[]>();
        for (const it of items) {
            if (!m.has(it.day)) m.set(it.day, []);
            m.get(it.day)!.push(it);
        }
        return m;
    }, [items]);

    const days = useMemo(() => Array.from({ length: 7 }, (_, i) => ymd(addDays(weekStart, i))), [weekStart]);
    const weekItems = useMemo(() => days.flatMap((d) => byDay.get(d) || []), [days, byDay]);

    const offset = Math.round((weekStart.getTime() - mondayOf(new Date(now)).getTime()) / (7 * DAY_MS));
    const weekEnd = addDays(weekStart, 6);

    const stats = useMemo(() => {
        const courses = new Set(weekItems.map((it) => courseOf(it.s).courseName));
        return {
            sessions: weekItems.filter((it) => it.s.type !== 'exam').length,
            exams: weekItems.filter((it) => it.s.type === 'exam').length,
            courses: courses.size,
            left: weekItems.filter((it) => it.endAt > now).length,
        };
    }, [weekItems, now]);

    /** Lịch gần nhất phía trước, để gợi ý khi tuần đang xem trống */
    const nextItem = useMemo(() => items.find((it) => it.endAt > now) || null, [items, now]);

    // ---------- Điều hướng ----------

    const goWeek = (delta: number) => {
        const ws = addDays(weekStart, delta * 7);
        setWeekStart(ws);
        // Giữ cùng thứ trong tuần khi chuyển tuần
        const keep = (parseDay(selectedDay).getDay() + 6) % 7;
        setSelectedDay(ymd(addDays(ws, keep)));
        dayY.current = {};
        scrollRef.current?.scrollTo({ y: 0, animated: false });
    };

    const goToday = () => {
        const d = new Date();
        setWeekStart(mondayOf(d));
        setSelectedDay(ymd(d));
        dayY.current = {};
        setTimeout(() => {
            const y = dayY.current[ymd(d)];
            if (mode === 'week' && y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
        }, 120);
    };

    const goTo = (day: string) => {
        const ws = mondayOf(parseDay(day));
        setWeekStart(ws);
        setSelectedDay(day);
        dayY.current = {};
        setTimeout(() => {
            const y = dayY.current[day];
            if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
        }, 150);
    };

    const pickDay = (day: string) => {
        setSelectedDay(day);
        if (mode === 'week') {
            const y = dayY.current[day];
            if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
        }
    };

    // Mở màn: cuộn tới hôm nay
    const scrolledOnce = useRef(false);
    const onDayLayout = (day: string) => (e: LayoutChangeEvent) => {
        dayY.current[day] = e.nativeEvent.layout.y;
        if (!scrolledOnce.current && day === today && mode === 'week' && offset === 0) {
            scrolledOnce.current = true;
            const y = e.nativeEvent.layout.y;
            if (y > 40) setTimeout(() => scrollRef.current?.scrollTo({ y: y - 8, animated: false }), 0);
        }
    };

    // ---------- Giao diện ----------

    const weekTone = offset === 0 ? styles.weekNow : offset < 0 ? styles.weekPast : styles.weekFuture;

    const renderDayHeader = (day: string) => {
        const d = parseDay(day);
        const isToday = day === today;
        const isPast = day < today;
        const n = (byDay.get(day) || []).length;
        return (
            <View style={styles.dayHead}>
                <Text style={[styles.dayHeadTitle, isPast && styles.textDone, isToday && styles.dayHeadToday]}>
                    {DAY_LONG[d.getDay()]}, {ddmm(d)}
                </Text>
                {isToday ? (
                    <View style={styles.todayTag}>
                        <Text style={styles.todayTagText}>Hôm nay</Text>
                    </View>
                ) : day === ymd(addDays(new Date(now), 1)) ? (
                    <Text style={styles.dayHeadHint}>Ngày mai</Text>
                ) : isPast ? (
                    <Text style={styles.dayHeadHint}>Đã qua</Text>
                ) : null}
                <Text style={styles.dayHeadCount}>{n ? `${n} buổi` : ''}</Text>
            </View>
        );
    };

    const sel = byDay.get(selectedDay) || [];

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader
                    title="Lịch học"
                    subtitle={user?.class ? `Lớp ${user.class}` : undefined}
                    backFallback="/tabs/HomeScreen"
                    actions={[{ icon: 'refresh-outline', onPress: () => { setRefreshing(true); load(); } }]}
                />

                {/* ---------- Chọn tuần ---------- */}
                <View style={styles.weekBar}>
                    <TouchableOpacity style={styles.arrow} onPress={() => goWeek(-1)} hitSlop={8}>
                        <Ionicons name="chevron-back" size={22} color="#214D8A" />
                    </TouchableOpacity>
                    <View style={styles.weekCenter}>
                        <View style={[styles.weekBadge, weekTone]}>
                            <Text style={[styles.weekBadgeText, offset === 0 && styles.weekBadgeTextNow]}>{weekLabel(offset)}</Text>
                        </View>
                        <Text style={styles.weekRange}>
                            {ddmm(weekStart)} – {ddmm(weekEnd)}/{weekEnd.getFullYear()}
                        </Text>
                    </View>
                    <TouchableOpacity style={styles.arrow} onPress={() => goWeek(1)} hitSlop={8}>
                        <Ionicons name="chevron-forward" size={22} color="#214D8A" />
                    </TouchableOpacity>
                </View>

                {/* ---------- 7 ô ngày ---------- */}
                <View style={styles.strip}>
                    {days.map((day) => {
                        const d = parseDay(day);
                        const n = (byDay.get(day) || []).length;
                        const hasExam = (byDay.get(day) || []).some((it) => it.s.type === 'exam');
                        const isToday = day === today;
                        const isSel = day === selectedDay;
                        const isPast = day < today;
                        return (
                            <TouchableOpacity
                                key={day}
                                style={[styles.dayCell, isToday && styles.dayCellToday, isSel && styles.dayCellSel]}
                                onPress={() => pickDay(day)}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.dayCellWd, isPast && !isSel && styles.textDone, isSel && styles.dayCellTextSel]}>
                                    {DAY_SHORT[d.getDay()]}
                                </Text>
                                <Text style={[styles.dayCellNum, isPast && !isSel && styles.textDone, isSel && styles.dayCellTextSel]}>
                                    {d.getDate()}
                                </Text>
                                <View style={styles.dots}>
                                    {n === 0 ? (
                                        <View style={[styles.dot, { backgroundColor: 'transparent' }]} />
                                    ) : (
                                        Array.from({ length: Math.min(n, 3) }).map((_, i) => (
                                            <View
                                                key={i}
                                                style={[
                                                    styles.dot,
                                                    { backgroundColor: isSel ? '#fff' : hasExam && i === 0 ? '#d4380d' : '#214D8A' },
                                                ]}
                                            />
                                        ))
                                    )}
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {/* ---------- Tóm tắt tuần + bộ lọc ---------- */}
                <View style={styles.toolbar}>
                    <View style={styles.segment}>
                        {(['week', 'day'] as Mode[]).map((m) => (
                            <TouchableOpacity key={m} style={[styles.segBtn, mode === m && styles.segBtnOn]} onPress={() => setMode(m)}>
                                <Text style={[styles.segText, mode === m && styles.segTextOn]}>{m === 'week' ? 'Cả tuần' : 'Theo ngày'}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                    <View style={styles.segment}>
                        {(['all', 'study', 'exam'] as Filter[]).map((f) => (
                            <TouchableOpacity key={f} style={[styles.segBtn, filter === f && styles.segBtnOn]} onPress={() => setFilter(f)}>
                                <Text style={[styles.segText, filter === f && styles.segTextOn]}>
                                    {f === 'all' ? 'Tất cả' : f === 'study' ? 'Học' : 'Thi'}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {offset !== 0 ? (
                    <TouchableOpacity style={styles.backToday} onPress={goToday}>
                        <Ionicons name="return-down-back" size={14} color="#fff" />
                        <Text style={styles.backTodayText}>Về tuần này</Text>
                    </TouchableOpacity>
                ) : null}

                <ScrollView
                    ref={scrollRef}
                    style={{ flex: 1 }}
                    contentContainerStyle={styles.scroll}
                    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
                >
                    {loading ? (
                        <View style={styles.center}>
                            <ActivityIndicator size="large" color="#214D8A" />
                            <Text style={styles.centerText}>Đang tải lịch học…</Text>
                        </View>
                    ) : error && !all.length ? (
                        <View style={styles.center}>
                            <Ionicons name="cloud-offline-outline" size={40} color="#b0b8c6" />
                            <Text style={styles.errorText}>{error}</Text>
                            <TouchableOpacity style={styles.retry} onPress={() => { setLoading(true); load(); }}>
                                <Text style={styles.retryText}>Thử lại</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <>
                            {/* Tóm tắt tuần */}
                            <View style={styles.summary}>
                                <View style={styles.sumItem}>
                                    <Text style={styles.sumNum}>{stats.sessions}</Text>
                                    <Text style={styles.sumLabel}>buổi học</Text>
                                </View>
                                <View style={styles.sumDivider} />
                                <View style={styles.sumItem}>
                                    <Text style={styles.sumNum}>{stats.courses}</Text>
                                    <Text style={styles.sumLabel}>môn</Text>
                                </View>
                                <View style={styles.sumDivider} />
                                <View style={styles.sumItem}>
                                    <Text style={[styles.sumNum, stats.exams > 0 && { color: '#d4380d' }]}>{stats.exams}</Text>
                                    <Text style={styles.sumLabel}>lịch thi</Text>
                                </View>
                                {offset >= 0 ? (
                                    <>
                                        <View style={styles.sumDivider} />
                                        <View style={styles.sumItem}>
                                            <Text style={styles.sumNum}>{stats.left}</Text>
                                            <Text style={styles.sumLabel}>còn lại</Text>
                                        </View>
                                    </>
                                ) : null}
                            </View>

                            {mode === 'week' ? (
                                weekItems.length === 0 ? (
                                    <View style={styles.center}>
                                        <Ionicons name="cafe-outline" size={40} color="#c8ccd4" />
                                        <Text style={styles.centerText}>{weekLabel(offset)} không có lịch {filter === 'exam' ? 'thi' : 'học'}</Text>
                                        {nextItem && nextItem.day > days[6] ? (
                                            <TouchableOpacity style={styles.jump} onPress={() => goTo(nextItem.day)}>
                                                <Text style={styles.jumpText}>
                                                    Lịch gần nhất: {DAY_LONG[parseDay(nextItem.day).getDay()]} {ddmm(parseDay(nextItem.day))} ›
                                                </Text>
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>
                                ) : (
                                    days.map((day) => {
                                        const list = byDay.get(day) || [];
                                        const isToday = day === today;
                                        return (
                                            <View key={day} onLayout={onDayLayout(day)} style={[styles.dayBlock, isToday && styles.dayBlockToday]}>
                                                {renderDayHeader(day)}
                                                {list.length ? (
                                                    (() => {
                                                        const a = isToday ? nowAnchor(list, now) : { before: null, atEnd: false };
                                                        return <DayList items={list} now={now} nowBefore={a.before} nowAtEnd={a.atEnd} />;
                                                    })()
                                                ) : (
                                                    <Text style={styles.free}>Không có lịch</Text>
                                                )}
                                            </View>
                                        );
                                    })
                                )
                            ) : (
                                <View style={[styles.dayBlock, selectedDay === today && styles.dayBlockToday]}>
                                    {renderDayHeader(selectedDay)}
                                    {(['morning', 'afternoon', 'evening'] as const).map((ss, si, arr) => {
                                        const list = sel.filter((it) => it.session === ss);
                                        const a = selectedDay === today ? nowAnchor(sel, now) : { before: null, atEnd: false };
                                        // Học hết trong ngày: vạch nằm cuối buổi cuối cùng có lịch
                                        const lastWithItems = [...arr].reverse().find((x) => sel.some((it) => it.session === x));
                                        return (
                                            <View key={ss} style={styles.sessionBlock}>
                                                <View style={styles.sessionHead}>
                                                    <Ionicons name={SESSION_META[ss].icon} size={14} color="#8a94a6" />
                                                    <Text style={styles.sessionTitle}>{SESSION_META[ss].label}</Text>
                                                </View>
                                                {list.length ? (
                                                    <DayList items={list} now={now} nowBefore={a.before} nowAtEnd={a.atEnd && ss === lastWithItems} />
                                                ) : (
                                                    <Text style={styles.freeSmall}>Trống</Text>
                                                )}
                                            </View>
                                        );
                                    })}
                                </View>
                            )}

                            <View style={styles.legend}>
                                {Object.values(TYPE).map((t) => (
                                    <View key={t.label} style={styles.legendItem}>
                                        <View style={[styles.legendDot, { backgroundColor: t.color }]} />
                                        <Text style={styles.legendText}>{t.label}</Text>
                                    </View>
                                ))}
                                <View style={styles.legendItem}>
                                    <View style={[styles.legendDot, { backgroundColor: '#2e9e44' }]} />
                                    <Text style={styles.legendText}>Đang học</Text>
                                </View>
                            </View>
                        </>
                    )}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
}