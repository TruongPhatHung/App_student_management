// app/lecturer/schedule.tsx
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import AppHeader from '../../components/AppHeader';
import { confirmAction, notify } from '../../utils/confirm';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
    ROW_HEIGHT,
    styles
} from '../../a_styles/style_lecturer_schedule';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';

// ===== Bảng tiết học — phải khớp với constants/periods.js bên backend =====
const PERIODS = [
    { period: 1, start: '07:00', end: '07:50', session: 'morning' },
    { period: 2, start: '07:50', end: '08:40', session: 'morning' },
    { period: 3, start: '08:40', end: '09:30', session: 'morning' },
    { period: 4, start: '09:45', end: '10:35', session: 'morning' },
    { period: 5, start: '10:35', end: '11:25', session: 'morning' },

    { period: 6, start: '13:20', end: '14:10', session: 'afternoon' },
    { period: 7, start: '14:10', end: '15:00', session: 'afternoon' },
    { period: 8, start: '15:00', end: '15:50', session: 'afternoon' },
    { period: 9, start: '16:05', end: '16:55', session: 'afternoon' },
    { period: 10, start: '16:55', end: '17:45', session: 'afternoon' },

    { period: 11, start: '18:20', end: '19:05', session: 'evening' },
    { period: 12, start: '19:05', end: '19:55', session: 'evening' },
    { period: 13, start: '19:55', end: '20:45', session: 'evening' },
];

// Tiết cuối của mỗi ca — vẽ đường kẻ đậm phân cách
const SESSION_END_PERIODS = [5, 10];

const DAY_NAMES = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

interface Course {
    _id: string;
    courseCode: string;
    courseName: string;
    credits?: number;
}

interface Schedule {
    _id: string;
    courseId: Course | null;
    lecturer?: string;
    room: string;
    specificDate: string;      // YYYY-MM-DD
    session: string;
    startPeriod: number;
    endPeriod: number;
    startTime: string;
    endTime: string;
    semester: string;
    type: string;
    targetClass: string;
    targetGroup?: string;
    studentIds?: any[];
}

/** Chuỗi YYYY-MM-DD → Date theo giờ địa phương (tránh lệch múi giờ) */
const parseLocalDate = (dateStr: string): Date => {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
        return new Date(+parts[0], +parts[1] - 1, +parts[2]);
    }
    return new Date(dateStr);
};

/** Date → YYYY-MM-DD theo giờ địa phương */
const toDateString = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

/** Lấy ngày thứ Hai của tuần chứa ngày truyền vào */
const getMonday = (date: Date): Date => {
    const d = new Date(date);
    const day = d.getDay();               // 0 = CN
    const diff = day === 0 ? -6 : 1 - day; // CN lùi về thứ 2 tuần trước
    d.setDate(d.getDate() + diff);
    d.setHours(0, 0, 0, 0);
    return d;
};

