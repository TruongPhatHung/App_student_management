// app/admin/schedule.tsx
//
// Màn quản lý lịch học của admin. Phần lớn nội dung đã tách sang:
//   hooks/useScheduleData.ts             — tải dữ liệu
//   components/schedule/*                — thẻ lịch, bộ lọc, form, modal GV
//   constants/recurrence.ts              — sinh ngày lặp
// File này chỉ còn ghép chúng lại và xử lý lưu / xoá.

import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_schedule';
import AppHeader from '../../components/AppHeader';
import LecturerPickerModal from '../../components/schedule/LecturerPickerModal';
import ScheduleCard from '../../components/schedule/ScheduleCard';
import ScheduleFilterBar from '../../components/schedule/ScheduleFilterBar';
import ScheduleFormModal from '../../components/schedule/ScheduleFormModal';
import { API_URL } from '../../config/api';
import { getPeriod, periodsFromSession, sessionOfRange } from '../../constants/periods';
import {
    addWeeks,
    generateDates,
    parseLocalDate,
    toDateString,
} from '../../constants/recurrence';
import { currentSemester, mergeSemesters } from '../../constants/semesters';
import { requestJSON, useScheduleData } from '../../hooks/useScheduleData';
import type { Filters, Schedule, ScheduleForm } from '../../types/schedule';
import { confirmAction, notify } from '../../utils/confirm';

const makeInitialForm = (): ScheduleForm => ({
    courseId: '',
    lecturerId: '',
    room: '',
    type: 'theory',
    specificDate: new Date(),
    startPeriod: 1,
    endPeriod: 3,
    targetGroup: 'all',
    targetClass: '',
    semester: currentSemester(),
    selectedStudents: [],
    repeatMode: 'none',
    repeatWeekdays: [],
    repeatUntil: addWeeks(new Date(), 4),
});

