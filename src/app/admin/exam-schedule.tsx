// app/admin/exam-schedule.tsx
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    currentSemester,
    mergeSemesters,
} from '../../constants/semesters';
import {
    ActivityIndicator,
    FlatList,
    Modal,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../../components/AppHeader';
import {
    MAX_PERIOD,
    PERIODS,
    formatPeriodRange,
    getPeriod,
    sessionOfRange,
} from '../../constants/periods';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_exam_schedule';

// ===================== Kiểu dữ liệu =====================

interface Course {
    _id: string;
    courseCode: string;
    courseName: string;
    credits?: number;
}

interface Lecturer {
    _id: string;
    fullName: string;
    lecturerId?: string;
    status?: string;
    degree?: string;
    facultyId?: { name?: string };
}

interface ExamSchedule {
    _id: string;
    courseId: Course | string;
    room: string;
    targetClass: string;
    specificDate: string;
    startPeriod: number;
    endPeriod: number;
    semester: string;
    invigilatorIds?: Lecturer[] | string[];
    exam?: {
        format?: string;
        durationMinutes?: number;
        note?: string;
    };
}

interface FormState {
    courseId: string;
    room: string;
    targetClass: string;
    specificDate: string;      // YYYY-MM-DD
    startPeriod: number;
    endPeriod: number;
    semester: string;
    examFormat: string;
    examDuration: string;
    note: string;
    invigilatorIds: string[];
}

const EXAM_FORMATS: { label: string; value: string }[] = [
    { label: 'Tự luận', value: 'Tự luận' },
    { label: 'Trắc nghiệm', value: 'Trắc nghiệm' },
    { label: 'Vấn đáp', value: 'Vấn đáp' },
    { label: 'Thực hành', value: 'Thực hành' },
];

const FORMAT_LABEL: Record<string, string> = EXAM_FORMATS.reduce(
    (acc, f) => ({ ...acc, [f.value]: f.label }),
    {}
);

const todayString = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
    ).padStart(2, '0')}`;
};

const parseLocalDate = (s: string): Date => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
};

const formatDateVN = (s: string): string => {
    if (!s) return '';
    const [y, m, d] = s.split('-');
    return `${d}/${m}/${y}`;
};

const DAY_NAMES = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

/** Đọc response một lần, parse an toàn kể cả khi server trả HTML lỗi */
async function requestJSON(url: string, options: RequestInit = {}) {
    const res = await fetch(url, options);
    const raw = await res.text();
    let body: any = null;
    try {
        body = raw ? JSON.parse(raw) : null;
    } catch {
        body = null;
    }
    if (!res.ok) {
        const msg =
            body?.message ||
            (res.status === 401
                ? 'Phiên đăng nhập đã hết hạn'
                : `Máy chủ trả lỗi ${res.status}`);
        const err: any = new Error(msg);
        err.status = res.status;
        err.conflicts = body?.conflicts;
        throw err;
    }
    return body;
}

const initialForm: FormState = {
    courseId: '',
    room: '',
    targetClass: '',
    specificDate: todayString(),
    startPeriod: 1,
    endPeriod: 3,
    semester: currentSemester(),
    examFormat: 'tu_luan',
    examDuration: '90',
    note: '',
    invigilatorIds: [],
};

// ===================== Màn hình =====================

export default function ExamScheduleScreen() {
    const { token } = useAuth();

    const [exams, setExams] = useState<ExamSchedule[]>([]);
    const [allSemesters, setAllSemesters] = useState<string[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [lecturers, setLecturers] = useState<Lecturer[]>([]);
    const [classes, setClasses] = useState<string[]>([]);

    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const [modalVisible, setModalVisible] = useState(false);
    const [invigilatorModal, setInvigilatorModal] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [form, setForm] = useState<FormState>(initialForm);

    const [filterSemester, setFilterSemester] = useState(currentSemester());
    const [filterClass, setFilterClass] = useState('');

    const authHeaders = useMemo(
        () => ({
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        }),
        [token]
    );

    const updateForm = <K extends keyof FormState>(key: K, val: FormState[K]) =>
        setForm((prev) => ({ ...prev, [key]: val }));

    // ---------- Tải dữ liệu ----------

    const loadAll = useCallback(async () => {
        if (!token) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setLoadError('');

        const results = await Promise.allSettled([
            requestJSON(`${API_URL}/schedules`, { headers: authHeaders }),
            requestJSON(`${API_URL}/courses`, { headers: authHeaders }),
            requestJSON(`${API_URL}/auth/lecturers`, { headers: authHeaders }),
        ]);

        const failed: string[] = [];

        if (results[0].status === 'fulfilled') {
            const all: ExamSchedule[] = results[0].value?.data || [];
            // Chỉ giữ lịch thi
            const onlyExams = all.filter((s: any) => s.type === 'exam');
            setExams(onlyExams);
            setAllSemesters(mergeSemesters(all.map((s: any) => s.semester)));
            const classSet = Array.from(
                new Set(all.map((s: any) => s.targetClass).filter(Boolean))
            ).sort();
            setClasses(classSet as string[]);
        } else {
            failed.push('lịch thi');
        }

        if (results[1].status === 'fulfilled') {
            setCourses(results[1].value?.data || []);
        } else {
            failed.push('môn học');
        }

        if (results[2].status === 'fulfilled') {
            const list: Lecturer[] = results[2].value?.lecturers || [];
            setLecturers(list.filter((l) => l.status !== 'inactive'));
        } else {
            failed.push('giảng viên');
        }

        if (failed.length) {
            setLoadError(`Không tải được: ${failed.join(', ')}. Kéo xuống để thử lại.`);
        }
        setLoading(false);
    }, [token, authHeaders]);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    // ---------- Lọc ----------

    const visibleExams = useMemo(() => {
        return exams
            .filter((e) => (filterSemester ? e.semester === filterSemester : true))
            .filter((e) => (filterClass ? e.targetClass === filterClass : true))
            .sort((a, b) => {
                const d = a.specificDate.localeCompare(b.specificDate);
                return d !== 0 ? d : a.startPeriod - b.startPeriod;
            });
    }, [exams, filterSemester, filterClass]);

    // ---------- Form ----------

    const openCreate = () => {
        setEditingId(null);
        setForm({ ...initialForm, semester: filterSemester, targetClass: filterClass });
        setModalVisible(true);
    };

    const openEdit = (e: ExamSchedule) => {
        setEditingId(e._id);
        setForm({
            courseId: typeof e.courseId === 'object' ? e.courseId._id : String(e.courseId),
            room: e.room || '',
            targetClass: e.targetClass || '',
            specificDate: (e.specificDate || '').substring(0, 10),
            startPeriod: e.startPeriod || 1,
            endPeriod: e.endPeriod || e.startPeriod || 1,
            semester: e.semester || currentSemester(),
            examFormat: e.exam?.format || 'tu_luan',
            examDuration: String(e.exam?.durationMinutes || 90),
            note: e.exam?.note || '',
            invigilatorIds: (e.invigilatorIds || []).map((x: any) =>
                typeof x === 'object' ? x._id : String(x)
            ),
        });
        setModalVisible(true);
    };

    const handleStartPeriodChange = (v: number) => {
        setForm((prev) => ({
            ...prev,
            startPeriod: v,
            endPeriod: prev.endPeriod < v ? v : prev.endPeriod,
        }));
    };

    const handleSubmit = async () => {
        if (submitting) return;

        if (!form.courseId) return notify('Thiếu thông tin', 'Vui lòng chọn môn thi');
        if (!form.targetClass.trim()) return notify('Thiếu thông tin', 'Vui lòng nhập lớp thi');
        if (!form.room.trim()) return notify('Thiếu thông tin', 'Vui lòng nhập phòng thi');
        if (!form.specificDate) return notify('Thiếu thông tin', 'Vui lòng chọn ngày thi');

        if (form.endPeriod < form.startPeriod) {
            return notify('Khoảng tiết sai', 'Tiết kết thúc phải sau tiết bắt đầu');
        }

        const dur = Number(form.examDuration);
        if (!Number.isInteger(dur) || dur < 15 || dur > 300) {
            return notify('Thời lượng không hợp lệ', 'Thời lượng thi phải từ 15 đến 300 phút');
        }

        if (form.invigilatorIds.length === 0) {
            return notify('Thiếu cán bộ coi thi', 'Mỗi ca thi phải có ít nhất 1 người gác');
        }

        const startInfo = getPeriod(form.startPeriod);
        const endInfo = getPeriod(form.endPeriod);

        const payload = {
            courseId: form.courseId,
            room: form.room.trim(),
            targetClass: form.targetClass.trim(),
            specificDate: form.specificDate,
            startPeriod: form.startPeriod,
            endPeriod: form.endPeriod,
            startTime: startInfo?.start || '07:00',
            endTime: endInfo?.end || '11:25',
            session: sessionOfRange(form.startPeriod, form.endPeriod) || 'morning',
            semester: form.semester,
            type: 'exam',
            targetGroup: 'all',
            lecturerId: null,
            invigilatorIds: form.invigilatorIds,
            exam: {
                format: form.examFormat,
                durationMinutes: dur,
                note: form.note.trim(),
            },
        };

        setSubmitting(true);
        try {
            const url = editingId
                ? `${API_URL}/schedules/${editingId}`
                : `${API_URL}/schedules`;

            await requestJSON(url, {
                method: editingId ? 'PUT' : 'POST',
                headers: authHeaders,
                body: JSON.stringify(payload),
            });

            setModalVisible(false);
            await loadAll();
            await notify(
                'Thành công',
                editingId ? 'Đã cập nhật ca thi' : 'Đã tạo ca thi mới'
            );
        } catch (err: any) {
            const detail = Array.isArray(err.conflicts) ? `\n\n${err.conflicts.join('\n')}` : '';
            await notify('Không lưu được', `${err.message}${detail}`);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (e: ExamSchedule) => {
        const courseName =
            typeof e.courseId === 'object' ? e.courseId.courseName : 'ca thi này';

        const ok = await confirmAction(
            'Xóa ca thi',
            `Xóa ca thi ${courseName} của lớp ${e.targetClass} ngày ${formatDateVN(
                e.specificDate
            )}?`,
            'Xóa',
            'Hủy'
        );
        if (!ok) return;

        try {
            await requestJSON(`${API_URL}/schedules/${e._id}`, {
                method: 'DELETE',
                headers: authHeaders,
            });
            await loadAll();
        } catch (err: any) {
            await notify('Không xóa được', err.message);
        }
    };

    const toggleInvigilator = (id: string) => {
        setForm((prev) => ({
            ...prev,
            invigilatorIds: prev.invigilatorIds.includes(id)
                ? prev.invigilatorIds.filter((x) => x !== id)
                : [...prev.invigilatorIds, id],
        }));
    };

    // ---------- Render ----------

    const invigilatorNames = (ids: string[]) =>
        lecturers
            .filter((l) => ids.includes(l._id))
            .map((l) => l.fullName)
            .join(', ');

    const renderExam = ({ item }: { item: ExamSchedule }) => {
        const course = typeof item.courseId === 'object' ? item.courseId : null;
        const names = (item.invigilatorIds || [])
            .map((x: any) => (typeof x === 'object' ? x.fullName : null))
            .filter(Boolean) as string[];
        const day = DAY_NAMES[parseLocalDate(item.specificDate).getDay()];

        return (
            <View style={styles.card}>
                <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.cardTitle} numberOfLines={2}>
                            {course?.courseName || 'Môn học đã bị xóa'}
                        </Text>
                        {course?.courseCode ? (
                            <Text style={styles.cardSubtitle}>{course.courseCode}</Text>
                        ) : null}
                    </View>
                    <View style={styles.examBadge}>
                        <Text style={styles.examBadgeText}>
                            {FORMAT_LABEL[item.exam?.format || ''] || 'Thi'}
                        </Text>
                    </View>
                </View>

                <View style={styles.infoRow}>
                    <Ionicons name="calendar-outline" size={15} color="#8a94a6" />
                    <Text style={styles.infoText}>
                        {day}, {formatDateVN(item.specificDate)}
                    </Text>
                </View>

                <View style={styles.infoRow}>
                    <Ionicons name="time-outline" size={15} color="#8a94a6" />
                    <Text style={styles.infoText}>
                        {formatPeriodRange(item.startPeriod, item.endPeriod)}
                        {item.exam?.durationMinutes
                            ? ` · ${item.exam.durationMinutes} phút`
                            : ''}
                    </Text>
                </View>

                <View style={styles.infoRow}>
                    <Ionicons name="business-outline" size={15} color="#8a94a6" />
                    <Text style={styles.infoText}>
                        Phòng {item.room} · Lớp {item.targetClass}
                    </Text>
                </View>

                <View style={styles.infoRow}>
                    <Ionicons name="people-outline" size={15} color="#8a94a6" />
                    <Text
                        style={[
                            styles.infoText,
                            names.length === 0 && styles.infoTextWarning,
                        ]}
                    >
                        {names.length ? names.join(', ') : 'Chưa phân công coi thi'}
                    </Text>
                </View>

                {item.exam?.note ? (
                    <Text style={styles.noteText}>Ghi chú: {item.exam.note}</Text>
                ) : null}

                <View style={styles.cardActions}>
                    <TouchableOpacity style={styles.actionBtn} onPress={() => openEdit(item)}>
                        <Ionicons name="create-outline" size={18} color="#1890ff" />
                        <Text style={styles.actionBtnText}>Sửa</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.actionBtn}
                        onPress={() => handleDelete(item)}
                    >
                        <Ionicons name="trash-outline" size={18} color="#ff4d4f" />
                        <Text style={[styles.actionBtnText, { color: '#ff4d4f' }]}>Xóa</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    return (
          <SafeAreaView style={styles.safeContainer} edges={['top', 'right']}> 
        <View style={styles.container}>
            <AppHeader
                title="Lịch thi cuối kỳ"
                subtitle={`${visibleExams.length} ca thi`}
                backFallback="/admin/dashboard"
                actions={[
                    { icon: 'refresh-outline', onPress: loadAll },
                    { icon: 'add', onPress: openCreate },
                ]}
            />

            {/* Bộ lọc */}
            <View style={styles.filterBar}>
                <View style={styles.filterItem}>
                    <Text style={styles.filterLabel}>Học kỳ</Text>
                    <View style={styles.pickerContainer}>
                        <Picker
                            selectedValue={filterSemester}
                            onValueChange={(v) => setFilterSemester(String(v))}
                            style={styles.picker}
                        >
                           {allSemesters.map(s => <Picker.Item key={s} label={s} value={s} />)}
                        </Picker>
                    </View>
                </View>

                <View style={styles.filterItem}>
                    <Text style={styles.filterLabel}>Lớp</Text>
                    <View style={styles.pickerContainer}>
                        <Picker
                            selectedValue={filterClass}
                            onValueChange={(v) => setFilterClass(String(v))}
                            style={styles.picker}
                        >
                            <Picker.Item label="Tất cả" value="" />
                            {classes.map((c) => (
                                <Picker.Item key={c} label={c} value={c} />
                            ))}
                        </Picker>
                    </View>
                </View>
            </View>

            {loadError ? (
                <TouchableOpacity style={styles.errorBanner} onPress={loadAll}>
                    <Ionicons name="warning-outline" size={16} color="#ad6800" />
                    <Text style={styles.errorBannerText}>{loadError}</Text>
                </TouchableOpacity>
            ) : null}

            {loading ? (
                <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color="#214D8A" />
                </View>
            ) : (
                <FlatList
                    data={visibleExams}
                    keyExtractor={(item) => item._id}
                    renderItem={renderExam}
                    contentContainerStyle={styles.listContent}
                    ListEmptyComponent={
                        <View style={styles.centerBox}>
                            <Ionicons name="document-text-outline" size={48} color="#ccc" />
                            <Text style={styles.emptyText}>Chưa có ca thi nào</Text>
                            <Text style={styles.emptySubText}>
                                Bấm dấu + ở góc trên để tạo ca thi đầu tiên
                            </Text>
                        </View>
                    }
                />
            )}

            {/* ===== Modal tạo / sửa ca thi ===== */}
            <Modal
                visible={modalVisible}
                animationType="slide"
                transparent
                onRequestClose={() => setModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>
                                {editingId ? 'Sửa ca thi' : 'Tạo ca thi mới'}
                            </Text>
                            <TouchableOpacity onPress={() => setModalVisible(false)}>
                                <Ionicons name="close" size={24} color="#333" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            {/* Môn thi */}
                            <View style={styles.formGroup}>
                                <Text style={styles.label}>Môn thi *</Text>
                                <View style={styles.pickerContainer}>
                                    <Picker
                                        selectedValue={form.courseId}
                                        onValueChange={(v) => updateForm('courseId', String(v))}
                                        style={styles.picker}
                                    >
                                        <Picker.Item label="-- Chọn môn --" value="" />
                                        {courses.map((c) => (
                                            <Picker.Item
                                                key={c._id}
                                                label={`${c.courseCode} — ${c.courseName}`}
                                                value={c._id}
                                            />
                                        ))}
                                    </Picker>
                                </View>
                            </View>

                            {/* Lớp + Phòng */}
                            <View style={styles.row}>
                                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                                    <Text style={styles.label}>Lớp thi *</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={form.targetClass}
                                        onChangeText={(v) => updateForm('targetClass', v)}
                                        placeholder="VD: DH22TIN01"
                                        autoCapitalize="characters"
                                    />
                                </View>
                                <View style={[styles.formGroup, { flex: 1 }]}>
                                    <Text style={styles.label}>Phòng thi *</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={form.room}
                                        onChangeText={(v) => updateForm('room', v)}
                                        placeholder="VD: B201"
                                        autoCapitalize="characters"
                                    />
                                </View>
                            </View>

                            {/* Ngày thi */}
                            <View style={styles.formGroup}>
                                <Text style={styles.label}>Ngày thi *</Text>
                                {Platform.OS === 'web' ? (
                                    // DateTimePicker không hỗ trợ web — dùng input gốc
                                    <input
                                        type="date"
                                        value={form.specificDate}
                                        onChange={(e: any) =>
                                            updateForm('specificDate', e.target.value)
                                        }
                                        style={{
                                            height: 44,
                                            borderWidth: 1,
                                            borderColor: '#ddd',
                                            borderRadius: 8,
                                            paddingLeft: 12,
                                            paddingRight: 12,
                                            fontSize: 15,
                                            backgroundColor: '#fff',
                                            width: '100%',
                                            boxSizing: 'border-box',
                                        }}
                                    />
                                ) : (
                                    <>
                                        <TouchableOpacity
                                            style={[styles.input, styles.inputTouchable]}
                                            onPress={() => setShowDatePicker(true)}
                                        >
                                            <Text style={{ fontSize: 15, color: '#333' }}>
                                                {formatDateVN(form.specificDate)}
                                            </Text>
                                        </TouchableOpacity>

                                        {showDatePicker && (
                                            <DateTimePicker
                                                value={parseLocalDate(form.specificDate)}
                                                mode="date"
                                                display={
                                                    Platform.OS === 'ios' ? 'spinner' : 'default'
                                                }
                                                onChange={(event: any, picked?: Date) => {
                                                    if (Platform.OS === 'android') {
                                                        setShowDatePicker(false);
                                                        if (event?.type === 'dismissed') return;
                                                    }
                                                    if (picked) {
                                                        const y = picked.getFullYear();
                                                        const m = String(
                                                            picked.getMonth() + 1
                                                        ).padStart(2, '0');
                                                        const d = String(
                                                            picked.getDate()
                                                        ).padStart(2, '0');
                                                        updateForm('specificDate', `${y}-${m}-${d}`);
                                                    }
                                                }}
                                            />
                                        )}

                                        {Platform.OS === 'ios' && showDatePicker && (
                                            <TouchableOpacity
                                                style={styles.pickerDoneButton}
                                                onPress={() => setShowDatePicker(false)}
                                            >
                                                <Text style={styles.pickerDoneText}>Xong</Text>
                                            </TouchableOpacity>
                                        )}
                                    </>
                                )}
                            </View>

                            {/* Khoảng tiết */}
                            <View style={styles.row}>
                                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                                    <Text style={styles.label}>Từ tiết *</Text>
                                    <View style={styles.pickerContainer}>
                                        <Picker
                                            selectedValue={form.startPeriod}
                                            onValueChange={(v) => handleStartPeriodChange(Number(v))}
                                            style={styles.picker}
                                        >
                                            {PERIODS.map((p) => (
                                                <Picker.Item
                                                    key={p.period}
                                                    label={`Tiết ${p.period} (${p.start})`}
                                                    value={p.period}
                                                />
                                            ))}
                                        </Picker>
                                    </View>
                                </View>

                                <View style={[styles.formGroup, { flex: 1 }]}>
                                    <Text style={styles.label}>Đến tiết *</Text>
                                    <View style={styles.pickerContainer}>
                                        <Picker
                                            selectedValue={form.endPeriod}
                                            onValueChange={(v) => updateForm('endPeriod', Number(v))}
                                            style={styles.picker}
                                        >
                                            {PERIODS.filter(
                                                (p) => p.period >= form.startPeriod
                                            ).map((p) => (
                                                <Picker.Item
                                                    key={p.period}
                                                    label={`Tiết ${p.period} (${p.end})`}
                                                    value={p.period}
                                                />
                                            ))}
                                        </Picker>
                                    </View>
                                </View>
                            </View>

                            <Text style={styles.periodSummary}>
                                {formatPeriodRange(form.startPeriod, form.endPeriod)}
                            </Text>
                            {sessionOfRange(form.startPeriod, form.endPeriod) === null && (
                                <Text style={styles.periodWarning}>
                                    Khoảng tiết này vắt qua giờ nghỉ giữa buổi
                                </Text>
                            )}

                            {/* Hình thức + thời lượng */}
                            <View style={styles.row}>
                                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                                    <Text style={styles.label}>Hình thức thi *</Text>
                                    <View style={styles.pickerContainer}>
                                        <Picker
                                            selectedValue={form.examFormat}
                                            onValueChange={(v) => updateForm('examFormat', String(v))}
                                            style={styles.picker}
                                        >
                                            {EXAM_FORMATS.map((f) => (
                                                <Picker.Item
                                                    key={f.value}
                                                    label={f.label}
                                                    value={f.value}
                                                />
                                            ))}
                                        </Picker>
                                    </View>
                                </View>

                                <View style={[styles.formGroup, { flex: 1 }]}>
                                    <Text style={styles.label}>Thời lượng (phút) *</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={form.examDuration}
                                        onChangeText={(v) =>
                                            updateForm('examDuration', v.replace(/[^0-9]/g, ''))
                                        }
                                        keyboardType="number-pad"
                                        placeholder="90"
                                        maxLength={3}
                                    />
                                </View>
                            </View>

                            {/* Học kỳ */}
                            <View style={styles.formGroup}>
                                <Text style={styles.label}>Học kỳ *</Text>
                                <View style={styles.pickerContainer}>
                                    <Picker
                                        selectedValue={form.semester}
                                        onValueChange={(v) => updateForm('semester', String(v))}
                                        style={styles.picker}
                                    >
                                        {allSemesters.map((s) => (
                                            <Picker.Item key={s} label={s} value={s} />
                                        ))}
                                    </Picker>
                                </View>
                            </View>

                            {/* Cán bộ coi thi */}
                            <View style={styles.formGroup}>
                                <Text style={styles.label}>
                                    Cán bộ coi thi * ({form.invigilatorIds.length})
                                </Text>
                                <TouchableOpacity
                                    style={[styles.input, styles.inputTouchable]}
                                    onPress={() => setInvigilatorModal(true)}
                                >
                                    <Text
                                        style={{
                                            fontSize: 15,
                                            color: form.invigilatorIds.length ? '#333' : '#999',
                                        }}
                                        numberOfLines={2}
                                    >
                                        {form.invigilatorIds.length
                                            ? invigilatorNames(form.invigilatorIds)
                                            : 'Chọn cán bộ coi thi'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            {/* Ghi chú */}
                            <View style={styles.formGroup}>
                                <Text style={styles.label}>Ghi chú</Text>
                                <TextInput
                                    style={[styles.input, styles.textArea]}
                                    value={form.note}
                                    onChangeText={(v) => updateForm('note', v)}
                                    placeholder="VD: Được mang tài liệu giấy"
                                    multiline
                                />
                            </View>

                            <TouchableOpacity
                                style={[
                                    styles.submitButton,
                                    submitting && styles.submitButtonDisabled,
                                ]}
                                onPress={handleSubmit}
                                disabled={submitting}
                            >
                                {submitting ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.submitButtonText}>
                                        {editingId ? 'Cập nhật ca thi' : 'Tạo ca thi'}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* ===== Modal chọn cán bộ coi thi (đặt SAU modal form) ===== */}
            <Modal
                visible={invigilatorModal}
                animationType="slide"
                transparent
                onRequestClose={() => setInvigilatorModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { height: '70%' }]}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>
                                Chọn cán bộ coi thi ({form.invigilatorIds.length})
                            </Text>
                            <TouchableOpacity onPress={() => setInvigilatorModal(false)}>
                                <Ionicons name="close" size={24} color="#333" />
                            </TouchableOpacity>
                        </View>

                        <FlatList
                            style={{ flex: 1 }}
                            contentContainerStyle={{ paddingBottom: 12 }}
                            data={lecturers}
                            keyExtractor={(item) => item._id}
                            renderItem={({ item }) => {
                                const picked = form.invigilatorIds.includes(item._id);
                                return (
                                    <TouchableOpacity
                                        style={styles.lecturerRow}
                                        onPress={() => toggleInvigilator(item._id)}
                                    >
                                        <View
                                            style={[
                                                styles.checkbox,
                                                picked && styles.checkboxChecked,
                                            ]}
                                        >
                                            {picked && (
                                                <Ionicons name="checkmark" size={14} color="#fff" />
                                            )}
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.lecturerName}>
                                                {item.degree ? `${item.degree}. ` : ''}
                                                {item.fullName}
                                            </Text>
                                            <Text style={styles.lecturerMeta}>
                                                {item.lecturerId}
                                                {item.facultyId?.name
                                                    ? ` · ${item.facultyId.name}`
                                                    : ''}
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                );
                            }}
                            ListEmptyComponent={
                                <Text style={styles.emptyText}>
                                    Chưa có giảng viên nào trong hệ thống
                                </Text>
                            }
                        />

                        <TouchableOpacity
                            style={styles.submitButton}
                            onPress={() => setInvigilatorModal(false)}
                        >
                            <Text style={styles.submitButtonText}>Xong</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </View>
        </SafeAreaView>
    );
}