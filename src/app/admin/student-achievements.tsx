import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Head from 'expo-router/head';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { currentSemester, mergeSemesters } from '../../constants/semesters';
import { confirmAction, notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_grade_entry';

// ===================== Kiểu dữ liệu =====================

interface Faculty { _id: string; name: string; code: string }
interface Department { _id: string; name: string; code: string; facultyId: string }
interface Course {
    _id: string;
    courseCode: string;
    courseName: string;
    credits?: number;
    department?: string;       // API đang trả TÊN khoa, không phải id
    departmentId?: string;
}
interface Student {
    _id: string;
    fullName: string;
    studentId: string;
    class?: string;
    facultyId?: any;
    departmentId?: any;
}

/** Một dòng trong bảng nhập điểm */
interface Row {
    studentCode: string;
    fullName: string;
    midterm: string;           // giữ dạng chuỗi để người dùng gõ tự nhiên
    final: string;
    original: { midterm: string; final: string };
}

type FilterKey = 'faculty' | 'department' | 'semester' | 'course' | 'class';

// ===================== Tiện ích =====================

/** '8,5' -> 8.5. Trả null nếu trống, NaN nếu không phải số. */
const parseScore = (v: string): number | null => {
    const t = v.trim();
    if (t === '') return null;
    const n = Number(t.replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
};

const scoreValid = (v: string): boolean => {
    const n = parseScore(v);
    return n === null || (!Number.isNaN(n) && n >= 0 && n <= 10);
};

/** Điểm tổng kết: 30% giữa kỳ + 70% cuối kỳ. Đổi tỉ lệ ở đây nếu trường khác. */
const MIDTERM_WEIGHT = 0.4;

const finalAverage = (m: string, f: string): number | null => {
    const mn = parseScore(m);
    const fn = parseScore(f);
    if (mn === null || fn === null || Number.isNaN(mn) || Number.isNaN(fn)) return null;
    return Math.round((mn * MIDTERM_WEIGHT + fn * (1 - MIDTERM_WEIGHT)) * 10) / 10;
};

/** Đọc body một lần, parse an toàn kể cả khi server trả HTML lỗi */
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
        const err: any = new Error(
            body?.message ||
            (res.status === 401 ? 'Phiên đăng nhập đã hết hạn' : `Máy chủ trả lỗi ${res.status}`)
        );
        err.status = res.status;
        throw err;
    }
    return body;
}

// ===================== Màn hình =====================