export default function ScheduleManagement() {
    const { data, loading, refreshing, loadError, token, fetchAll, onRefresh, applyFilterScope } =
        useScheduleData();

    const [filters, setFilters] = useState<Filters>({
        facultyId: '',
        departmentId: '',
        class: '',
    });
    const [expandedClasses, setExpandedClasses] = useState<string[]>([]);

    const [form, setForm] = useState<ScheduleForm>(makeInitialForm);
    const [modal, setModal] = useState<{ visible: boolean; editingId: string | null }>({
        visible: false,
        editingId: null,
    });
    const [lecturerModal, setLecturerModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // ---------- Lọc khoa / ngành / lớp ----------

    useEffect(() => {
        const { filteredDepartments, classOptions } = applyFilterScope(
            filters.facultyId,
            filters.departmentId
        );

        setFilters((prev) => ({
            ...prev,
            departmentId: filteredDepartments.some((d) => d._id === prev.departmentId)
                ? prev.departmentId
                : '',
            class: classOptions.includes(prev.class) ? prev.class : '',
        }));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters.facultyId, filters.departmentId, data.departments, data.students]);

    // ---------- Dữ liệu dẫn xuất ----------

    const allSemesters = useMemo(
        () => mergeSemesters(data.schedules.map((s) => s.semester)),
        [data.schedules]
    );

    const studentsInFormClass = useMemo(
        () => data.students.filter((s) => s.class === form.targetClass),
        [data.students, form.targetClass]
    );

    const selectedLecturer = useMemo(
        () => data.lecturers.find((l) => l._id === form.lecturerId) || null,
        [data.lecturers, form.lecturerId]
    );

    /** Danh sách ngày sẽ tạo. Tính lại mỗi khi đổi kiểu lặp, thứ, hoặc ngày. */
    const dates = useMemo(
        () =>
            generateDates({
                mode: form.repeatMode,
                weekdays: form.repeatWeekdays,
                startDate: form.specificDate,
                endDate: form.repeatUntil,
            }),
        [form.repeatMode, form.repeatWeekdays, form.specificDate, form.repeatUntil]
    );

    const visibleClasses = filters.class ? [filters.class] : data.classOptions;

    // ---------- Mở form ----------

    const openCreate = async () => {
        if (!filters.class) {
            await notify('Chưa chọn lớp', 'Chọn lớp ở bộ lọc phía trên trước khi thêm lịch.');
            return;
        }
        setForm({ ...makeInitialForm(), targetClass: filters.class });
        setModal({ visible: true, editingId: null });
    };

    const openEdit = (schedule: Schedule) => {
        const courseId =
            typeof schedule.courseId === 'object' ? schedule.courseId._id : String(schedule.courseId);

        const studentIds = Array.isArray(schedule.studentIds)
            ? schedule.studentIds.map((st: any) =>
                  typeof st === 'object' && st !== null ? String(st._id || st.id) : String(st)
              )
            : [];

        // Bản ghi cũ chưa có tiết thì suy từ ca
        const fallback = periodsFromSession(schedule.session) || { from: 1, to: 3 };
        const startPeriod = schedule.startPeriod ?? fallback.from;
        const endPeriod = schedule.endPeriod ?? fallback.to;

        setForm({
            ...makeInitialForm(),
            courseId,
            lecturerId: schedule.lecturerId
                ? typeof schedule.lecturerId === 'object'
                    ? schedule.lecturerId._id
                    : String(schedule.lecturerId)
                : '',
            room: schedule.room,
            type: schedule.type,
            specificDate: parseLocalDate(schedule.specificDate),
            startPeriod,
            endPeriod: endPeriod < startPeriod ? startPeriod : endPeriod,
            targetGroup: schedule.targetGroup,
            targetClass: schedule.targetClass,
            // Giữ nguyên học kỳ của bản ghi, không ép về mặc định
            semester: schedule.semester || currentSemester(),
            selectedStudents: studentIds,
        });

        setModal({ visible: true, editingId: schedule._id });
    };

    // ---------- Lưu ----------

    const handleSubmit = async () => {
        if (submitting) return;

        if (!form.targetClass) {
            return notify('Thiếu lớp học', 'Không xác định được lớp áp dụng cho lịch này.');
        }
        if (!form.courseId) return notify('Thiếu môn học', 'Chọn môn học cho buổi này.');
        if (!form.room.trim()) return notify('Thiếu phòng học', 'Nhập phòng học cho buổi này.');
        if (form.endPeriod < form.startPeriod) {
            return notify('Khoảng tiết không hợp lệ', 'Tiết kết thúc phải từ tiết bắt đầu trở đi.');
        }
        if (
            form.type === 'practice' &&
            form.targetGroup !== 'all' &&
            form.selectedStudents.length === 0
        ) {
            return notify('Chưa chọn sinh viên', 'Chọn ít nhất một sinh viên cho nhóm thực hành.');
        }

        const startInfo = getPeriod(form.startPeriod);
        const endInfo = getPeriod(form.endPeriod);
        if (!startInfo || !endInfo) {
            return notify('Tiết không hợp lệ', 'Chọn lại tiết bắt đầu và tiết kết thúc.');
        }

        const isBulk = !modal.editingId && form.repeatMode !== 'none';
        if (isBulk && dates.length === 0) {
            return notify(
                'Không có buổi nào',
                'Khoảng lặp hiện không sinh ra buổi nào. Xem lại thứ và ngày kết thúc.'
            );
        }

        // Phần dùng chung cho cả tạo một buổi lẫn tạo hàng loạt
        const common = {
            courseId: form.courseId,
            lecturerId: form.lecturerId || null,
            room: form.room.trim(),
            startPeriod: form.startPeriod,
            endPeriod: form.endPeriod,
            startTime: startInfo.start,
            endTime: endInfo.end,
            session: sessionOfRange(form.startPeriod, form.endPeriod) || startInfo.session,
            semester: form.semester,
            type: form.type,
            targetClass: form.targetClass,
            targetGroup: form.type === 'practice' ? form.targetGroup : 'all',
            studentIds:
                form.type === 'practice' && form.targetGroup !== 'all' ? form.selectedStudents : [],
        };

        const url = isBulk
            ? `${API_URL}/schedules/bulk`
            : modal.editingId
              ? `${API_URL}/schedules/${modal.editingId}`
              : `${API_URL}/schedules`;

        const body = isBulk
            ? { ...common, dates, skipConflicts: true }
            : { ...common, specificDate: toDateString(form.specificDate) };

        setSubmitting(true);
        try {
            const result = await requestJSON(
                url,
                {
                    method: modal.editingId ? 'PUT' : 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify(body),
                },
                'Lưu lịch học'
            );

            if (result.success) {
                const savedClass = form.targetClass;
                setModal({ visible: false, editingId: null });
                setForm({ ...makeInitialForm(), targetClass: filters.class });

                // Tạo hàng loạt thì báo rõ buổi nào bị bỏ qua và vì sao
                let msg = result.message || 'Đã lưu lịch học.';
                if (Array.isArray(result.skipped) && result.skipped.length > 0) {
                    const lines = result.skipped
                        .slice(0, 5)
                        .map((s: any) => `• ${s.date}: ${s.reasons[0]}`)
                        .join('\n');
                    const more =
                        result.skipped.length > 5
                            ? `\n… và ${result.skipped.length - 5} buổi nữa`
                            : '';
                    msg += `\n\nBuổi bị bỏ qua:\n${lines}${more}`;
                }

                await notify('Đã lưu', msg);
                await fetchAll();
                setExpandedClasses((prev) =>
                    prev.includes(savedClass) ? prev : [...prev, savedClass]
                );
            } else {
                let errorMsg = result.message || 'Không lưu được lịch học.';
                const detail = result.conflicts || result.skipped;
                if (Array.isArray(detail) && detail.length > 0) {
                    const lines = detail
                        .slice(0, 5)
                        .map((d: any) =>
                            typeof d === 'string' ? `• ${d}` : `• ${d.date}: ${d.reasons?.[0] || ''}`
                        )
                        .join('\n');
                    errorMsg += `\n\nChi tiết:\n${lines}`;
                }
                await notify('Không lưu được', errorMsg);
            }
        } catch (e: any) {
            await notify(
                e.message === 'UNAUTHORIZED' ? 'Phiên đăng nhập hết hạn' : 'Lỗi',
                e.message === 'UNAUTHORIZED'
                    ? 'Vui lòng đăng nhập lại.'
                    : e.message || 'Không kết nối được máy chủ.'
            );
        } finally {
            setSubmitting(false);
        }
    };

    // ---------- Xoá ----------

    const handleDelete = async (id: string) => {
        const ok = await confirmAction(
            'Xoá lịch học',
            'Lịch học này sẽ bị xoá vĩnh viễn. Tiếp tục?',
            'Xoá'
        );
        if (!ok) return;

        try {
            const result = await requestJSON(
                `${API_URL}/schedules/${id}`,
                { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } },
                'Xoá lịch học'
            );
            if (result.success) {
                await fetchAll();
            } else {
                await notify('Không xoá được', result.message || 'Máy chủ từ chối yêu cầu xoá.');
            }
        } catch (e: any) {
            await notify('Lỗi', e.message || 'Không kết nối được máy chủ.');
        }
    };

    // ---------- Render ----------

    const formatDateVN = (dateString: string) => {
        const d = parseLocalDate(dateString);
        const days = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        return `${days[d.getDay()]}, ngày ${dd} tháng ${mm} năm ${d.getFullYear()}`;
    };

    const renderClass = ({ item: className }: { item: string }) => {
        const isExpanded = expandedClasses.includes(className);
        const classSchedules = data.schedules.filter((s) => s.targetClass === className);

        const byDate: Record<string, Schedule[]> = {};
        classSchedules.forEach((s) => {
            (byDate[s.specificDate] ||= []).push(s);
        });

        return (
            <View style={styles.accordionCard}>
                <TouchableOpacity
                    style={styles.accordionHeader}
                    onPress={() =>
                        setExpandedClasses((prev) =>
                            prev.includes(className)
                                ? prev.filter((c) => c !== className)
                                : [...prev, className]
                        )
                    }
                >
                    <Text style={styles.accordionTitle}>Lớp: {className}</Text>
                    <View style={styles.accordionRight}>
                        <Text style={styles.accordionSubText}>{classSchedules.length} lịch học</Text>
                        <Ionicons
                            name={isExpanded ? 'chevron-up' : 'chevron-down'}
                            size={20}
                            color="#1890ff"
                        />
                    </View>
                </TouchableOpacity>

                {isExpanded && (
                    <View style={styles.accordionBody}>
                        {classSchedules.length === 0 ? (
                            <Text style={styles.emptyText}>
                                Lớp này chưa có lịch học. Bấm dấu + ở trên để thêm.
                            </Text>
                        ) : (
                            Object.keys(byDate)
                                .sort()
                                .map((dateString) => (
                                    <View key={dateString} style={{ marginBottom: 16 }}>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                marginBottom: 8,
                                                paddingLeft: 4,
                                            }}
                                        >
                                            <Ionicons
                                                name="calendar"
                                                size={18}
                                                color="#d9534f"
                                                style={{ marginRight: 6 }}
                                            />
                                            <Text
                                                style={{
                                                    fontWeight: 'bold',
                                                    color: '#d9534f',
                                                    fontSize: 16,
                                                }}
                                            >
                                                {formatDateVN(dateString)}
                                            </Text>
                                        </View>

                                        {byDate[dateString].map((s) => (
                                            <ScheduleCard
                                                key={s._id}
                                                schedule={s}
                                                lecturers={data.lecturers}
                                                onEdit={openEdit}
                                                onDelete={handleDelete}
                                            />
                                        ))}
                                    </View>
                                ))
                        )}
                    </View>
                )}
            </View>
        );
    };

    return (
          <SafeAreaView style={styles.safeContainer} edges={['top', 'right']}> 
        <View style={styles.container}>
            <AppHeader
                title="Quản lý lịch học"
                backFallback="/admin/dashboard"
                actions={[{ icon: 'add-circle', onPress: openCreate }]}
            />

            <View style={{ paddingHorizontal: 16 }}>
                <ScheduleFilterBar
                    filters={filters}
                    faculties={data.faculties}
                    departments={data.filteredDepartments}
                    classOptions={data.classOptions}
                    onChange={(key, value) => setFilters((prev) => ({ ...prev, [key]: value }))}
                />
            </View>

            {loadError && (
                <View
                    style={{
                        marginHorizontal: 16,
                        marginBottom: 8,
                        padding: 10,
                        backgroundColor: '#fff2e8',
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor: '#ffbb96',
                    }}
                >
                    <Text style={{ color: '#d4380d', fontSize: 13 }}>{loadError}</Text>
                </View>
            )}

            {loading ? (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <ActivityIndicator size="large" color="#1890ff" />
                    <Text style={{ marginTop: 12, color: '#888' }}>Đang tải dữ liệu...</Text>
                </View>
            ) : (
                <FlatList
                    data={visibleClasses}
                    keyExtractor={(item) => item}
                    renderItem={renderClass}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    }
                    contentContainerStyle={[
                        styles.listContent,
                        visibleClasses.length === 0 && { flexGrow: 1 },
                    ]}
                    ListEmptyComponent={
                        <View
                            style={{
                                alignItems: 'center',
                                justifyContent: 'center',
                                paddingVertical: 60,
                                paddingHorizontal: 24,
                            }}
                        >
                            <Ionicons name="school-outline" size={56} color="#d9d9d9" />
                            <Text
                                style={{
                                    marginTop: 12,
                                    color: '#888',
                                    textAlign: 'center',
                                    lineHeight: 20,
                                }}
                            >
                                Chưa có lớp nào khớp bộ lọc.{'\n'}Chọn khoa và ngành khác, hoặc thêm
                                sinh viên vào lớp trước.
                            </Text>
                        </View>
                    }
                />
            )}

            <ScheduleFormModal
                visible={modal.visible}
                editingId={modal.editingId}
                form={form}
                setForm={setForm}
                courses={data.courses}
                semesters={allSemesters}
                studentsInClass={studentsInFormClass}
                selectedLecturer={selectedLecturer}
                dates={dates}
                submitting={submitting}
                onOpenLecturerPicker={() => setLecturerModal(true)}
                onSubmit={handleSubmit}
                onClose={() => setModal({ visible: false, editingId: null })}
            />

            {/* Modal chọn giảng viên phải nằm SAU modal form để hiện lên trên (iOS) */}
            <LecturerPickerModal
                visible={lecturerModal}
                lecturers={data.lecturers}
                currentId={form.lecturerId}
                onSelect={(id) => setForm((prev) => ({ ...prev, lecturerId: id }))}
                onClose={() => setLecturerModal(false)}
            />
        </View>
        </SafeAreaView>
    );
}