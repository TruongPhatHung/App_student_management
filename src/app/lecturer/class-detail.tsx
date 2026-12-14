// app/lecturer/class-detail.tsx
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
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

interface StudentItem {
    id: string;
    name: string;
    code: string;
    className: string;
}

/** Chuẩn hóa 1 sinh viên — đọc nhiều tên trường để không vỡ khi backend đặt tên khác */
const normalizeStudent = (s: any, index: number): StudentItem => ({
    id: String(s._id ?? s.id ?? index),
    name: s.fullName ?? s.name ?? s.userId?.fullName ?? s.user?.fullName ?? 'Sinh viên',
    code: s.studentCode ?? s.studentId ?? s.code ?? s.userId?.studentId ?? '',
    className: s.class ?? s.className ?? '',
});

const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default function ClassDetail() {
    const { token } = useAuth();
    const params = useLocalSearchParams();

    const id = str(params.id);
    const courseName = str(params.courseName) || 'Chi tiết lớp';
    const courseCode = str(params.courseCode);
    const credits = str(params.credits);
    const className = str(params.className);
    const semester = str(params.semester);
    const room = str(params.room);
    const periodText = str(params.periodText);

    const [students, setStudents] = useState<StudentItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [query, setQuery] = useState('');

    const loadStudents = useCallback(async () => {
        if (!token || !id) return;
        try {
            setError(null);
            const res = await fetch(`${API_URL}/lecturer/classes/${id}/students`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });
            const data = await res.json();
            console.log('👥 Sinh viên của lớp:', data);

            if (Array.isArray(data) || data.success !== false) {
                const list = Array.isArray(data) ? data : data.data?.students ?? data.data ?? data.students ?? [];
                setStudents(list.map(normalizeStudent));
            } else {
                setError(data.message || 'Không tải được danh sách sinh viên');
            }
        } catch (e) {
            console.error('❌ Error fetching students:', e);
            setError('Không thể kết nối đến server');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token, id]);

    useEffect(() => {
        loadStudents();
    }, [loadStudents]);

    const onRefresh = () => {
        setRefreshing(true);
        loadStudents();
    };

    const visible = useMemo(() => {
        const kw = query.trim().toLowerCase();
        const sorted = [...students].sort((a, b) => a.code.localeCompare(b.code));
        if (!kw) return sorted;
        return sorted.filter((s) => s.name.toLowerCase().includes(kw) || s.code.toLowerCase().includes(kw));
    }, [students, query]);

    const InfoRow = ({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) =>
        text ? (
            <View style={styles.infoRow}>
                <Ionicons name={icon} size={16} color="#6b7280" />
                <Text style={styles.infoRowText}>{text}</Text>
            </View>
        ) : null;

    const header = (
        <View>
            <View style={styles.infoCard}>
                <Text style={styles.infoTitle}>{courseName}</Text>
                <Text style={styles.infoSub}>
                    {[courseCode, credits ? `${credits} tín chỉ` : ''].filter(Boolean).join(' · ')}
                </Text>
                <View style={styles.infoDivider} />
                <InfoRow icon="people-outline" text={className ? `Lớp ${className}` : ''} />
                <InfoRow icon="calendar-outline" text={semester} />
                <InfoRow icon="location-outline" text={room ? `Phòng ${room}` : ''} />
                <InfoRow icon="time-outline" text={periodText} />
            </View>

            <Text style={styles.sectionTitle}>Sinh viên ({students.length})</Text>
            <View style={[styles.searchBox, { marginHorizontal: 0, marginTop: 0, marginBottom: 12 }]}>
                <Ionicons name="search" size={18} color="#6b7280" />
                <TextInput
                    style={styles.searchInput}
                    placeholder="Tìm theo tên hoặc MSSV"
                    value={query}
                    onChangeText={setQuery}
                />
            </View>
        </View>
    );

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <View style={styles.container}>
                <AppHeader
                    title={className || 'Chi tiết lớp'}
                    subtitle={courseName}
                    backFallback="/lecturer/lecturer-class"
                    actions={[{ icon: 'refresh-outline', onPress: onRefresh }]}
                />

                {loading ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : error ? (
                    <View style={styles.centerBox}>
                        <Text style={styles.errorText}>{error}</Text>
                        <TouchableOpacity style={styles.retryButton} onPress={loadStudents}>
                            <Text style={styles.retryButtonText}>Thử lại</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <FlatList
                        data={visible}
                        keyExtractor={(s) => s.id}
                        contentContainerStyle={[styles.listContent, { paddingTop: 16 }]}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                        ListHeaderComponent={header}
                        ListEmptyComponent={
                            <Text style={styles.emptyText}>
                                {query ? 'Không có sinh viên khớp với từ khóa.' : 'Lớp chưa có sinh viên.'}
                            </Text>
                        }
                        renderItem={({ item }) => (
                            <View style={styles.studentCard}>
                                <View style={styles.avatar}>
                                    <Text style={styles.avatarText}>
                                        {item.name.trim().split(' ').pop()?.[0]?.toUpperCase() ?? '?'}
                                    </Text>
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.studentName}>{item.name}</Text>
                                    <Text style={styles.studentSub}>
                                        {[item.code, item.className].filter(Boolean).join(' · ')}
                                    </Text>
                                </View>
                            </View>
                        )}
                    />
                )}
            </View>
        </SafeAreaView>
    );
}