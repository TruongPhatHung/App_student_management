// app/admin/training-points.tsx — Tổng kết học kỳ
//
// Điểm trung bình, xếp loại học lực tính TỰ ĐỘNG từ điểm giảng viên nhập.
// Admin chỉ nhập điểm rèn luyện; xếp loại rèn luyện cũng tự suy ra.

import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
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

import Head from 'expo-router/head';
import { API_URL } from '../../config/api';
import {
  academicRank,
  conductRank,
  formatVN,
  overallRank,
  toLetter,
} from '../../constants/grading';
import { currentSemester, mergeSemesters } from '../../constants/semesters';
import { confirmAction, notify } from '../../utils/confirm';
import { styles } from '../../a_styles/style_training_points';

// ===================== Kiểu dữ liệu =====================

interface Faculty { _id: string; name: string; code: string }
interface Department { _id: string; name: string; code: string; facultyId: string }

interface CourseRow {
  courseCode?: string;
  courseName?: string;
  credits: number;
  midtermScore: number | null;
  finalScore: number | null;
  score10: number | null;
  point4: number | null;
  letter: string | null;
}

interface SummaryRow {
  studentId: string;
  studentCode: string;
  fullName: string;
  class?: string;

  gradedCount: number;
  totalCredits: number;
  earnedCredits: number;
  debtCredits: number;
  gpa10: number | null;
  gpa4: number | null;

  trainingPoint: number | null;
  courses: CourseRow[];
}

/** Dòng trên màn: điểm rèn luyện giữ dạng chuỗi để gõ tự nhiên */
interface Row extends SummaryRow {
  conduct: string;
  originalConduct: string;
}

type FilterKey = 'semester' | 'faculty' | 'department' | 'class';

// ===================== Tiện ích =====================

const conductValid = (v: string): boolean => {
  const t = v.trim();
  if (t === '') return true;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 100;
};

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

