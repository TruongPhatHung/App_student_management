// app/admin/mng_frameworkprogram.tsx — Quản lý chương trình khung
//
// Chương trình khung là DANH SÁCH MÔN PHẢI HỌC của một ngành. Nó không
// mang trạng thái hoàn thành: mỗi sinh viên học tới đâu là chuyện của
// bảng điểm từng người, xem app/tabs/CurriculumStudentScreen.tsx.

import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_mng_framework';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';

// ===================== Kiểu dữ liệu =====================

interface Course {
    _id: string;
    courseCode: string;
    courseName: string;
    credits: number;
}
interface Faculty {
    _id: string;
    name: string;
    code: string;
}
interface Department {
    _id: string;
    name: string;
    code: string;
    facultyId: string;
}

interface Framework {
    _id: string;
    courseId: Course | string;
    courseCode: string;
    courseName: string;
    credits: number;
    programName: string;
    programCode: string;
    facultyId: Faculty | string;
    departmentId: Department | string;
    semester: string;
    academicYear: string;
    semesterKey?: string;
    notes: string;
}

interface Filters {
    search: string;
    programCode: string;
    facultyId: string;
    departmentId: string;
    semester: string;
    academicYear: string;
}

interface Stats {
    total: number;
    totalCredits: number;
    programCount: number;
    avgCreditsPerCourse: number;
}

// ===================== Tiện ích =====================

const getId = (v: any): string => (typeof v === 'object' && v ? v._id || '' : v || '');
const getCode = (v: any): string => (typeof v === 'object' && v ? v.code || '' : '');
const getName = (v: any): string => (typeof v === 'object' && v ? v.name || '' : '');

