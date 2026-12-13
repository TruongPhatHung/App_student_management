// app/admin/lecturer-schedule.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Modal,
    RefreshControl,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../../components/AppHeader';
import { styles } from '../../a_styles/style_lecturer_assign';
import { API_URL } from '../../config/api';
import { confirmAction, notify } from '../../utils/confirm';

interface Lecturer {
    _id: string;
    fullName?: string;
    lecturerId?: string;
    email?: string;
    status?: string;
    degree?: string;
    facultyId?: { _id: string; name?: string } | null;
}

interface Course {
    _id: string;
    courseCode?: string;
    courseName?: string;
    credits?: number;
}

interface Schedule {
    _id: string;
    courseId: Course | null;
    lecturerId?: string | null;
    lecturer?: string;
    room: string;
    specificDate: string;
    startPeriod: number;
    endPeriod: number;
    targetClass: string;
    targetGroup?: string;
    semester: string;
    type: string;
    invigilatorIds?: { _id: string; fullName?: string }[] | string[];
    exam?: {
        format?: string;
        durationMinutes?: number;
        note?: string;
    };
}

const EXAM_FORMAT_LABEL: Record<string, string> = {
    tu_luan: 'Tự luận',
    trac_nghiem: 'Trắc nghiệm',
    van_dap: 'Vấn đáp',
    thuc_hanh: 'Thực hành',
};

const DAY_NAMES = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const parseLocalDate = (s: string) => {
    const p = s.split('-');
    return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2]) : new Date(s);
};