export default function LecturerSchedule() {
    const { token } = useAuth();

    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [weekStart, setWeekStart] = useState<Date>(() => getMonday(new Date()));
    const [selected, setSelected] = useState<Schedule | null>(null);

    const todayString = toDateString(new Date());

    // 7 ngày trong tuần đang xem
    const weekDays = useMemo(() => {
        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date(weekStart);
            d.setDate(weekStart.getDate() + i);
            return d;
        });
    }, [weekStart]);

    const fetchSchedules = useCallback(async () => {
        if (!token) return;

        try {
            const from = toDateString(weekDays[0]);
            const to = toDateString(weekDays[6]);

            const res = await fetch(
                `${API_URL}/lecturer/my-schedule?from=${from}&to=${to}`,
                {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                }
            );

            const data = await res.json();
            console.log('📅 Lịch giảng dạy:', data);

            if (data.success) {
                setSchedules(data.data || []);
            } else {
                await notify('Lỗi', data.message || 'Không tải được lịch giảng dạy');
            }
        } catch (error) {
            console.error('❌ Error fetching schedule:', error);
            await notify('Lỗi', 'Không thể kết nối đến server');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token, weekDays]);

    useEffect(() => {
        setLoading(true);
        fetchSchedules();
    }, [fetchSchedules]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchSchedules();
    };

    const shiftWeek = (weeks: number) => {
        const d = new Date(weekStart);
        d.setDate(d.getDate() + weeks * 7);
        setWeekStart(d);
    };

    const goToday = () => setWeekStart(getMonday(new Date()));

    // Gom lịch theo ngày để vẽ nhanh
    const schedulesByDate = useMemo(() => {
        const map = new Map<string, Schedule[]>();
        schedules.forEach(s => {
            const list = map.get(s.specificDate) || [];
            list.push(s);
            map.set(s.specificDate, list);
        });
        return map;
    }, [schedules]);

    const weekLabel = `${weekDays[0].getDate()}/${weekDays[0].getMonth() + 1} - ${weekDays[6].getDate()}/${weekDays[6].getMonth() + 1}/${weekDays[6].getFullYear()}`;

    const cardStyleFor = (type: string) => {
        if (type === 'practice') return styles.classCardPractice;
        if (type === 'exam') return styles.classCardExam;
        return null;
    };

    const typeLabel = (type: string) =>
        type === 'practice' ? 'Thực hành' : type === 'exam' ? 'Thi' : 'Lý thuyết';

    const typeColor = (type: string) =>
        type === 'practice' ? '#52c41a' : type === 'exam' ? '#ff4d4f' : '#1890ff';

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <View style={styles.container}>
                {/* Header */}
                <AppHeader
                    title="Lịch giảng dạy"
                    subtitle={weekLabel}
                    backFallback="/lecturer/dashboard"
                    actions={[{ icon: 'refresh-outline', onPress: onRefresh }]}
                />

                {/* Thanh chọn tuần */}
                <View style={styles.weekBar}>
                    <TouchableOpacity style={styles.weekNavButton} onPress={() => shiftWeek(-1)}>
                        <Ionicons name="chevron-back" size={20} color="#214D8A" />
                    </TouchableOpacity>

                    <View style={{ flex: 1 }}>
                        <Text style={styles.weekLabel}>{weekLabel}</Text>
                        <Text style={styles.weekSubLabel}>
                            {schedules.length} buổi dạy trong tuần
                        </Text>
                    </View>

                    <TouchableOpacity style={styles.todayButton} onPress={goToday}>
                        <Text style={styles.todayButtonText}>Hôm nay</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.weekNavButton, { marginLeft: 8 }]}
                        onPress={() => shiftWeek(1)}
                    >
                        <Ionicons name="chevron-forward" size={20} color="#214D8A" />
                    </TouchableOpacity>
                </View>

                <View style={styles.legendBar}>
    <View style={styles.legendItem}>
        <View style={[styles.legendDot, { backgroundColor: '#e8e4d9', borderColor: '#8a7f6b' }]} />
        <Text style={styles.legendText}>Lý thuyết</Text>
    </View>
    <View style={styles.legendItem}>
        <View style={[styles.legendDot, { backgroundColor: '#dff0d8', borderColor: '#52c41a' }]} />
        <Text style={styles.legendText}>Thực hành</Text>
    </View>
    <View style={styles.legendItem}>
        <View style={[styles.legendDot, { backgroundColor: '#fde2e2', borderColor: '#ff4d4f' }]} />
        <Text style={styles.legendText}>Coi thi</Text>
    </View>