export default function SemesterSummaryScreen() {
  const [token, setToken] = useState<string | null>(null);

  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [classes, setClasses] = useState<string[]>([]);

  const [semester, setSemester] = useState(currentSemester());
  const [faculty, setFaculty] = useState<Faculty | null>(null);
  const [department, setDepartment] = useState<Department | null>(null);
  const [klass, setKlass] = useState<string | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterKey | null>(null);
  const [detail, setDetail] = useState<Row | null>(null);

  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  const authHeaders = useMemo(
    () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }),
    [token]
  );

  const allSemesters = useMemo(() => mergeSemesters([]), []);

  // ---------- Dữ liệu nền ----------

  useEffect(() => {
    AsyncStorage.getItem('token').then(setToken);
  }, []);

  const loadBase = useCallback(async () => {
    const results = await Promise.allSettled([
      requestJSON(`${API_URL}/faculties`, { headers: authHeaders }),
      requestJSON(`${API_URL}/departments`, { headers: authHeaders }),
      requestJSON(`${API_URL}/students/all`, { headers: authHeaders }),
    ]);

    const pick = (i: number, ...keys: string[]) => {
      const r = results[i];
      if (r.status !== 'fulfilled') return [];
      for (const k of keys) if (Array.isArray(r.value?.[k])) return r.value[k];
      return Array.isArray(r.value) ? r.value : [];
    };

    const facs: Faculty[] = pick(0, 'faculties', 'data');
    const deps: Department[] = pick(1, 'departments', 'data');
    const studs: any[] = pick(2, 'students', 'data');

    setFaculties(facs);
    setDepartments(deps);
    setClasses(
      Array.from(new Set(studs.map((s) => s.class).filter(Boolean))).sort() as string[]
    );

    if (facs.length > 0) setFaculty((f) => f || facs[0]);
    setLoading(false);
  }, [authHeaders]);

  useEffect(() => {
    if (!token) return;
    loadBase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ---------- Tổng kết ----------

  const loadSummary = useCallback(async () => {
    if (!token) return;
    setLoadingRows(true);
    setLoadError('');

    try {
      const params = new URLSearchParams({ semester });
      if (klass) params.append('targetClass', klass);
      if (faculty) params.append('facultyId', faculty._id);
      if (department) params.append('departmentId', department._id);

      const body = await requestJSON(
        `${API_URL}/grades/summary?${params.toString()}`,
        { headers: authHeaders }
      );

      const list: SummaryRow[] = body?.data || [];
      setRows(
        list.map((r) => {
          const c = r.trainingPoint != null ? String(r.trainingPoint) : '';
          return { ...r, conduct: c, originalConduct: c };
        })
      );
    } catch (err: any) {
      setLoadError(err.message);
      setRows([]);
    } finally {
      setLoadingRows(false);
    }
  }, [token, authHeaders, semester, klass, faculty, department]);

  useEffect(() => {
    if (!loading) loadSummary();
  }, [loading, loadSummary]);

  // ---------- Nhập điểm rèn luyện ----------

  const setConduct = (studentId: string, value: string) => {
    setRows((prev) =>
      prev.map((r) => (r.studentId === studentId ? { ...r, conduct: value } : r))
    );
  };

  const changed = useMemo(
    () => rows.filter((r) => r.conduct !== r.originalConduct),
    [rows]
  );

  const invalid = useMemo(() => rows.filter((r) => !conductValid(r.conduct)), [rows]);

  const handleSave = async () => {
    if (saving || changed.length === 0) return;

    if (invalid.length > 0) {
      return notify(
        'Điểm không hợp lệ',
        `${invalid.length} dòng có điểm rèn luyện ngoài khoảng 0–100.`
      );
    }

    const ok = await confirmAction(
      'Lưu điểm rèn luyện',
      `Lưu ${changed.length} dòng điểm rèn luyện, học kỳ ${semester}?`,
      'Lưu',
      'Huỷ'
    );
    if (!ok) return;

    setSaving(true);
    try {
      // Ô để trống = xoá điểm của kỳ đó, backend hiểu point rỗng là xoá
      const body = await requestJSON(`${API_URL}/training-points/bulk`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          semester,
          rows: changed.map((r) => ({
            studentId: r.studentId,
            point: r.conduct.trim(),
          })),
        }),
      });

      let msg = body?.message || 'Đã lưu điểm rèn luyện';
      if (Array.isArray(body?.failed) && body.failed.length > 0) {
        msg +=
          '\n\nBỏ qua:\n' +
          body.failed.slice(0, 5).map((f: any) => `• ${f.reason}`).join('\n');
      }

      await notify('Đã lưu', msg);
      await loadSummary();
    } catch (err: any) {
      await notify('Không lưu được', err.message);
    } finally {
      setSaving(false);
    }
  };

  // ---------- Bộ lọc ----------

  const filterConfig: Record<
    FilterKey,
    { title: string; data: any[]; label: (x: any) => string; on: (x: any) => boolean; pick: (x: any) => void }
  > = {
    semester: {
      title: 'Chọn Học kỳ',
      data: allSemesters,
      label: (s) => s,
      on: (s) => semester === s,
      pick: setSemester,
    },
    faculty: {
      title: 'Chọn Khoa',
      data: faculties,
      label: (f) => `${f.name} (${f.code})`,
      on: (f) => faculty?._id === f._id,
      pick: (f) => {
        setFaculty(f);
        setDepartment(null);
      },
    },
    department: {
      title: 'Chọn Ngành',
      data: faculty ? departments.filter((d) => d.facultyId === faculty._id) : departments,
      label: (d) => `${d.name} (${d.code})`,
      on: (d) => department?._id === d._id,
      pick: setDepartment,
    },
    class: {
      title: 'Chọn Lớp',
      data: classes,
      label: (c) => c,
      on: (c) => klass === c,
      pick: setKlass,
    },
  };

  const renderFilterModal = () => {
    if (!activeFilter) return null;
    const cfg = filterConfig[activeFilter];

    return (
      <Modal visible transparent animationType="fade" onRequestClose={() => setActiveFilter(null)}>
        <View style={styles.modalOverlay}>
          <TouchableOpacity activeOpacity={1} style={styles.modalContent} onPress={() => { }}>
            <Text style={styles.modalTitle}>{cfg.title}</Text>

            <FlatList
              data={cfg.data}
              keyExtractor={(item, i) => String(item?._id ?? item ?? i)}
              renderItem={({ item }) => {
                const on = cfg.on(item);
                return (
                  <TouchableOpacity
                    style={[styles.modalItem, on && styles.modalItemSelected]}
                    onPress={() => {
                      cfg.pick(item);
                      setActiveFilter(null);
                    }}
                  >
                    <Text style={[styles.modalItemText, on && styles.modalItemTextSelected]}>
                      {cfg.label(item)}
                    </Text>
                    {on && <Ionicons name="checkmark" size={20} color="#1890ff" />}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={<Text style={styles.emptyText}>Không có dữ liệu</Text>}
            />

            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setActiveFilter(null)}>
              <Text style={styles.modalCloseText}>Đóng</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </View>
      </Modal>
    );
  };

  // ---------- Render ----------

  const FilterBox = ({ label, value, onPress }: { label: string; value?: string | null; onPress: () => void }) => (
    <TouchableOpacity style={styles.filterBox} onPress={onPress}>
      <Text style={styles.filterLabel}>{label}</Text>
      <Text style={styles.filterValue} numberOfLines={1}>
        {value || 'Tất cả'}
      </Text>
    </TouchableOpacity>
  );

  const renderRow = ({ item }: { item: Row }) => {
    const ac = academicRank(item.gpa4);
    const conductNum =
      item.conduct.trim() === '' ? null : Number(item.conduct.replace(',', '.'));
    const cd = conductRank(conductNum);
    const ov = overallRank(item.gpa4, conductNum);
    const bad = !conductValid(item.conduct);
    const edited = item.conduct !== item.originalConduct;

    return (
      <TouchableOpacity
        style={[styles.card, edited && styles.cardEdited]}
        activeOpacity={0.8}
        onPress={() => setDetail(item)}
      >
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {item.fullName}
            </Text>
            <Text style={styles.code}>
              {item.studentCode}
              {item.class ? ` · ${item.class}` : ''}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#ccc" />
        </View>

        {/* Bốn ô tự tính từ điểm giảng viên nhập */}
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{formatVN(item.gpa10)}</Text>
            <Text style={styles.statLabel}>ĐTB hệ 10</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{formatVN(item.gpa4)}</Text>
            <Text style={styles.statLabel}>Hệ 4</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: ac.color, fontSize: 14 }]}>
              {ac.label}
            </Text>
            <Text style={styles.statLabel}>Học lực</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>
              {item.earnedCredits}
              <Text style={styles.statSub}>/{item.totalCredits}</Text>
            </Text>
            <Text style={styles.statLabel}>TC đạt</Text>
          </View>
        </View>

        {item.gradedCount === 0 && (
          <Text style={styles.noGrade}>
            Chưa có môn nào đủ điểm trong học kỳ này
          </Text>
        )}

        {/* Ô nhập duy nhất: điểm rèn luyện */}
        <View style={styles.conductRow}>
          <Text style={styles.conductLabel}>Điểm rèn luyện</Text>

          <TextInput
            style={[styles.conductInput, bad && styles.conductInputBad]}
            value={item.conduct}
            onChangeText={(v) => setConduct(item.studentId, v)}
            placeholder="—"
            placeholderTextColor="#ccc"
            keyboardType="number-pad"
            maxLength={3}
          />

          <View style={[styles.conductChip, { backgroundColor: `${cd.color}1A` }]}>
            <Text style={[styles.conductChipText, { color: cd.color }]}>
              {cd.label}
            </Text>
          </View>
        </View>

        {/* Danh hiệu cuối kỳ: bậc thấp hơn giữa học lực và rèn luyện */}
        <View style={[styles.overallRow, { backgroundColor: `${ov.color}12` }]}>
          <Ionicons
            name={ov.level >= 4 ? 'trophy' : 'ribbon-outline'}
            size={16}
            color={ov.color}
          />
          <Text style={styles.overallLabel}>Xếp loại cuối kỳ</Text>
          <Text style={[styles.overallValue, { color: ov.color }]}>{ov.label}</Text>
        </View>

        {ov.reason ? <Text style={styles.overallReason}>{ov.reason}</Text> : null}
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeContainer} edges={['top']}>
        <Head>
          <title>TỔNG KẾT HỌC KÌ</title>
        </Head>
        <AppHeader title="Tổng kết học kỳ" backFallback="/admin/dashboard" />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#214D8A" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top']}>
      <AppHeader
        title="Tổng kết học kỳ"
        subtitle={`${semester}${klass ? ` · ${klass}` : ''}`}
        backFallback="/admin/dashboard"
        actions={[{ icon: 'refresh-outline', onPress: loadSummary }]}
      />

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={80}
      >
        <View style={styles.filtersContainer}>
          <View style={styles.filterRow}>
            <FilterBox label="Học kỳ" value={semester} onPress={() => setActiveFilter('semester')} />
            <FilterBox label="Lớp" value={klass} onPress={() => setActiveFilter('class')} />
          </View>
          <View style={styles.filterRow}>
            <FilterBox label="Khoa" value={faculty?.name} onPress={() => setActiveFilter('faculty')} />
            <FilterBox
              label="Ngành"
              value={department?.name}
              onPress={() => setActiveFilter('department')}
            />
          </View>
        </View>

        {loadError ? (
          <TouchableOpacity style={styles.errorBanner} onPress={loadSummary}>
            <Ionicons name="warning-outline" size={16} color="#ad6800" />
            <Text style={styles.errorBannerText}>{loadError}</Text>
          </TouchableOpacity>
        ) : null}

        {loadingRows ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#214D8A" />
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(item) => item.studentId}
            renderItem={renderRow}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Ionicons name="people-outline" size={52} color="#ccc" />
                <Text style={styles.emptyText}>
                  Không có sinh viên nào khớp bộ lọc
                </Text>
              </View>
            }
          />
        )}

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
                  {invalid.length} dòng ngoài khoảng 0–100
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

      {/* Bảng điểm chi tiết từng môn */}
      <Modal
        visible={!!detail}
        transparent
        animationType="slide"
        onRequestClose={() => setDetail(null)}
      >
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />

            <Text style={styles.sheetTitle}>{detail?.fullName}</Text>
            <Text style={styles.sheetSubtitle}>
              {detail?.studentCode} · {detail?.class} · {semester}
            </Text>

            <View style={styles.transcriptHeader}>
              <Text style={styles.thName}>Môn học</Text>
              <Text style={styles.thNarrow}>TC</Text>
              <Text style={styles.thNarrow}>TK</Text>
              <Text style={styles.thNarrow}>Hệ 4</Text>
              <Text style={styles.thNarrow}>Chữ</Text>
            </View>

            <ScrollView style={{ maxHeight: 320 }}>
              {(detail?.courses || []).map((c, i) => (
                <View key={`${c.courseCode}-${i}`} style={styles.transcriptRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tcName} numberOfLines={2}>
                      {c.courseName || 'Môn học'}
                    </Text>
                    <Text style={styles.tcCode}>{c.courseCode}</Text>
                  </View>
                  <Text style={styles.tdNarrow}>{c.credits || '—'}</Text>
                  <Text style={styles.tdNarrow}>{formatVN(c.score10, 1)}</Text>
                  <Text style={styles.tdNarrow}>{formatVN(c.point4, 2)}</Text>
                  <Text style={[styles.tdNarrow, styles.tdLetter]}>
                    {c.score10 != null ? toLetter(c.score10) : '—'}
                  </Text>
                </View>
              ))}

              {(detail?.courses || []).length === 0 && (
                <Text style={styles.emptyText}>
                  Chưa có điểm môn nào trong học kỳ này
                </Text>
              )}
            </ScrollView>

            <View style={styles.sheetSummary}>
              <Text style={styles.sheetSummaryLine}>
                Điểm trung bình học kỳ hệ 10:{' '}
                <Text style={styles.bold}>{formatVN(detail?.gpa10 ?? null)}</Text>
                {'   '}hệ 4:{' '}
                <Text style={styles.bold}>{formatVN(detail?.gpa4 ?? null)}</Text>
              </Text>
              <Text style={styles.sheetSummaryLine}>
                Tổng tín chỉ đạt:{' '}
                <Text style={styles.bold}>{detail?.earnedCredits ?? 0}</Text>
                {'   '}Tín chỉ nợ:{' '}
                <Text style={styles.bold}>{detail?.debtCredits ?? 0}</Text>
              </Text>
              <Text style={styles.sheetSummaryLine}>
                Xếp loại học lực:{' '}
                <Text
                  style={[
                    styles.bold,
                    { color: academicRank(detail?.gpa4 ?? null).color },
                  ]}
                >
                  {academicRank(detail?.gpa4 ?? null).label}
                </Text>
              </Text>
              <Text style={styles.sheetSummaryLine}>
                Điểm rèn luyện học kỳ:{' '}
                <Text style={styles.bold}>{detail?.conduct || '—'}</Text>
                {'   '}Xếp loại rèn luyện:{' '}
                <Text style={styles.bold}>
                  {
                    conductRank(
                      detail?.conduct && detail.conduct.trim() !== ''
                        ? Number(detail.conduct.replace(',', '.'))
                        : null
                    ).label
                  }
                </Text>
              </Text>
            </View>

            {/* Danh hiệu cuối kỳ */}
            {(() => {
              const num =
                detail?.conduct && detail.conduct.trim() !== ''
                  ? Number(detail.conduct.replace(',', '.'))
                  : null;
              const ov = overallRank(detail?.gpa4 ?? null, num);
              return (
                <View
                  style={[
                    styles.sheetOverall,
                    { backgroundColor: `${ov.color}14`, borderColor: ov.color },
                  ]}
                >
                  <Text style={styles.sheetOverallLabel}>XẾP LOẠI CUỐI KỲ</Text>
                  <Text style={[styles.sheetOverallValue, { color: ov.color }]}>
                    {ov.label}
                  </Text>
                  <Text style={styles.sheetOverallNote}>
                    {ov.reason ||
                      'Lấy bậc thấp hơn giữa học lực và rèn luyện'}
                  </Text>
                </View>
              );
            })()}

            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setDetail(null)}>
              <Text style={styles.modalCloseText}>Đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}