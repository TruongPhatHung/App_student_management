// components/schedule/ScheduleCard.tsx
//
// Thẻ hiển thị một buổi học trong danh sách của admin.

import { Ionicons } from '@expo/vector-icons';
import { Text, TouchableOpacity, View } from 'react-native';
import { styles } from '../../a_styles/style_schedule';
import { formatPeriodRange } from '../../constants/periods';
import type { Lecturer, Schedule } from '../../types/schedule';

const TYPE_META: Record<string, { label: string; color: string }> = {
    theory: { label: 'Lý thuyết', color: '#1890ff' },
    practice: { label: 'Thực hành', color: '#52c41a' },
    exam: { label: 'Thi cuối kỳ', color: '#ff4d4f' },
};

const GROUP_LABEL: Record<string, string> = {
    all: 'Cả lớp',
    group1: 'Nhóm 1',
    group2: 'Nhóm 2',
};

interface Props {
    schedule: Schedule;
    /** Danh sách giảng viên đã tải sẵn, để tra tên khi backend chưa populate */
    lecturers: Lecturer[];
    onEdit: (s: Schedule) => void;
    onDelete: (id: string) => void;
}

export default function ScheduleCard({ schedule, lecturers, onEdit, onDelete }: Props) {
    // Bản ghi đã migration thì hiện tiết; bản ghi cũ hiện giờ theo ca và đánh dấu
    const hasPeriods = schedule.startPeriod != null && schedule.endPeriod != null;
    const timeLabel = hasPeriods
        ? formatPeriodRange(schedule.startPeriod, schedule.endPeriod)
        : `Ca cũ (${schedule.startTime || '?'} - ${schedule.endTime || '?'}) — chưa chuyển sang tiết`;

    // Backend có populate hay không đều hiện đúng: object thì đọc thẳng,
    // chuỗi id thì tra trong danh sách đã tải sẵn.
    const lecturerName = (() => {
        const l = schedule.lecturerId;
        if (!l) return 'Chưa phân công';
        if (typeof l === 'object') {
            return `${l.degree ? l.degree + '. ' : ''}${l.fullName || 'Không rõ tên'}`;
        }
        const found = lecturers.find((x) => x._id === String(l));
        if (found) return `${found.degree ? found.degree + '. ' : ''}${found.fullName}`;
        return 'GV không còn trong hệ thống';
    })();

    const meta = TYPE_META[schedule.type] || TYPE_META.theory;
    const course = typeof schedule.courseId === 'object' ? schedule.courseId : null;

    return (
        <View style={styles.scheduleCard}>
            <View style={styles.cardHeader}>
                <Text style={styles.courseName}>
                    {course ? `${course.courseName} (${course.courseCode})` : 'Môn học đã bị xoá'}
                </Text>
                <View style={[styles.typeBadge, { backgroundColor: meta.color }]}>
                    <Text style={styles.typeText}>{meta.label}</Text>
                </View>
            </View>

            <View style={styles.cardBody}>
                <View style={styles.infoRow}>
                    <Ionicons name="time-outline" size={16} color="#666" />
                    <Text style={[styles.infoText, !hasPeriods && { color: '#fa8c16' }]}>
                        {timeLabel}
                    </Text>
                </View>

                <View style={styles.infoRow}>
                    <Ionicons name="location-outline" size={16} color="#666" />
                    <Text style={styles.infoText}>Phòng: {schedule.room}</Text>
                </View>

                <View style={styles.infoRow}>
                    <Ionicons name="person-outline" size={16} color="#666" />
                    <Text
                        style={[
                            styles.infoText,
                            lecturerName === 'Chưa phân công' && { color: '#fa8c16' },
                        ]}
                    >
                        GV: {lecturerName}
                    </Text>
                </View>

                {schedule.type === 'practice' && (
                    <View style={styles.infoRow}>
                        <Ionicons name="people-outline" size={16} color="#666" />
                        <Text style={[styles.infoText, { color: '#f39c12' }]}>
                            Nhóm học: {GROUP_LABEL[schedule.targetGroup] || schedule.targetGroup}
                        </Text>
                    </View>
                )}
            </View>

            <View style={styles.cardFooter}>
                <Text style={styles.semesterText}>Học kỳ: {schedule.semester}</Text>
                <View style={styles.cardActions}>
                    <TouchableOpacity style={styles.editButton} onPress={() => onEdit(schedule)}>
                        <Ionicons name="create-outline" size={18} color="#1890ff" />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => onDelete(schedule._id)}
                    >
                        <Ionicons name="trash-outline" size={18} color="#ff4d4f" />
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
}