</View>

                {/* Lưới thời khóa biểu */}
                {loading ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#6C63FF" />
                    </View>
                ) : (
                    <ScrollView
                        style={styles.gridWrapper}
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        stickyHeaderIndices={[]}
                    >
                        <View>
                            {/* Hàng tiêu đề ngày */}
                            <View style={styles.dayHeaderRow}>
                                <View style={styles.gutterHeader}>
                                    <Text style={styles.gutterHeaderText}>Tiết</Text>
                                </View>
                                {weekDays.map((d) => {
                                    const ds = toDateString(d);
                                    const isToday = ds === todayString;
                                    return (
                                        <View
                                            key={ds}
                                            style={[styles.dayHeader, isToday && styles.dayHeaderToday]}
                                        >
                                            <Text style={[styles.dayName, isToday && styles.dayNameToday]}>
                                                {DAY_NAMES[d.getDay()]}
                                            </Text>
                                            <Text style={styles.dayDate}>
                                                {String(d.getDate()).padStart(2, '0')}/
                                                {String(d.getMonth() + 1).padStart(2, '0')}/
                                                {d.getFullYear()}
                                            </Text>
                                        </View>
                                    );
                                })}
                            </View>

                            {/* Thân lưới */}
                            <ScrollView
                                showsVerticalScrollIndicator={false}
                                refreshControl={
                                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                                }
                            >
                                <View style={styles.gridBody}>
                                    {/* Cột số tiết */}
                                    <View style={styles.gutterColumn}>
                                        {PERIODS.map((p) => (
                                            <View
                                                key={p.period}
                                                style={[
                                                    styles.gutterCell,
                                                    SESSION_END_PERIODS.includes(p.period) && styles.sessionDivider,
                                                ]}
                                            >
                                                <Text style={styles.gutterCellText}>{p.period}</Text>
                                                <Text style={styles.gutterCellTime}>{p.start}</Text>
                                            </View>
                                        ))}
                                    </View>

                                    {/* 7 cột ngày */}
                                    {weekDays.map((d) => {
                                        const ds = toDateString(d);
                                        const isToday = ds === todayString;
                                        const daySchedules = schedulesByDate.get(ds) || [];

                                        return (
                                            <View
                                                key={ds}
                                                style={[styles.dayColumn, isToday && styles.dayColumnToday]}
                                            >
                                                {/* Ô lưới nền */}
                                                {PERIODS.map((p) => (
                                                    <View
                                                        key={p.period}
                                                        style={[
                                                            styles.gridCell,
                                                            SESSION_END_PERIODS.includes(p.period) && styles.sessionDivider,
                                                        ]}
                                                    />
                                                ))}

                                                {/* Thẻ môn học đặt chồng lên lưới */}
                                                {daySchedules.map((s) => {
                                                    const start = s.startPeriod || 1;
                                                    const end = s.endPeriod || start;
                                                    const span = Math.max(1, end - start + 1);

                                                    return (
                                                        <TouchableOpacity
                                                            key={s._id}
                                                            activeOpacity={0.7}
                                                            onPress={() => setSelected(s)}
                                                            style={[
                                                                styles.classCard,
                                                                cardStyleFor(s.type),
                                                                {
                                                                    top: (start - 1) * ROW_HEIGHT + 3,
                                                                    height: span * ROW_HEIGHT - 6,
                                                                },
                                                            ]}
                                                        >
                                                            <Text style={styles.classCourseName} numberOfLines={2}>
                                                                {s.courseId?.courseName || 'Môn học'}
                                                                {s.type === 'practice' ? ' (TH)' : ' (LT)'}
                                                            </Text>
                                                            <Text style={styles.classCourseCode} numberOfLines={1}>
                                                                {s.courseId?.courseCode || ''}
                                                            </Text>
                                                            {span >= 2 && (
                                                                <>
                                                                    <Text style={styles.classPeriod}>
                                                                        Tiết {start} - {end}
                                                                    </Text>
                                                                    <Text style={styles.classRoom}>
                                                                        Phòng: {s.room}
                                                                    </Text>
                                                                </>
                                                            )}
                                                        </TouchableOpacity>
                                                    );
                                                })}
                                            </View>
                                        );
                                    })}
                                </View>
                            </ScrollView>
                        </View>
                    </ScrollView>
                )}

                {!loading && schedules.length === 0 && (
                    <View style={{ position: 'absolute', top: '45%', left: 0, right: 0, alignItems: 'center' }}>
                        <Ionicons name="calendar-outline" size={56} color="#ccc" />
                        <Text style={styles.emptyText}>Tuần này không có lịch dạy</Text>
                        <Text style={styles.emptySubText}>Dùng mũi tên để xem tuần khác</Text>
                    </View>
                )}

                {/* Modal chi tiết buổi dạy */}
                <Modal
                    visible={selected !== null}
                    transparent
                    animationType="slide"
                    onRequestClose={() => setSelected(null)}
                >
                    <TouchableOpacity
                        style={styles.modalOverlay}
                        activeOpacity={1}
                        onPress={() => setSelected(null)}
                    >
                        <TouchableOpacity activeOpacity={1} style={styles.modalSheet}>
                            <View style={styles.modalHandle} />

                            {selected && (
                                <>
                                    <View
                                        style={[
                                            styles.typeBadge,
                                            { backgroundColor: typeColor(selected.type) },
                                        ]}
                                    >
                                        <Text style={styles.typeBadgeText}>
                                            {typeLabel(selected.type)}
                                        </Text>
                                    </View>

                                    <Text style={styles.modalTitle}>
                                        {selected.courseId?.courseName || 'Môn học'}
                                    </Text>
                                    <Text style={styles.modalSubtitle}>
                                        {selected.courseId?.courseCode || ''}
                                        {selected.courseId?.credits
                                            ? ` · ${selected.courseId.credits} tín chỉ`
                                            : ''}
                                    </Text>

                                    <View style={styles.detailRow}>
                                        <Ionicons name="calendar-outline" size={18} color="#888" />
                                        <Text style={styles.detailLabel}>Ngày</Text>
                                        <Text style={styles.detailValue}>
                                            {DAY_NAMES[parseLocalDate(selected.specificDate).getDay()]},{' '}
                                            {parseLocalDate(selected.specificDate).toLocaleDateString('vi-VN')}
                                        </Text>
                                    </View>

                                    <View style={styles.detailRow}>
                                        <Ionicons name="time-outline" size={18} color="#888" />
                                        <Text style={styles.detailLabel}>Tiết</Text>
                                        <Text style={styles.detailValue}>
                                            {selected.startPeriod} - {selected.endPeriod} ({selected.startTime} - {selected.endTime})
                                        </Text>
                                    </View>

                                    <View style={styles.detailRow}>
                                        <Ionicons name="location-outline" size={18} color="#888" />
                                        <Text style={styles.detailLabel}>Phòng</Text>
                                        <Text style={styles.detailValue}>{selected.room}</Text>
                                    </View>

                                    <View style={styles.detailRow}>
                                        <Ionicons name="people-outline" size={18} color="#888" />
                                        <Text style={styles.detailLabel}>Lớp</Text>
                                        <Text style={styles.detailValue}>
                                            {selected.targetClass}
                                            {selected.targetGroup && selected.targetGroup !== 'all'
                                                ? ` · ${selected.targetGroup === 'group1' ? 'Nhóm 1' : 'Nhóm 2'}`
                                                : ''}
                                        </Text>
                                    </View>

                                    <View style={styles.detailRow}>
                                        <Ionicons name="school-outline" size={18} color="#888" />
                                        <Text style={styles.detailLabel}>Học kỳ</Text>
                                        <Text style={styles.detailValue}>{selected.semester}</Text>
                                    </View>

                                    <TouchableOpacity
                                        style={styles.closeButton}
                                        onPress={() => setSelected(null)}
                                    >
                                        <Text style={styles.closeButtonText}>Đóng</Text>
                                    </TouchableOpacity>
                                </>
                            )}
                        </TouchableOpacity>
                    </TouchableOpacity>
                </Modal>
            </View>
        </SafeAreaView>
    );
}