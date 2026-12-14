// app/tabs/CurriculumStudentScreen.tsx — Chương trình học của sinh viên
//
// Gọi /curriculum/my-progress: máy chủ lấy khung của ĐÚNG ngành sinh viên
// rồi đối chiếu với bảng điểm của chính họ. Bản cũ gọi /curriculum trần và
// đọc cờ `status` dùng chung cả trường, nên mọi sinh viên đều thấy tiến độ
// giống hệt nhau.

import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { styles } from '../../a_styles/style_curriculum_student';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../../components/AppHeader';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';

// ===================== Kiểu dữ liệu =====================

type CourseStatus = 'completed' | 'in_progress' | 'failed' | 'not_started';

interface ProgressItem {
  _id: string;
  courseCode: string;
  courseName: string;
  credits: number;
  semester: string;
  academicYear: string;
  programName?: string;
  notes?: string;
  status: CourseStatus;
  score10: number | null;
  gradeSemester: string | null;
}

interface Summary {
  totalCourses: number;
  totalCredits: number;
  earnedCredits: number;
  inProgressCredits: number;
  remainingCredits: number;
  completionRate: number;
}

// ===================== Cấu hình hiển thị =====================

const STATUS_UI: Record<CourseStatus, { label: string; color: string; bg: string; icon: any }> = {
  completed: {
    label: 'Đã qua',
    color: '#237804',
    bg: '#f6ffed',
    icon: 'checkmark-circle',
  },
  in_progress: {
    label: 'Đang học',
    color: '#d46b08',
    bg: '#fff7e6',
    icon: 'time',
  },
  failed: {
    label: 'Chưa đạt',
    color: '#a8071a',
    bg: '#fff1f0',
    icon: 'close-circle',
  },
  not_started: {
    label: 'Chưa học',
    color: '#8a94a6',
    bg: '#f2f4f8',
    icon: 'ellipse-outline',
  },
};

/** Hiện điểm kiểu Việt Nam: 8,5 thay vì 8.5 */
const formatVN = (v: number | null): string =>
  v === null || Number.isNaN(v) ? '—' : v.toFixed(1).replace('.', ',');

const EMPTY_SUMMARY: Summary = {
  totalCourses: 0,
  totalCredits: 0,
  earnedCredits: 0,
  inProgressCredits: 0,
  remainingCredits: 0,
  completionRate: 0,
};

// ===================== Màn hình =====================