export default function GradeEntryScreen() {
    const [token, setToken] = useState<string | null>(null);

    const [faculties, setFaculties] = useState<Faculty[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [allSemesters, setAllSemesters] = useState<string[]>([]);

    const [faculty, setFaculty] = useState<Faculty | null>(null);
    const [department, setDepartment] = useState<Department | null>(null);
    const [semester, setSemester] = useState<string>(currentSemester());
    const [course, setCourse] = useState<Course | null>(null);
    const [klass, setKlass] = useState<string | null>(null);

    const [activeFilter, setActiveFilter] = useState<FilterKey | null>(null);

    const [rows, setRows] = useState<Row[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingGrades, setLoadingGrades] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');

    const authHeaders = useMemo(
        () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
        [token]
    );

    // ---------- Tải dữ liệu nền ----------

    useEffect(() => {
        AsyncStorage.getItem('token').then(setToken);
    }, []);

    const loadBase = useCallback(async () => {
        if (!token) return;
        setLoadError('');

        const results = await Promise.allSettled([
            requestJSON(`${API_URL}/faculties`, { headers: authHeaders }),
            requestJSON(`${API_URL}/departments`, { headers: authHeaders }),
            requestJSON(`${API_URL}/courses`, { headers: authHeaders }),
            requestJSON(`${API_URL}/students/all`, { headers: authHeaders }),
        ]);

        const pick = (i: number, ...keys: string[]) => {
            const r = results[i];
            if (r.status !== 'fulfilled') return [];
            for (const k of keys) {
                if (Array.isArray(r.value?.[k])) return r.value[k];
            }
            return Array.isArray(r.value) ? r.value : [];
        };

        const facs: Faculty[] = pick(0, 'faculties', 'data');
        const deps: Department[] = pick(1, 'departments', 'data');
        const crs: Course[] = pick(2, 'data', 'courses');
        const stds: Student[] = pick(3, 'students', 'data');

        setFaculties(facs);
        setDepartments(deps);
        setCourses(crs);
        setStudents(stds);
        setAllSemesters(mergeSemesters([]));

        if (!faculty && facs.length > 0) setFaculty(facs[0]);

        const failed = results.filter((r) => r.status === 'rejected').length;
        if (failed > 0) setLoadError('Một số dữ liệu không tải được. Bấm tải lại để thử tiếp.');

        setLoading(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token, authHeaders]);

    useEffect(() => {
        if (!token) return;
        loadBase();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    // ---------- Dữ liệu dẫn xuất ----------

    const idOf = (v: any): string => (v && typeof v === 'object' ? String(v._id) : String(v ?? ''));

    const filteredDepartments = useMemo(
        () => (faculty ? departments.filter((d) => d.facultyId === faculty._id) : departments),
        [departments, faculty]
    );

    const studentsInScope = useMemo(() => {
        let list = students;
        if (faculty) list = list.filter((s) => idOf(s.facultyId) === faculty._id);
        if (department) list = list.filter((s) => idOf(s.departmentId) === department._id);
        return list;
    }, [students, faculty, department]);

    const availableClasses = useMemo(() => {
        const set = new Set(studentsInScope.map((s) => s.class).filter(Boolean) as string[]);
        return Array.from(set).sort();
    }, [studentsInScope]);

    /**
     * Lọc môn theo khoa bằng TÊN khoa vì API /courses chỉ trả chuỗi tên.
     * Nếu không môn nào khớp thì hiện TẤT CẢ thay vì danh sách rỗng —
     * tên khoa lệch một dấu cách không được làm biến mất hết môn học.
     */
    const filteredCourses = useMemo(() => {
        if (!faculty) return courses;
        const matched = courses.filter(
            (c) => (c.department || '').trim().toLowerCase() === faculty.name.trim().toLowerCase()
        );
        return matched.length > 0 ? matched : courses;
    }, [courses, faculty]);

    const courseFilterLoose = useMemo(() => {
        if (!faculty) return false;
        return !courses.some(
            (c) => (c.department || '').trim().toLowerCase() === faculty.name.trim().toLowerCase()
        );
    }, [courses, faculty]);

    // Tự chọn giá trị hợp lệ khi danh sách đổi
    useEffect(() => {
        if (!klass || !availableClasses.includes(klass)) {
            setKlass(availableClasses[0] ?? null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [availableClasses]);

    useEffect(() => {
        if (!course || !filteredCourses.some((c) => c._id === course._id)) {
            setCourse(filteredCourses[0] ?? null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filteredCourses]);

    // ---------- Tải điểm ----------

    const loadGrades = useCallback(async () => {
        if (!token || !course || !klass || !semester) {
            setRows([]);
            return;
        }

        setLoadingGrades(true);
        try {
            const body = await requestJSON(
                `${API_URL}/grades/admin?semester=${encodeURIComponent(semester)}`,
                { headers: authHeaders }
            );
            const grades: any[] = body?.data || [];

            const inClass = studentsInScope.filter((s) => s.class === klass);

            const next: Row[] = inClass.map((s) => {
                const g = grades.find(
                    (x) =>
                        (x.student?.studentId === s.studentId || idOf(x.student) === s._id) &&
                        (x.course?.courseCode === course.courseCode ||
                            x.courseCode === course.courseCode)
                );
                const m = g?.midtermScore != null ? String(g.midtermScore) : '';
                const f = g?.finalScore != null ? String(g.finalScore) : '';
                return {
                    studentCode: s.studentId,
                    fullName: s.fullName,
                    midterm: m,
                    final: f,
                    original: { midterm: m, final: f },
                };
            });

            setRows(next);
            setLoadError('');
        } catch (err: any) {
            setLoadError(err.message);
            setRows([]);
        } finally {
            setLoadingGrades(false);
        }
    }, [token, authHeaders, course, klass, semester, studentsInScope]);

    useEffect(() => {
        loadGrades();
    }, [loadGrades]);

    // ---------- Thay đổi và lưu ----------

    const setCell = (code: string, key: 'midterm' | 'final', value: string) => {
        setRows((prev) =>
            prev.map((r) => (r.studentCode === code ? { ...r, [key]: value } : r))
        );
    };

    const changed = useMemo(
        () =>
            rows.filter(
                (r) => r.midterm !== r.original.midterm || r.final !== r.original.final
            ),
        [rows]
    );

    const invalid = useMemo(
        () => rows.filter((r) => !scoreValid(r.midterm) || !scoreValid(r.final)),
        [rows]
    );

    const handleSave = async () => {
        if (saving || changed.length === 0) return;

        if (invalid.length > 0) {
            return notify(
                'Điểm không hợp lệ',
                `${invalid.length} dòng có điểm ngoài khoảng 0–10 hoặc không phải số.`
            );
        }

        const ok = await confirmAction(
            'Lưu điểm',
            `Lưu ${changed.length} dòng điểm môn ${course?.courseName}, lớp ${klass}, ${semester}?`,
            'Lưu',
            'Huỷ'
        );
        if (!ok) return;

        setSaving(true);
        try {
            const body = await requestJSON(`${API_URL}/grades/admin/bulk`, {
                method: 'POST',
                headers: authHeaders,
                body: JSON.stringify({
                    courseCode: course?.courseCode,
                    semester,
                    rows: changed.map((r) => ({
                        studentCode: r.studentCode,
                        midtermScore: r.midterm,
                        finalScore: r.final,
                    })),
                }),
            });

            let msg = body?.message || 'Đã lưu điểm';
            if (Array.isArray(body?.failed) && body.failed.length > 0) {
                msg +=
                    '\n\nBỏ qua:\n' +
                    body.failed
                        .slice(0, 5)
                        .map((f: any) => `• ${f.studentCode}: ${f.reason}`)
                        .join('\n');
            }

            await notify('Đã lưu', msg);
            await loadGrades();
        } catch (err: any) {
            await notify('Không lưu được', err.message);
        } finally {
            setSaving(false);
        }
    };

    // ---------- Modal chọn bộ lọc ----------

    const filterConfig: Record<
        FilterKey,
        { title: string; data: any[]; label: (x: any) => string; selected: (x: any) => boolean; pick: (x: any) => void }
    > = {
        faculty: {
            title: 'Chọn Khoa',
            data: faculties,
            label: (f) => `${f.name} (${f.code})`,
            selected: (f) => faculty?._id === f._id,
            pick: (f) => {
                setFaculty(f);
                setDepartment(null);
                setKlass(null);
                setCourse(null);
            },
        },
        department: {
            title: 'Chọn Ngành',
            data: filteredDepartments,
            label: (d) => `${d.name} (${d.code})`,
            selected: (d) => department?._id === d._id,
            pick: (d) => {
                setDepartment(d);
                setKlass(null);
            },
        },
        semester: {
            title: 'Chọn Học kỳ',
            data: allSemesters,
            label: (s) => s,
            selected: (s) => semester === s,
            pick: (s) => setSemester(s),
        },
        course: {
            title: 'Chọn Môn học',
            data: filteredCourses,
            label: (c) => `${c.courseCode} — ${c.courseName}${c.credits ? ` (${c.credits} TC)` : ''}`,
            selected: (c) => course?._id === c._id,
            pick: (c) => setCourse(c),
        },
        class: {
            title: 'Chọn Lớp',
            data: availableClasses,
            label: (c) => c,
            selected: (c) => klass === c,
            pick: (c) => setKlass(c),
        },
    };

    const renderFilterModal = () => {
        if (!activeFilter) return null;
        const cfg = filterConfig[activeFilter];

        return (
            <Modal visible transparent animationType="fade" onRequestClose={() => setActiveFilter(null)}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity
                        activeOpacity={1}
                        style={styles.modalContent}
                        onPress={() => {}}
                    >
                        <Text style={styles.modalTitle}>{cfg.title}</Text>

                        <FlatList
                            data={cfg.data}
                            keyExtractor={(item, i) => String(item?._id ?? item ?? i)}
                            renderItem={({ item }) => {
                                const on = cfg.selected(item);
                                return (
                                    <TouchableOpacity
                                        style={[styles.modalItem, on && styles.modalItemSelected]}
                                        onPress={() => {
                                            cfg.pick(item);
                                            setActiveFilter(null);
                                        }}
                                    >
                                        <Text
                                            style={[
                                                styles.modalItemText,
                                                on && styles.modalItemTextSelected,
                                            ]}
                                        >
                                            {cfg.label(item)}
                                        </Text>
                                        {on && <Ionicons name="checkmark" size={20} color="#1890ff" />}
                                    </TouchableOpacity>
                                );
                            }}
                            ListEmptyComponent={
                                <Text style={styles.emptyText}>Không có dữ liệu</Text>
                            }
                        />

                        <TouchableOpacity
                            style={styles.modalCloseBtn}
                            onPress={() => setActiveFilter(null)}
                        >
                            <Text style={styles.modalCloseText}>Đóng</Text>
                        </TouchableOpacity>
                    </TouchableOpacity>
                </View>
            </Modal>
        );
    };

    // ---------- Render ----------

    const FilterBox = ({
        label,
        value,
        onPress,
        disabled,
    }: {
        label: string;
        value?: string | null;
        onPress: () => void;
        disabled?: boolean;
    }) => (
        <TouchableOpacity
            style={[styles.filterBox, disabled && styles.filterBoxDisabled]}
            onPress={disabled ? undefined : onPress}
            disabled={disabled}
        >
            <Text style={styles.filterLabel}>{label}</Text>
            <Text style={styles.filterValue} numberOfLines={1}>
                {value || 'Chọn'}
            </Text>
        </TouchableOpacity>
    );

    const renderRow = ({ item, index }: { item: Row; index: number }) => {
        const avg = finalAverage(item.midterm, item.final);
        const mBad = !scoreValid(item.midterm);
        const fBad = !scoreValid(item.final);
        const edited =
            item.midterm !== item.original.midterm || item.final !== item.original.final;

        return (
            <View style={[styles.row, edited && styles.rowEdited]}>
                <Text style={styles.rowIndex}>{index + 1}</Text>

                <View style={{ flex: 1 }}>
                    <Text style={styles.rowName} numberOfLines={1}>
                        {item.fullName}
                    </Text>
                    <Text style={styles.rowCode}>{item.studentCode}</Text>
                </View>

                <TextInput
                    style={[styles.scoreInput, mBad && styles.scoreInputBad]}
                    value={item.midterm}
                    onChangeText={(v) => setCell(item.studentCode, 'midterm', v)}
                    placeholder="—"
                    placeholderTextColor="#ccc"
                    keyboardType="decimal-pad"
                    maxLength={4}
                />
                <TextInput
                    style={[styles.scoreInput, fBad && styles.scoreInputBad]}
                    value={item.final}
                    onChangeText={(v) => setCell(item.studentCode, 'final', v)}
                    placeholder="—"
                    placeholderTextColor="#ccc"
                    keyboardType="decimal-pad"
                    maxLength={4}
                />

                <Text style={[styles.avgText, avg != null && avg < 4 && styles.avgFail]}>
                    {avg != null ? avg.toFixed(1) : '—'}
                </Text>
            </View>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.safeContainer} edges={['top']}>
                <AppHeader title="Nhập điểm" backFallback="/admin/dashboard" />
                <View style={styles.centerBox}>
                    <ActivityIndicator size="large" color="#214D8A" />
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <Head>
                              <title>Quản lý nhập điểm</title>
                          </Head>
            <AppHeader
                title="Quản lý điểm"
                subtitle={course ? `${course.courseName} · ${klass || '—'}` : undefined}
                backFallback="/admin/dashboard"
                actions={[{ icon: 'refresh-outline', onPress: loadGrades }]}
            />

            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={80}
            >
                {/* Bộ lọc */}
                <View style={styles.filtersContainer}>
                    <View style={styles.filterRow}>
                        <FilterBox
                            label="Khoa"
                            value={faculty?.name}
                            onPress={() => setActiveFilter('faculty')}
                        />
                        <FilterBox
                            label="Ngành (tuỳ chọn)"
                            value={department?.name}
                            onPress={() => setActiveFilter('department')}
                            disabled={!faculty}
                        />
                    </View>

                    <View style={styles.filterRow}>
                        <FilterBox
                            label="Học kỳ"
                            value={semester}
                            onPress={() => setActiveFilter('semester')}
                        />
                        <FilterBox
                            label="Lớp"
                            value={klass}
                            onPress={() => setActiveFilter('class')}
                            disabled={availableClasses.length === 0}
                        />
                    </View>

                    <View style={styles.filterRow}>
                        <FilterBox
                            label="Môn học"
                            value={course ? `${course.courseCode} — ${course.courseName}` : null}
                            onPress={() => setActiveFilter('course')}
                        />
                    </View>

                    {courseFilterLoose && (
                        <Text style={styles.looseNote}>
                            Không môn nào ghi đúng tên khoa này, đang hiện tất cả môn học.
                        </Text>
                    )}
                </View>

                {loadError ? (
                    <TouchableOpacity style={styles.errorBanner} onPress={loadGrades}>
                        <Ionicons name="warning-outline" size={16} color="#ad6800" />
                        <Text style={styles.errorBannerText}>{loadError}</Text>
                    </TouchableOpacity>
                ) : null}

                {/* Tiêu đề cột */}
                {rows.length > 0 && (
                    <View style={styles.headerRow}>
                        <Text style={styles.headerIndex}>STT</Text>
                        <Text style={styles.headerName}>Sinh viên</Text>
                        <Text style={styles.headerScore}>GK</Text>
                        <Text style={styles.headerScore}>CK</Text>
                        <Text style={styles.headerAvg}>TK</Text>
                    </View>
                )}

                {loadingGrades ? (
                    <View style={styles.centerBox}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : (
                    <FlatList
                        data={rows}
                        keyExtractor={(item) => item.studentCode}
                        renderItem={renderRow}
                        contentContainerStyle={styles.listContent}
                        keyboardShouldPersistTaps="handled"
                        ListEmptyComponent={
                            <View style={styles.centerBox}>
                                <Ionicons name="funnel-outline" size={52} color="#ccc" />
                                <Text style={styles.emptyText}>
                                    {!course
                                        ? 'Chọn môn học để bắt đầu'
                                        : !klass
                                          ? 'Không có lớp nào trong phạm vi đã lọc'
                                          : `Lớp ${klass} chưa có sinh viên`}
                                </Text>
                            </View>
                        }
                    />
                )}

                {/* Thanh lưu */}
                {rows.length > 0 && (
                    <View style={styles.saveBar}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.saveInfo}>
                                {changed.length === 0
                                    ? 'Chưa có thay đổi'
                                    : `${changed.length} dòng đã sửa`}
                            </Text>
                            {invalid.length > 0 && (
                                <Text style={styles.saveWarn}>
                                    {invalid.length} dòng điểm không hợp lệ
                                </Text>
                            )}
                        </View>

                        <TouchableOpacity
                            style={[
                                styles.saveButton,
                                (changed.length === 0 || invalid.length > 0 || saving) &&
                                    styles.saveButtonDisabled,
                            ]}
                            onPress={handleSave}
                            disabled={changed.length === 0 || invalid.length > 0 || saving}
                        >
                            {saving ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <Ionicons name="save-outline" size={18} color="#fff" />
                                    <Text style={styles.saveButtonText}>Lưu</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                )}
            </KeyboardAvoidingView>

            {renderFilterModal()}
        </SafeAreaView>
    );
}