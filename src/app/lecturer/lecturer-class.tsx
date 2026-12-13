// app/lecturer/lecturer-class.tsx
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_lecturer_class';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';

interface ClassItem {
    id: string;            // scheduleId — dùng để gọi /lecturer/classes/:scheduleId/students
    courseName: string;
    courseCode: string;
    credits?: number;
    className: string;
    semester: string;
    room: string;
    studentCount: number;
    periodText: string;
}

/**
 * Chuẩn hóa 1 phần tử API trả về (Schedule) về dạng ClassItem.
 * Đọc nhiều tên trường khác nhau để không vỡ nếu backend đặt tên hơi khác.
 */
const normalizeClass = (c: any): ClassItem => {
    const start = c.startPeriod;
    const end = c.endPeriod ?? start;
    return {
        id: String(c._id ?? c.id ?? c.scheduleId ?? ''),
        courseName: c.courseId?.courseName ?? c.course?.courseName ?? c.course?.name ?? c.courseName ?? 'Môn học',
        courseCode: c.courseId?.courseCode ?? c.course?.courseCode ?? c.course?.code ?? c.courseCode ?? '',
        credits: c.courseId?.credits ?? c.course?.credits,
        className: c.targetClass ?? c.classCode ?? c.className ?? '',
        semester: c.semester ?? '',
        room: c.room ?? '',
        studentCount: c.studentCount ?? c.studentIds?.length ?? c.students?.length ?? 0,
        periodText: start ? `Tiết ${start}${end && end !== start ? ` - ${end}` : ''}` : '',
    };
};

export default function LecturerClass() {
    const { token } = useAuth();

    const [classes, setClasses] = useState<ClassItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState('');
    const [semester, setSemester] = useState<string | null>(null);

    const loadClasses = useCallback(async () => {
        if (!token) return;
        try {
            setError(null);
            const res = await fetch(`${API_URL}/lecturer/my-classes`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            const data = await res.json();
            console.log('🏫 Lớp giảng dạy:', data);

            if (Array.isArray(data) || data.success !== false) {
                const list = Array.isArray(data) ? data : data.data ?? data.classes ?? [];
                setClasses(list.map(normalizeClass));
            } else {
                setError(data.message || 'Không tải được danh sách lớp');
            }
        } catch (e) {
            console.error('❌ Error fetching classes:', e);
            setError('Không thể kết nối đến server');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token]);

    useEffect(() => {
        loadClasses();
    }, [loadClasses]);

    const onRefresh = () => {
        setRefreshing(true);
        loadClasses();
    };

    const semesters = useMemo(
        () => Array.from(new Set(classes.map((c) => c.semester).filter(Boolean))).sort().reverse(),
        [classes]
    );

    const visible = useMemo(() => {
        const kw = query.trim().toLowerCase();
        return classes.filter(
            (c) =>
                (!semester || c.semester === semester) &&
                (!kw ||
                    c.courseName.toLowerCase().includes(kw) ||
                    c.courseCode.toLowerCase().includes(kw) ||
                    c.className.toLowerCase().includes(kw))
        );
    }, [classes, semester, query]);

    const totalStudents = visible.reduce((sum, c) => sum + c.studentCount, 0);

    const openClass = (c: ClassItem) => {
        router.push({
            pathname: '/lecturer/class-detail',
            params: {
                id: c.id,
                courseName: c.courseName,
                courseCode: c.courseCode,
                credits: c.credits ? String(c.credits) : '',
                className: c.className,
                semester: c.semester,
                room: c.room,
                periodText: c.periodText,
            },
        } as any);
    };

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <View style={styles.container}>
                <AppHeader
                    title="Lớp giảng dạy"
                    subtitle={loading ? undefined : `${visible.length} lớp · ${totalStudents} sinh viên`}
                    backFallback="/lecturer/dashboard"
                    actions={[{ icon: 'refresh-outline', onPress: onRefresh }]}
                />

                <View style={styles.searchBox}>
                    <Ionicons name="search" size={18} color="#6b7280" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Tìm theo môn, mã môn hoặc lớp"
                        value={query}
                        onChangeText={setQuery}
                    />
                </View>

                {semesters.length > 0 && (
                    <View>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipRow}
                        >
                            <TouchableOpacity
                                style={[styles.chip, !semester && styles.chipActive]}
                                onPress={() => setSemester(null)}
                            >
                                <Text style={[styles.chipText, !semester && styles.chipTextActive]}>Tất cả</Text>
                            </TouchableOpacity>
                            {semesters.map((s) => (
                                <TouchableOpacity
                                    key={s}
                                    style={[styles.chip, semester === s && styles.chipActive]}
                                    onPress={() => setSemester(s)}
                                >
                                    <Text style={[styles.chipText, semester === s && styles.chipTextActive]}>{s}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                )}

                {loading ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : error ? (
                    <View style={styles.centerBox}>
                        <Text style={styles.errorText}>{error}</Text>
                        <TouchableOpacity style={styles.retryButton} onPress={loadClasses}>
                            <Text style={styles.retryButtonText}>Thử lại</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <FlatList
                        data={visible}
                        keyExtractor={(c, i) => c.id || String(i)}
                        contentContainerStyle={styles.listContent}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                        ListEmptyComponent={
                            <View style={styles.centerBox}>
                                <Ionicons name="school-outline" size={56} color="#ccc" />
                                <Text style={styles.emptyTitle}>Chưa có lớp nào</Text>
                                <Text style={styles.emptyText}>
                                    {query || semester
                                        ? 'Không có lớp khớp với bộ lọc.'
                                        : 'Khi được phân công giảng dạy, lớp sẽ hiện ở đây.'}
                                </Text>
                            </View>
                        }
                        renderItem={({ item }) => (
                            <TouchableOpacity style={styles.card} activeOpacity={0.8} onPress={() => openClass(item)}>
                                <View style={styles.cardTop}>
                                    <Text style={styles.courseName} numberOfLines={2}>
                                        {item.courseName}
                                    </Text>
                                    {item.className ? <Text style={styles.classBadge}>{item.className}</Text> : null}
                                </View>
                                {item.courseCode ? <Text style={styles.courseCode}>{item.courseCode}</Text> : null}

                                <View style={styles.metaRow}>
                                    <View style={styles.meta}>
                                        <Ionicons name="people-outline" size={14} color="#6b7280" />
                                        <Text style={styles.metaText}>{item.studentCount} sinh viên</Text>
                                    </View>
                                    {item.room ? (
                                        <View style={styles.meta}>
                                            <Ionicons name="location-outline" size={14} color="#6b7280" />
                                            <Text style={styles.metaText}>{item.room}</Text>
                                        </View>
                                    ) : null}
                                    {item.periodText ? (
                                        <View style={styles.meta}>
                                            <Ionicons name="time-outline" size={14} color="#6b7280" />
                                            <Text style={styles.metaText}>{item.periodText}</Text>
                                        </View>
                                    ) : null}
                                    {item.semester ? (
                                        <View style={styles.meta}>
                                            <Ionicons name="calendar-outline" size={14} color="#6b7280" />
                                            <Text style={styles.metaText}>{item.semester}</Text>
                                        </View>
                                    ) : null}
                                </View>
                            </TouchableOpacity>
                        )}
                    />
                )}
            </View>
        </SafeAreaView>
    );
}