const formatDate = (s: string) => {
    const d = parseLocalDate(s);
    return `${DAY_NAMES[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default function LecturerScheduleAssign() {
    const [tab, setTab] = useState<'assigned' | 'unassigned' | 'exam'>('unassigned');

    const [lecturers, setLecturers] = useState<Lecturer[]>([]);
    const [selectedLecturer, setSelectedLecturer] = useState<Lecturer | null>(null);
    const [lecturerModal, setLecturerModal] = useState(false);
    const [lecturerSearch, setLecturerSearch] = useState('');

    const [schedules, setSchedules] = useState<Schedule[]>([]);
    const [totalPeriods, setTotalPeriods] = useState(0);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Lịch đang chờ chọn giảng viên để gán
    const [assigning, setAssigning] = useState<Schedule | null>(null);

    // Ca thi đang chờ phân công coi thi (nhiều người)
    const [examTarget, setExamTarget] = useState<Schedule | null>(null);
    const [invigilatorModal, setInvigilatorModal] = useState(false);
    const [pickedInvigilators, setPickedInvigilators] = useState<string[]>([]);
    const [savingInvigilators, setSavingInvigilators] = useState(false);

    const authHeaders = async () => {
        const token = await AsyncStorage.getItem('token');
        return {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        };
    };

    // Tải danh sách giảng viên
    const loadLecturers = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/auth/lecturers`, {
                headers: await authHeaders(),
            });
            const data = await res.json();
            if (data.success) {
                // Chỉ hiện giảng viên đang hoạt động
                setLecturers((data.lecturers || []).filter((l: Lecturer) => l.status !== 'inactive'));
            }
        } catch (error) {
            console.error('Load lecturers error:', error);
        }
    }, []);

    // Tải lịch theo tab hiện tại
    const loadSchedules = useCallback(async () => {
        try {
            let url = `${API_URL}/schedules/unassigned`;

            if (tab === 'exam') {
                url = `${API_URL}/schedules/exams/unassigned`;
            } else if (tab === 'assigned') {
                if (!selectedLecturer) {
                    setSchedules([]);
                    setTotalPeriods(0);
                    setLoading(false);
                    setRefreshing(false);
                    return;
                }
                url = `${API_URL}/schedules/by-lecturer/${selectedLecturer._id}`;
            }

            const res = await fetch(url, { headers: await authHeaders() });
            const data = await res.json();

            if (data.success) {
                setSchedules(data.data || []);
                setTotalPeriods(data.totalPeriods || 0);
            } else {
                await notify('Lỗi', data.message || 'Không tải được dữ liệu');
            }
        } catch (error) {
            console.error('Load schedules error:', error);
            await notify('Lỗi', 'Không thể kết nối đến server');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [tab, selectedLecturer]);

    useEffect(() => {
        loadLecturers();
    }, [loadLecturers]);

    useEffect(() => {
        setLoading(true);
        loadSchedules();
    }, [loadSchedules]);

    const onRefresh = () => {
        setRefreshing(true);
        loadSchedules();
    };

    // Gán giảng viên cho một lịch
    const doAssign = async (schedule: Schedule, lecturer: Lecturer | null) => {
        try {
            const res = await fetch(`${API_URL}/schedules/${schedule._id}/assign-lecturer`, {
                method: 'PUT',
                headers: await authHeaders(),
                body: JSON.stringify({ lecturerId: lecturer?._id || null }),
            });

            const data = await res.json();

            if (data.success) {
                await notify('Thành công', data.message);
                loadSchedules();
            } else {
                // Trùng lịch — hiện chi tiết từng xung đột
                let msg = data.message || 'Không thể phân công';
                if (Array.isArray(data.conflicts) && data.conflicts.length > 0) {
                    msg += '\n\nChi tiết:\n- ' + data.conflicts.join('\n- ');
                }
                await notify('Không thể phân công', msg);
            }
        } catch (error) {
            console.error('Assign error:', error);
            await notify('Lỗi', 'Không thể kết nối đến server');
        }
    };

    // Phân công cán bộ coi thi cho một ca thi
    const doAssignInvigilators = async (schedule: Schedule, ids: string[]) => {
        if (savingInvigilators) return;
        setSavingInvigilators(true);
        try {
            const res = await fetch(`${API_URL}/schedules/${schedule._id}/assign-invigilators`, {
                method: 'PUT',
                headers: await authHeaders(),
                body: JSON.stringify({ invigilatorIds: ids }),
            });

            const raw = await res.text();
            let data: any = null;
            try { data = raw ? JSON.parse(raw) : null; } catch { data = null; }

            if (res.ok && data?.success) {
                setInvigilatorModal(false);
                setExamTarget(null);
                await notify('Thành công', data.message);
                loadSchedules();
                return;
            }

            let msg = data?.message
                || (res.status === 401 ? 'Phiên đăng nhập đã hết hạn' : `Máy chủ trả lỗi ${res.status}`);
            if (Array.isArray(data?.conflicts) && data.conflicts.length > 0) {
                msg += '\n\nChi tiết:\n- ' + data.conflicts.join('\n- ');
            }
            await notify('Không thể phân công', msg);
        } catch (error) {
            await notify('Lỗi', 'Không thể kết nối đến server');
        } finally {
            setSavingInvigilators(false);
        }
    };

    const toggleInvigilator = (id: string) => {
        setPickedInvigilators(prev =>
            prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
        );
    };

    const openInvigilatorModal = (schedule: Schedule) => {
        setExamTarget(schedule);
        setPickedInvigilators(
            (schedule.invigilatorIds || []).map((x: any) =>
                typeof x === 'object' ? x._id : String(x)
            )
        );
        setLecturerSearch('');
        setInvigilatorModal(true);
    };

    // Gỡ phân công
    const handleUnassign = async (schedule: Schedule) => {
        const ok = await confirmAction(
            'Gỡ phân công',
            `Gỡ giảng viên khỏi buổi dạy "${schedule.courseId?.courseName}" ngày ${formatDate(schedule.specificDate)}?`,
            'Gỡ'
        );
        if (!ok) return;
        doAssign(schedule, null);
    };

    const filteredLecturers = lecturers.filter(l => {
        if (!lecturerSearch.trim()) return true;
        const kw = lecturerSearch.toLowerCase();
        return (
            l.fullName?.toLowerCase().includes(kw) ||
            l.lecturerId?.toLowerCase().includes(kw) ||
            l.facultyId?.name?.toLowerCase().includes(kw)
        );
    });

    const renderSchedule = ({ item }: { item: Schedule }) => (
        <View style={styles.card}>
            <View style={styles.cardTop}>
                <View style={styles.dateBox}>
                    <Text style={styles.dateBoxDay}>
                        {formatDate(item.specificDate).split(' ')[0]}
                    </Text>
                    <Text style={styles.dateBoxDate}>
                        {formatDate(item.specificDate).split(' ')[1]}
                    </Text>
                </View>

                <View style={styles.cardInfo}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                        <Text style={[styles.courseName, { flex: 1 }]} numberOfLines={2}>
                            {item.courseId?.courseName || 'Môn học'}
                        </Text>
                        {item.type === 'exam' && (
                            <View style={styles.examBadge}>
                                <Text style={styles.examBadgeText}>
                                    {EXAM_FORMAT_LABEL[item.exam?.format || ''] || 'Thi'}
                                </Text>
                            </View>
                        )}
                    </View>
                    <Text style={styles.courseCode}>
                        {item.courseId?.courseCode || ''}
                        {item.courseId?.credits ? ` · ${item.courseId.credits} TC` : ''}
                    </Text>

                    <View style={styles.metaRow}>
                        <Ionicons name="time-outline" size={13} color="#888" />
                        <Text style={styles.metaText}>
                            Tiết {item.startPeriod}-{item.endPeriod}
                        </Text>
                        <Ionicons name="location-outline" size={13} color="#888" />
                        <Text style={styles.metaText}>{item.room}</Text>
                    </View>

                    <View style={styles.metaRow}>
                        <Ionicons name="people-outline" size={13} color="#888" />
                        <Text style={styles.metaText}>
                            {item.targetClass}
                            {item.targetGroup && item.targetGroup !== 'all'
                                ? ` · ${item.targetGroup === 'group1' ? 'Nhóm 1' : 'Nhóm 2'}`
                                : ''}
                        </Text>
                    </View>
                </View>
            </View>

            {item.exam?.durationMinutes ? (
                <View style={styles.metaRow}>
                    <Ionicons name="hourglass-outline" size={13} color="#888" />
                    <Text style={styles.metaText}>{item.exam.durationMinutes} phút</Text>
                </View>
            ) : null}

            {tab === 'exam' ? (
                <TouchableOpacity
                    style={styles.assignButton}
                    onPress={() => openInvigilatorModal(item)}
                >
                    <Ionicons name="people-outline" size={18} color="#fff" />
                    <Text style={styles.assignButtonText}>Phân công coi thi</Text>
                </TouchableOpacity>
            ) : tab === 'unassigned' ? (
                <TouchableOpacity
                    style={styles.assignButton}
                    onPress={() => {
                        setAssigning(item);
                        setLecturerSearch('');
                        setLecturerModal(true);
                    }}
                >
                    <Ionicons name="person-add-outline" size={18} color="#fff" />
                    <Text style={styles.assignButtonText}>Phân công giảng viên</Text>
                </TouchableOpacity>
            ) : (
                <TouchableOpacity
                    style={styles.unassignButton}
                    onPress={() => handleUnassign(item)}
                >
                    <Ionicons name="close-circle-outline" size={18} color="#dc3545" />
                    <Text style={styles.unassignButtonText}>Gỡ phân công</Text>
                </TouchableOpacity>
            )}
        </View>
    );

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader
                title="Phân công giảng dạy"
                backFallback="/admin/dashboard"
                actions={[{ icon: 'refresh-outline', onPress: onRefresh }]}
            />

            <View style={styles.body}>
                {/* Tab chuyển chế độ */}
                <View style={styles.tabBar}>
                    <TouchableOpacity
                        style={[styles.tab, tab === 'unassigned' && styles.tabActive]}
                        onPress={() => setTab('unassigned')}
                    >
                        <Text style={[styles.tabText, tab === 'unassigned' && styles.tabTextActive]}>
                            Chưa phân công
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, tab === 'exam' && styles.tabActive]}
                        onPress={() => setTab('exam')}
                    >
                        <Text style={[styles.tabText, tab === 'exam' && styles.tabTextActive]}>
                            Coi thi
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tab, tab === 'assigned' && styles.tabActive]}
                        onPress={() => setTab('assigned')}
                    >
                        <Text style={[styles.tabText, tab === 'assigned' && styles.tabTextActive]}>
                            Theo GV
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Chọn giảng viên — chỉ hiện ở tab "Theo giảng viên" */}
                {tab === 'assigned' && (
                    <TouchableOpacity
                        style={styles.lecturerPicker}
                        onPress={() => {
                            setAssigning(null);
                            setLecturerSearch('');
                            setLecturerModal(true);
                        }}
                    >
                        <Ionicons name="person-circle-outline" size={22} color="#6C63FF" />
                        <View style={{ flex: 1, marginLeft: 8 }}>
                            <Text style={styles.pickerLabel}>
                                {selectedLecturer ? selectedLecturer.fullName : 'Chọn giảng viên'}
                            </Text>
                            {selectedLecturer && (
                                <Text style={styles.pickerSub}>
                                    {selectedLecturer.lecturerId} · {schedules.length} buổi · {totalPeriods} tiết
                                </Text>
                            )}
                        </View>
                        <Ionicons name="chevron-down" size={20} color="#888" />
                    </TouchableOpacity>
                )}

                {tab === 'unassigned' && !loading && (
                    <Text style={styles.countText}>
                        {schedules.length} buổi dạy chưa có giảng viên
                    </Text>
                )}

                {tab === 'exam' && !loading && (
                    <Text style={styles.countText}>
                        {schedules.length} ca thi chưa có cán bộ coi thi
                    </Text>
                )}

                {/* Danh sách */}
                {loading ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#6C63FF" />
                    </View>
                ) : (
                    <FlatList
                        data={schedules}
                        keyExtractor={(item) => item._id}
                        renderItem={renderSchedule}
                        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                        }
                        ListEmptyComponent={
                            <View style={styles.centerBox}>
                                <Ionicons
                                    name={tab === 'assigned' ? 'calendar-outline' : 'checkmark-done-circle-outline'}
                                    size={56}
                                    color="#ccc"
                                />
                                <Text style={styles.emptyText}>
                                    {tab === 'unassigned'
                                        ? 'Tất cả lịch đã được phân công'
                                        : tab === 'exam'
                                            ? 'Tất cả ca thi đã có cán bộ coi thi'
                                            : selectedLecturer
                                                ? 'Giảng viên chưa có lịch dạy'
                                                : 'Chọn giảng viên để xem lịch'}
                                </Text>
                            </View>
                        }
                    />
                )}
            </View>

            {/* Modal chọn giảng viên */}
            <Modal
                visible={lecturerModal}
                transparent
                animationType="slide"
                onRequestClose={() => setLecturerModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHandle} />

                        <Text style={styles.modalTitle}>
                            {assigning ? 'Chọn giảng viên phụ trách' : 'Xem lịch của giảng viên'}
                        </Text>

                        {assigning && (
                            <Text style={styles.modalSubtitle} numberOfLines={2}>
                                {assigning.courseId?.courseName} · {formatDate(assigning.specificDate)} · Tiết {assigning.startPeriod}-{assigning.endPeriod}
                            </Text>
                        )}

                        <View style={styles.searchBox}>
                            <Ionicons name="search-outline" size={18} color="#888" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Tìm theo tên, mã GV, khoa..."
                                value={lecturerSearch}
                                onChangeText={setLecturerSearch}
                                placeholderTextColor="#999"
                                autoCapitalize="none"
                            />
                        </View>

                        <FlatList
                            data={filteredLecturers}
                            keyExtractor={(item) => item._id}
                            style={{ maxHeight: 340 }}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={styles.lecturerRow}
                                    onPress={async () => {
                                        setLecturerModal(false);
                                        if (assigning) {
                                            await doAssign(assigning, item);
                                            setAssigning(null);
                                        } else {
                                            setSelectedLecturer(item);
                                        }
                                    }}
                                >
                                    <View style={styles.lecturerAvatar}>
                                        <Text style={styles.lecturerAvatarText}>
                                            {(item.fullName || '?').charAt(0).toUpperCase()}
                                        </Text>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.lecturerName} numberOfLines={1}>
                                            {item.degree ? `${item.degree}. ` : ''}{item.fullName}
                                        </Text>
                                        <Text style={styles.lecturerMeta} numberOfLines={1}>
                                            {item.lecturerId}
                                            {item.facultyId?.name ? ` · ${item.facultyId.name}` : ''}
                                        </Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={18} color="#ccc" />
                                </TouchableOpacity>
                            )}
                            ListEmptyComponent={
                                <Text style={styles.modalEmpty}>
                                    Không tìm thấy giảng viên đang hoạt động
                                </Text>
                            }
                        />

                        <TouchableOpacity
                            style={styles.closeButton}
                            onPress={() => {
                                setLecturerModal(false);
                                setAssigning(null);
                            }}
                        >
                            <Text style={styles.closeButtonText}>Đóng</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
            {/* Modal chọn nhiều cán bộ coi thi */}
            <Modal
                visible={invigilatorModal}
                transparent
                animationType="slide"
                onRequestClose={() => setInvigilatorModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalSheet}>
                        <View style={styles.modalHandle} />

                        <Text style={styles.modalTitle}>
                            Chọn cán bộ coi thi ({pickedInvigilators.length})
                        </Text>

                        {examTarget && (
                            <Text style={styles.modalSubtitle} numberOfLines={2}>
                                {examTarget.courseId?.courseName} · Lớp {examTarget.targetClass} · {formatDate(examTarget.specificDate)} · Tiết {examTarget.startPeriod}-{examTarget.endPeriod} · Phòng {examTarget.room}
                            </Text>
                        )}

                        <View style={styles.searchBox}>
                            <Ionicons name="search-outline" size={18} color="#888" />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Tìm theo tên, mã GV, khoa..."
                                value={lecturerSearch}
                                onChangeText={setLecturerSearch}
                                placeholderTextColor="#999"
                                autoCapitalize="none"
                            />
                        </View>

                        <FlatList
                            data={filteredLecturers}
                            keyExtractor={(item) => item._id}
                            style={{ maxHeight: 320 }}
                            renderItem={({ item }) => {
                                const picked = pickedInvigilators.includes(item._id);
                                return (
                                    <TouchableOpacity
                                        style={styles.lecturerRow}
                                        onPress={() => toggleInvigilator(item._id)}
                                    >
                                        <View style={[styles.checkbox, picked && styles.checkboxChecked]}>
                                            {picked && <Ionicons name="checkmark" size={14} color="#fff" />}
                                        </View>
                                        <View style={{ flex: 1, marginLeft: 12 }}>
                                            <Text style={styles.lecturerName} numberOfLines={1}>
                                                {item.degree ? `${item.degree}. ` : ''}{item.fullName}
                                            </Text>
                                            <Text style={styles.lecturerMeta} numberOfLines={1}>
                                                {item.lecturerId}
                                                {item.facultyId?.name ? ` · ${item.facultyId.name}` : ''}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                );
                            }}
                            ListEmptyComponent={
                                <Text style={styles.modalEmpty}>
                                    Không tìm thấy giảng viên đang hoạt động
                                </Text>
                            }
                        />

                        <TouchableOpacity
                            style={[
                                styles.confirmButton,
                                (pickedInvigilators.length === 0 || savingInvigilators) && styles.confirmButtonDisabled,
                            ]}
                            disabled={pickedInvigilators.length === 0 || savingInvigilators}
                            onPress={() => examTarget && doAssignInvigilators(examTarget, pickedInvigilators)}
                        >
                            {savingInvigilators ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={styles.confirmButtonText}>
                                    Lưu phân công ({pickedInvigilators.length})
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.closeButton}
                            onPress={() => {
                                setInvigilatorModal(false);
                                setExamTarget(null);
                            }}
                        >
                            <Text style={styles.closeButtonText}>Hủy</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}