/** Bỏ dấu để tìm 'toan roi rac' ra 'Toán rời rạc' */
const noAccent = (s: string): string =>
    (s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase();

const EMPTY_FILTERS: Filters = {
    search: '',
    programCode: '',
    facultyId: '',
    departmentId: '',
    semester: '',
    academicYear: '',
};

const EMPTY_FORM = {
    courseId: '',
    programName: '',
    programCode: '',
    facultyId: '',
    departmentId: '',
    semester: '',
    academicYear: '',
    notes: '',
};

const SEMESTERS = ['HK1', 'HK2', 'HK3'];

// ===================== Màn hình =====================

export default function CurriculumFrameworkScreen() {
    const { token } = useAuth();

    const [frameworks, setFrameworks] = useState<Framework[]>([]);
    const [courses, setCourses] = useState<Course[]>([]);
    const [faculties, setFaculties] = useState<Faculty[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [stats, setStats] = useState<Stats>({
        total: 0,
        totalCredits: 0,
        programCount: 0,
        avgCreditsPerCourse: 0,
    });

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showFilters, setShowFilters] = useState(false);
    const [modalVisible, setModalVisible] = useState(false);
    const [editing, setEditing] = useState<Framework | null>(null);

    const [form, setForm] = useState(EMPTY_FORM);
    const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

    const academicYears = useMemo(
        () =>
            Array.from({ length: 7 }, (_, i) => {
                const y = new Date().getFullYear() + i - 3;
                return `${y}-${y + 1}`;
            }),
        []
    );

    const authHeaders = useMemo(
        () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
        [token]
    );

    // ---------- Tải dữ liệu ----------

    const fetchData = useCallback(async () => {
        if (!token) return;
        try {
            const [fr, cr, ff, dp, st] = await Promise.all([
                fetch(`${API_URL}/curriculum`, { headers: authHeaders }),
                fetch(`${API_URL}/courses`, { headers: authHeaders }),
                fetch(`${API_URL}/faculties`, { headers: authHeaders }),
                fetch(`${API_URL}/departments`, { headers: authHeaders }),
                fetch(`${API_URL}/curriculum/stats/summary`, { headers: authHeaders }),
            ]);
            const [fd, cd, ffd, dpd, sd] = await Promise.all([
                fr.json(),
                cr.json(),
                ff.json(),
                dp.json(),
                st.json(),
            ]);

            if (fd.success) setFrameworks(fd.data || []);
            if (cd.success) setCourses(cd.data || []);
            if (ffd.success) setFaculties(ffd.faculties || ffd.data || []);
            if (dpd.success) setDepartments(dpd.departments || dpd.data || []);
            if (sd.success) setStats(sd.data);
        } catch (e) {
            await notify('Lỗi', 'Không thể tải dữ liệu. Hãy kiểm tra kết nối.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [token, authHeaders]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // ---------- Lọc ----------

    const filtered = useMemo(() => {
        const q = noAccent(filters.search);

        return frameworks.filter((f) => {
            if (q) {
                const hay = noAccent(`${f.courseCode} ${f.courseName} ${f.programName}`);
                if (!hay.includes(q)) return false;
            }
            if (
                filters.programCode &&
                !f.programCode?.toLowerCase().includes(filters.programCode.toLowerCase())
            )
                return false;
            if (filters.facultyId && getId(f.facultyId) !== filters.facultyId) return false;
            if (filters.departmentId && getId(f.departmentId) !== filters.departmentId)
                return false;
            if (filters.semester && f.semester !== filters.semester) return false;
            if (filters.academicYear && f.academicYear !== filters.academicYear) return false;
            return true;
        });
    }, [frameworks, filters]);

    /** Gom theo (năm học, học kỳ) — khung trải nhiều năm nên gom mỗi học kỳ là lẫn */
    const groups = useMemo(() => {
        const map = new Map<string, Framework[]>();
        for (const item of filtered) {
            const key = `${item.academicYear || '?'} · ${item.semester || '?'}`;
            if (!map.has(key)) map.set(key, []);
            map.get(key)!.push(item);
        }
        return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    }, [filtered]);

    /** Ngành lọc theo khoa đang chọn ở BỘ LỌC */
    const filterDepts = useMemo(
        () =>
            filters.facultyId
                ? departments.filter((d) => getId(d.facultyId) === filters.facultyId)
                : departments,
        [departments, filters.facultyId]
    );

    /** Ngành lọc theo khoa đang chọn trong FORM */
    const formDepts = useMemo(
        () =>
            form.facultyId
                ? departments.filter((d) => getId(d.facultyId) === form.facultyId)
                : departments,
        [departments, form.facultyId]
    );

    const filteredCredits = useMemo(
        () => filtered.reduce((s, f) => s + (Number(f.credits) || 0), 0),
        [filtered]
    );

    // ---------- Thêm / sửa ----------

    const openAdd = () => {
        setEditing(null);
        setForm(EMPTY_FORM);
        setModalVisible(true);
    };

    const openEdit = (item: Framework) => {
        setEditing(item);
        setForm({
            courseId: getId(item.courseId),
            programName: item.programName,
            programCode: item.programCode,
            facultyId: getId(item.facultyId),
            departmentId: getId(item.departmentId),
            semester: item.semester,
            academicYear: item.academicYear,
            notes: item.notes || '',
        });
        setModalVisible(true);
    };

    const closeModal = () => {
        setModalVisible(false);
        setEditing(null);
        setForm(EMPTY_FORM);
    };

    const handleSave = async () => {
        const f = form;
        if (
            !f.courseId ||
            !f.programName.trim() ||
            !f.programCode.trim() ||
            !f.facultyId ||
            !f.departmentId ||
            !f.semester ||
            !f.academicYear
        ) {
            return notify('Thiếu thông tin', 'Vui lòng điền đầy đủ các ô có dấu *');
        }

        setSaving(true);
        try {
            const url = editing ? `${API_URL}/curriculum/${editing._id}` : `${API_URL}/curriculum`;
            const res = await fetch(url, {
                method: editing ? 'PUT' : 'POST',
                headers: authHeaders,
                body: JSON.stringify({
                    courseId: f.courseId,
                    programName: f.programName.trim(),
                    programCode: f.programCode.trim().toUpperCase(),
                    facultyId: f.facultyId,
                    departmentId: f.departmentId,
                    semester: f.semester,
                    academicYear: f.academicYear,
                    notes: f.notes.trim(),
                }),
            });
            const result = await res.json();

            if (result.success) {
                await notify('Thành công', editing ? 'Đã cập nhật' : 'Đã thêm vào chương trình');
                closeModal();
                fetchData();
            } else {
                await notify('Không lưu được', result.message || 'Máy chủ từ chối yêu cầu');
            }
        } catch (e) {
            await notify('Lỗi', 'Không thể kết nối đến máy chủ');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (item: Framework) => {
        const ok = await confirmAction(
            'Xác nhận xoá',
            `Gỡ môn "${item.courseName}" khỏi chương trình ${item.programCode}?`,
            'Xoá'
        );
        if (!ok) return;

        try {
            const res = await fetch(`${API_URL}/curriculum/${item._id}`, {
                method: 'DELETE',
                headers: authHeaders,
            });
            const result = await res.json();

            if (result.success) {
                await notify('Thành công', 'Đã gỡ khỏi chương trình');
                fetchData();
            } else {
                await notify('Không xoá được', result.message || 'Máy chủ từ chối yêu cầu');
            }
        } catch (e) {
            await notify('Lỗi', 'Không thể kết nối đến máy chủ');
        }
    };

    // ---------- Render ----------

    if (loading) {
        return (
            <View style={styles.container}>
                <AppHeader title="Chương trình khung" backFallback="/admin/dashboard" />
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#214D8A" />
                    <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
                </View>
            </View>
        );
    }

    const hasFilter = Object.values(filters).some(Boolean);

    return (
          <SafeAreaView style={styles.safeContainer} edges={['top', 'right']}> 
        <View style={styles.container}>
            <AppHeader
                title="Chương trình khung"
                backFallback="/admin/dashboard"
                actions={[
                    {
                        icon: showFilters ? 'filter' : 'filter-outline',
                        onPress: () => setShowFilters((v) => !v),
                    },
                    { icon: 'add-circle', onPress: openAdd },
                ]}
            />

            {/* ===== Thống kê ===== */}
            <View style={styles.statsContainer}>
                {[
                    { value: stats.total, label: 'Học phần', color: '#214D8A' },
                    { value: stats.totalCredits, label: 'Tín chỉ', color: '#10B981' },
                    { value: stats.programCount, label: 'Chương trình', color: '#8B5CF6' },
                    { value: stats.avgCreditsPerCourse, label: 'TC/môn', color: '#F59E0B' },
                ].map((s, i, arr) => (
                    <View key={s.label} style={styles.statWrap}>
                        <View style={styles.statItem}>
                            <Text style={[styles.statNumber, { color: s.color }]}>{s.value}</Text>
                            <Text style={styles.statLabel}>{s.label}</Text>
                        </View>
                        {i < arr.length - 1 ? <View style={styles.statDivider} /> : null}
                    </View>
                ))}
            </View>

            {/* ===== Ô tìm luôn hiện ===== */}
            <View style={styles.searchBar}>
                <Ionicons name="search" size={17} color="#8a94a6" />
                <TextInput
                    style={styles.searchInput}
                    placeholder="Tìm theo tên hoặc mã môn..."
                    placeholderTextColor="#b0b8c6"
                    value={filters.search}
                    onChangeText={(v) => setFilters((p) => ({ ...p, search: v }))}
                />
                {filters.search ? (
                    <TouchableOpacity onPress={() => setFilters((p) => ({ ...p, search: '' }))}>
                        <Ionicons name="close-circle" size={17} color="#b0b8c6" />
                    </TouchableOpacity>
                ) : null}
            </View>

            {/* ===== Bộ lọc ===== */}
            {showFilters ? (
                <View style={styles.filterContainer}>
                    <View style={styles.filterRow}>
                        <View style={styles.filterGroup}>
                            <Text style={styles.filterLabel}>Khoa</Text>
                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={filters.facultyId}
                                    onValueChange={(v) =>
                                        setFilters((p) => ({
                                            ...p,
                                            facultyId: String(v),
                                            departmentId: '',
                                        }))
                                    }
                                    style={styles.picker}
                                >
                                    <Picker.Item label="Tất cả" value="" />
                                    {faculties.map((f) => (
                                        <Picker.Item key={f._id} label={f.name} value={f._id} />
                                    ))}
                                </Picker>
                            </View>
                        </View>

                        <View style={styles.filterGroup}>
                            <Text style={styles.filterLabel}>Ngành</Text>
                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={filters.departmentId}
                                    onValueChange={(v) =>
                                        setFilters((p) => ({ ...p, departmentId: String(v) }))
                                    }
                                    style={styles.picker}
                                >
                                    <Picker.Item label="Tất cả" value="" />
                                    {filterDepts.map((d) => (
                                        <Picker.Item key={d._id} label={d.name} value={d._id} />
                                    ))}
                                </Picker>
                            </View>
                        </View>
                    </View>

                    <View style={styles.filterRow}>
                        <View style={styles.filterGroup}>
                            <Text style={styles.filterLabel}>Học kỳ</Text>
                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={filters.semester}
                                    onValueChange={(v) =>
                                        setFilters((p) => ({ ...p, semester: String(v) }))
                                    }
                                    style={styles.picker}
                                >
                                    <Picker.Item label="Tất cả" value="" />
                                    {SEMESTERS.map((s) => (
                                        <Picker.Item key={s} label={s} value={s} />
                                    ))}
                                </Picker>
                            </View>
                        </View>

                        <View style={styles.filterGroup}>
                            <Text style={styles.filterLabel}>Năm học</Text>
                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={filters.academicYear}
                                    onValueChange={(v) =>
                                        setFilters((p) => ({ ...p, academicYear: String(v) }))
                                    }
                                    style={styles.picker}
                                >
                                    <Picker.Item label="Tất cả" value="" />
                                    {academicYears.map((y) => (
                                        <Picker.Item key={y} label={y} value={y} />
                                    ))}
                                </Picker>
                            </View>
                        </View>
                    </View>

                    <View style={styles.filterActions}>
                        <TouchableOpacity onPress={() => setFilters(EMPTY_FILTERS)}>
                            <Text style={styles.clearFilterText}>Xoá bộ lọc</Text>
                        </TouchableOpacity>
                        <Text style={styles.filterResultText}>
                            {filtered.length} / {frameworks.length} học phần
                        </Text>
                    </View>
                </View>
            ) : null}

            {/* ===== Danh sách ===== */}
            <ScrollView
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => {
                            setRefreshing(true);
                            fetchData();
                        }}
                    />
                }
                contentContainerStyle={{ paddingBottom: 28 }}
            >
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Danh sách học phần</Text>
                    <Text style={styles.courseCount}>
                        {filtered.length} HP · {filteredCredits} TC
                    </Text>
                </View>

                {filtered.length === 0 ? (
                    <View style={styles.emptyContainer}>
                        <Ionicons name="folder-open-outline" size={60} color="#c3d0e4" />
                        <Text style={styles.emptyText}>
                            {hasFilter ? 'Không khớp bộ lọc nào' : 'Chưa có học phần nào'}
                        </Text>
                        <Text style={styles.emptySubText}>
                            {hasFilter
                                ? 'Thử bỏ bớt điều kiện lọc'
                                : 'Bấm dấu + ở góc trên để thêm môn đầu tiên'}
                        </Text>
                    </View>
                ) : (
                    groups.map(([key, items]) => {
                        const credits = items.reduce((s, i) => s + (Number(i.credits) || 0), 0);
                        return (
                            <View key={key}>
                                <View style={styles.groupHeader}>
                                    <Ionicons name="school" size={17} color="#214D8A" />
                                    <Text style={styles.groupTitle}>{key}</Text>
                                    <View style={styles.groupBadge}>
                                        <Text style={styles.groupBadgeText}>
                                            {items.length} HP · {credits} TC
                                        </Text>
                                    </View>
                                </View>

                                {items.map((item) => (
                                    <View key={item._id} style={styles.card}>
                                        <View style={styles.cardHeader}>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.courseName} numberOfLines={2}>
                                                    {item.courseName}
                                                </Text>
                                                <Text style={styles.courseCode}>
                                                    {item.courseCode} · {item.credits} tín chỉ
                                                </Text>
                                            </View>

                                            <View style={styles.cardActions}>
                                                <TouchableOpacity
                                                    onPress={() => openEdit(item)}
                                                    hitSlop={8}
                                                >
                                                    <Ionicons
                                                        name="pencil-outline"
                                                        size={19}
                                                        color="#214D8A"
                                                    />
                                                </TouchableOpacity>
                                                <TouchableOpacity
                                                    onPress={() => handleDelete(item)}
                                                    hitSlop={8}
                                                >
                                                    <Ionicons
                                                        name="trash-outline"
                                                        size={19}
                                                        color="#EF4444"
                                                    />
                                                </TouchableOpacity>
                                            </View>
                                        </View>

                                        <View style={styles.metaRow}>
                                            <View style={styles.metaChip}>
                                                <Text style={styles.metaChipText}>
                                                    {item.programCode}
                                                </Text>
                                            </View>
                                            <Text style={styles.metaText} numberOfLines={1}>
                                                {getName(item.departmentId) ||
                                                    getCode(item.departmentId)}
                                            </Text>
                                        </View>

                                        {item.notes ? (
                                            <Text style={styles.notesText} numberOfLines={2}>
                                                {item.notes}
                                            </Text>
                                        ) : null}
                                    </View>
                                ))}
                            </View>
                        );
                    })
                )}
            </ScrollView>

            {/* ===== Modal thêm / sửa ===== */}
            <Modal
                visible={modalVisible}
                transparent
                animationType="slide"
                onRequestClose={closeModal}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>
                            {editing ? 'Sửa học phần' : 'Thêm học phần'}
                        </Text>
                        <Text style={styles.modalSubtitle}>
                            Các ô có dấu * là bắt buộc
                        </Text>

                        <ScrollView style={{ width: '100%' }} showsVerticalScrollIndicator={false}>
                            <TextInput
                                style={styles.modalInput}
                                placeholder="Tên chương trình *"
                                placeholderTextColor="#b0b8c6"
                                value={form.programName}
                                onChangeText={(v) => setForm((p) => ({ ...p, programName: v }))}
                            />
                            <TextInput
                                style={styles.modalInput}
                                placeholder="Mã chương trình * (vd: KTPM2023)"
                                placeholderTextColor="#b0b8c6"
                                autoCapitalize="characters"
                                value={form.programCode}
                                onChangeText={(v) => setForm((p) => ({ ...p, programCode: v }))}
                            />

                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={form.courseId}
                                    onValueChange={(v) =>
                                        setForm((p) => ({ ...p, courseId: String(v) }))
                                    }
                                    style={styles.picker}
                                >
                                    <Picker.Item label="Chọn môn học *" value="" color="#94A3B8" />
                                    {courses.map((c) => (
                                        <Picker.Item
                                            key={c._id}
                                            label={`${c.courseCode} — ${c.courseName} (${c.credits} TC)`}
                                            value={c._id}
                                        />
                                    ))}
                                </Picker>
                            </View>

                            <View style={styles.modalRow}>
                                <View style={[styles.pickerWrapper, styles.modalHalf]}>
                                    <Picker
                                        selectedValue={form.facultyId}
                                        onValueChange={(v) =>
                                            setForm((p) => ({
                                                ...p,
                                                facultyId: String(v),
                                                departmentId: '',
                                            }))
                                        }
                                        style={styles.picker}
                                    >
                                        <Picker.Item label="Khoa *" value="" color="#94A3B8" />
                                        {faculties.map((f) => (
                                            <Picker.Item key={f._id} label={f.name} value={f._id} />
                                        ))}
                                    </Picker>
                                </View>
                                <View style={[styles.pickerWrapper, styles.modalHalf]}>
                                    <Picker
                                        selectedValue={form.departmentId}
                                        onValueChange={(v) =>
                                            setForm((p) => ({ ...p, departmentId: String(v) }))
                                        }
                                        style={styles.picker}
                                    >
                                        <Picker.Item label="Ngành *" value="" color="#94A3B8" />
                                        {formDepts.map((d) => (
                                            <Picker.Item key={d._id} label={d.name} value={d._id} />
                                        ))}
                                    </Picker>
                                </View>
                            </View>

                            <View style={styles.modalRow}>
                                <View style={[styles.pickerWrapper, styles.modalHalf]}>
                                    <Picker
                                        selectedValue={form.semester}
                                        onValueChange={(v) =>
                                            setForm((p) => ({ ...p, semester: String(v) }))
                                        }
                                        style={styles.picker}
                                    >
                                        <Picker.Item label="Học kỳ *" value="" color="#94A3B8" />
                                        {SEMESTERS.map((s) => (
                                            <Picker.Item key={s} label={s} value={s} />
                                        ))}
                                    </Picker>
                                </View>
                                <View style={[styles.pickerWrapper, styles.modalHalf]}>
                                    <Picker
                                        selectedValue={form.academicYear}
                                        onValueChange={(v) =>
                                            setForm((p) => ({ ...p, academicYear: String(v) }))
                                        }
                                        style={styles.picker}
                                    >
                                        <Picker.Item label="Năm học *" value="" color="#94A3B8" />
                                        {academicYears.map((y) => (
                                            <Picker.Item key={y} label={y} value={y} />
                                        ))}
                                    </Picker>
                                </View>
                            </View>

                            <TextInput
                                style={[styles.modalInput, styles.textArea]}
                                placeholder="Ghi chú (môn tiên quyết, điều kiện...)"
                                placeholderTextColor="#b0b8c6"
                                value={form.notes}
                                onChangeText={(v) => setForm((p) => ({ ...p, notes: v }))}
                                multiline
                                numberOfLines={3}
                            />
                        </ScrollView>

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={closeModal}
                            >
                                <Text style={styles.cancelButtonText}>Huỷ</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.confirmButton]}
                                onPress={handleSave}
                                disabled={saving}
                            >
                                {saving ? (
                                    <ActivityIndicator color="#fff" size="small" />
                                ) : (
                                    <Text style={styles.confirmButtonText}>
                                        {editing ? 'Cập nhật' : 'Thêm'}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
        </SafeAreaView>
    );
}