export default function CurriculumStudentScreen() {
  const { token } = useAuth();

  const [items, setItems] = useState<ProgressItem[]>([]);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Mở được nhiều học kỳ cùng lúc
  const [expanded, setExpanded] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/curriculum/my-progress`, {
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (data.success) {
        setItems(Array.isArray(data.data) ? data.data : []);
        setSummary(data.summary || EMPTY_SUMMARY);
        setError('');
      } else {
        setError(data.message || 'Không tải được chương trình học');
      }
    } catch (e) {
      setError('Không kết nối được máy chủ');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  // ---------- Gom theo học kỳ ----------

  const groups = useMemo(() => {
    const map = new Map<string, ProgressItem[]>();
    for (const it of items) {
      const key = `${it.academicYear || '?'} · ${it.semester || '?'}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(it);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  // Mở sẵn học kỳ đang học dở — sinh viên vào là thấy ngay môn của mình
  useEffect(() => {
    if (expanded.length > 0 || groups.length === 0) return;
    const current = groups.find(([, list]) => list.some((i) => i.status === 'in_progress'));
    setExpanded([current ? current[0] : groups[0][0]]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups]);

  const toggle = (key: string) =>
    setExpanded((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );

  const expandAll = () =>
    setExpanded(expanded.length === groups.length ? [] : groups.map(([k]) => k));

  // ---------- Render ----------

  if (loading) {
    return (
      <SafeAreaView style={styles.safeContainer} edges={['top']}>
        <AppHeader title="Chương trình học" backFallback="/tabs/AllFeaturesScreen" />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#dee3e9" />
          <Text style={styles.loadingText}>Đang tải chương trình học...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top']}>
      <AppHeader title="Chương trình học" backFallback="/tabs/AllFeaturesScreen" />
      <View style={styles.container}>
        <ScrollView
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                load();
              }}
            />
          }
          contentContainerStyle={{ paddingBottom: 28 }}
          showsVerticalScrollIndicator={false}
        >
          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color="#a8071a" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* ===== Tiến độ ===== */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>{summary.totalCourses}</Text>
                <Text style={styles.summaryLabel}>Học phần</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>{summary.totalCredits}</Text>
                <Text style={styles.summaryLabel}>Tổng TC</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNumber, { color: '#237804' }]}>
                  {summary.earnedCredits}
                </Text>
                <Text style={styles.summaryLabel}>TC tích luỹ</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={[styles.summaryNumber, { color: '#d46b08' }]}>
                  {summary.remainingCredits}
                </Text>
                <Text style={styles.summaryLabel}>Còn lại</Text>
              </View>
            </View>

            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Tiến độ hoàn thành</Text>
              <Text style={styles.progressPercent}>{summary.completionRate}%</Text>
            </View>

            {/* Hai lớp: đã qua (xanh) + đang học (cam) chồng lên nhau */}
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFillPending,
                  {
                    width: `${Math.min(
                      summary.totalCredits > 0
                        ? ((summary.earnedCredits +
                          summary.inProgressCredits) /
                          summary.totalCredits) *
                        100
                        : 0,
                      100
                    )}%`,
                  },
                ]}
              />
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.min(summary.completionRate, 100)}%` },
                ]}
              />
            </View>

            {summary.inProgressCredits > 0 ? (
              <Text style={styles.progressNote}>
                Đang học {summary.inProgressCredits} TC — chưa tính vào tích luỹ
              </Text>
            ) : null}
          </View>

          {/* ===== Danh sách học kỳ ===== */}
          {groups.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="document-text-outline" size={56} color="#c3d0e4" />
              <Text style={styles.emptyText}>Chưa có dữ liệu học phần</Text>
              <Text style={styles.emptySubText}>
                Chương trình khung của ngành bạn đang được cập nhật
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.listHeader}>
                <Text style={styles.listTitle}>Lộ trình theo học kỳ</Text>
                <TouchableOpacity onPress={expandAll}>
                  <Text style={styles.expandAllText}>
                    {expanded.length === groups.length ? 'Thu gọn' : 'Mở tất cả'}
                  </Text>
                </TouchableOpacity>
              </View>

              {groups.map(([key, list]) => {
                const isOpen = expanded.includes(key);
                const credits = list.reduce((s, i) => s + (Number(i.credits) || 0), 0);
                const done = list.filter((i) => i.status === 'completed').length;
                const allDone = done === list.length;

                return (
                  <View key={key} style={styles.semesterCard}>
                    <TouchableOpacity
                      style={styles.semesterHeader}
                      onPress={() => toggle(key)}
                      activeOpacity={0.7}
                    >
                      <View
                        style={[
                          styles.semesterDot,
                          allDone && { backgroundColor: '#52c41a' },
                        ]}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.semesterTitle}>{key}</Text>
                        <Text style={styles.semesterStats}>
                          {list.length} HP · {credits} TC · đã qua {done}/
                          {list.length}
                        </Text>
                      </View>
                      <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={20}
                        color="#214D8A"
                      />
                    </TouchableOpacity>

                    {isOpen ? (
                      <View style={styles.semesterBody}>
                        {list.map((s) => {
                          const ui = STATUS_UI[s.status] || STATUS_UI.not_started;
                          return (
                            <View
                              key={s._id}
                              style={[
                                styles.subjectCard,
                                { borderLeftColor: ui.color },
                              ]}
                            >
                              <View style={styles.subjectTop}>
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={styles.subjectName}
                                    numberOfLines={2}
                                  >
                                    {s.courseName}
                                  </Text>
                                  <Text style={styles.subjectCode}>
                                    {s.courseCode} · {s.credits} TC
                                  </Text>
                                </View>

                                <View
                                  style={[
                                    styles.statusBadge,
                                    { backgroundColor: ui.bg },
                                  ]}
                                >
                                  <Ionicons
                                    name={ui.icon}
                                    size={12}
                                    color={ui.color}
                                  />
                                  <Text
                                    style={[
                                      styles.statusText,
                                      { color: ui.color },
                                    ]}
                                  >
                                    {ui.label}
                                  </Text>
                                </View>
                              </View>

                              {s.score10 !== null ? (
                                <View style={styles.scoreRow}>
                                  <Text style={styles.scoreLabel}>
                                    Điểm tổng kết
                                  </Text>
                                  <Text
                                    style={[
                                      styles.scoreValue,
                                      { color: ui.color },
                                    ]}
                                  >
                                    {formatVN(s.score10)}
                                  </Text>
                                  {s.gradeSemester ? (
                                    <Text style={styles.scoreMeta}>
                                      ({s.gradeSemester})
                                    </Text>
                                  ) : null}
                                </View>
                              ) : null}

                              {s.notes ? (
                                <Text
                                  style={styles.subjectNote}
                                  numberOfLines={2}
                                >
                                  {s.notes}
                                </Text>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}