// components/schedule/ScheduleFormModal.tsx
//
// Form tạo / sửa một lịch học. Nhận state từ màn cha để mọi thứ
// liên quan đến lịch chỉ nằm ở một chỗ.

import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { styles } from '../../a_styles/style_schedule';
import { PERIODS, formatPeriodRange, sessionOfRange } from '../../constants/periods';
import { parseLocalDate, toDateString, type RepeatMode } from '../../constants/recurrence';
import type { Course, Lecturer, ScheduleForm, Student } from '../../types/schedule';
import RecurrenceSection from './RecurrenceSection';

interface Props {
    visible: boolean;
    editingId: string | null;

    form: ScheduleForm;
    setForm: React.Dispatch<React.SetStateAction<ScheduleForm>>;

    courses: Course[];
    semesters: string[];
    /** Sinh viên thuộc đúng lớp đang chọn trong form */
    studentsInClass: Student[];
    selectedLecturer: Lecturer | null;

    /** Danh sách ngày lặp, màn cha tính sẵn */
    dates: string[];

    submitting: boolean;
    onOpenLecturerPicker: () => void;
    onSubmit: () => void;
    onClose: () => void;
}

export default function ScheduleFormModal({
    visible,
    editingId,
    form,
    setForm,
    courses,
    semesters,
    studentsInClass,
    selectedLecturer,
    dates,
    submitting,
    onOpenLecturerPicker,
    onSubmit,
    onClose,
}: Props) {
    const [showDatePicker, setShowDatePicker] = useState(false);

    const update = <K extends keyof ScheduleForm>(key: K, val: ScheduleForm[K]) =>
        setForm((prev) => ({ ...prev, [key]: val }));

    const toggleStudent = (studentId: string) => {
        const target = String(studentId);
        setForm((prev) => {
            const exists = prev.selectedStudents.some((id) => String(id) === target);
            return {
                ...prev,
                selectedStudents: exists
                    ? prev.selectedStudents.filter((id) => String(id) !== target)
                    : [...prev.selectedStudents, target],
            };
        });
    };

    // Lớp rỗng thì không tính là "đã chọn tất cả"
    const allSelected =
        studentsInClass.length > 0 && form.selectedStudents.length === studentsInClass.length;

    const isRepeating = !editingId && form.repeatMode !== 'none';
    const submitLabel = editingId
        ? 'Lưu lịch học'
        : isRepeating
            ? `Tạo ${dates.length} buổi học`
            : 'Tạo lịch học';

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>
                            {editingId
                                ? `Sửa lịch lớp ${form.targetClass}`
                                : `Thêm lịch cho lớp ${form.targetClass}`}
                        </Text>
                        <TouchableOpacity onPress={onClose}>
                            <Ionicons name="close" size={24} color="#333" />
                        </TouchableOpacity>
                    </View>

                    {/* Môn học */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Môn học *</Text>
                        <View style={styles.pickerContainer}>
                            <Picker
                                selectedValue={form.courseId}
                                onValueChange={(v) => update('courseId', String(v))}
                                style={styles.picker}
                            >
                                <Picker.Item label="Chọn môn học" value="" />
                                {courses.map((c) => (
                                    <Picker.Item
                                        key={c._id}
                                        label={`${c.courseName} - ${c.courseCode}`}
                                        value={c._id}
                                    />
                                ))}
                            </Picker>
                        </View>
                    </View>

                    {/* Giảng viên */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Giảng viên</Text>
                        <TouchableOpacity
                            style={[styles.input, { justifyContent: 'center', minHeight: 44 }]}
                            onPress={onOpenLecturerPicker}
                        >
                            <Text style={{ color: selectedLecturer ? '#333' : '#999' }}>
                                {selectedLecturer
                                    ? `${selectedLecturer.degree ? selectedLecturer.degree + '. ' : ''}${selectedLecturer.fullName}`
                                    : 'Chưa phân công — có thể để trống'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* Phòng học */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Phòng học *</Text>
                        <TextInput
                            style={styles.input}
                            value={form.room}
                            onChangeText={(v) => update('room', v)}
                            placeholder="Ví dụ: A2.01"
                            placeholderTextColor="#999"
                            autoCapitalize="characters"
                        />
                    </View>

                    {/* Ngày học + Học kỳ */}
                    <View style={styles.rowGroup}>
                        <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                            <Text style={styles.label}>
                                {isRepeating ? 'Buổi đầu tiên *' : 'Ngày học *'}
                            </Text>

                            {Platform.OS === 'web' ? (
                                <input
                                    type="date"
                                    value={toDateString(form.specificDate)}
                                    onChange={(e: any) => {
                                        if (e.target.value)
                                            update('specificDate', parseLocalDate(e.target.value));
                                    }}
                                    style={{
                                        height: 44,
                                        borderWidth: 1,
                                        borderStyle: 'solid',
                                        borderColor: '#d9d9d9',
                                        borderRadius: 8,
                                        paddingLeft: 12,
                                        paddingRight: 12,
                                        fontSize: 15,
                                        backgroundColor: '#fafafa',
                                        width: '100%',
                                        boxSizing: 'border-box',
                                    }}
                                />
                            ) : (
                                <TouchableOpacity
                                    style={[styles.input, { justifyContent: 'center', minHeight: 44 }]}
                                    onPress={() => setShowDatePicker(true)}
                                >
                                    <Text>{form.specificDate.toLocaleDateString('vi-VN')}</Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                            <Text style={styles.label}>Học kỳ *</Text>
                            <View style={styles.pickerContainer}>
                                <Picker
                                    selectedValue={form.semester}
                                    onValueChange={(v) => update('semester', String(v))}
                                    style={styles.picker}
                                >
                                    {semesters.map((s) => (
                                        <Picker.Item key={s} label={s} value={s} />
                                    ))}
                                </Picker>
                            </View>
                        </View>
                    </View>

                    {/* iOS/Android date picker */}
                    {showDatePicker && Platform.OS !== 'web' && (
                        <View style={{ marginBottom: 12 }}>
                            <DateTimePicker
                                value={form.specificDate}
                                mode="date"
                                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                onChange={(event: any, picked?: Date) => {
                                    if (Platform.OS === 'android') {
                                        setShowDatePicker(false);
                                        if (event?.type === 'dismissed') return;
                                    }
                                    if (picked) update('specificDate', picked);
                                }}
                            />
                            {Platform.OS === 'ios' && (
                                <TouchableOpacity
                                    style={{ alignSelf: 'flex-end', padding: 8 }}
                                    onPress={() => setShowDatePicker(false)}
                                >
                                    <Text style={{ color: '#1890ff', fontWeight: 'bold' }}>Xong</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    )}

                    {/* Khoảng tiết */}
                    <View style={styles.rowGroup}>
                        <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                            <Text style={styles.label}>Từ tiết *</Text>
                            <View style={styles.pickerContainer}>
                                <Picker
                                    selectedValue={form.startPeriod}
                                    onValueChange={(v) => {
                                        // Picker trên web trả về CHUỖI — phải ép số,
                                        // nếu không getPeriod dùng === sẽ không khớp
                                        const n = Number(v);
                                        setForm((prev) => ({
                                            ...prev,
                                            startPeriod: n,
                                            endPeriod: prev.endPeriod < n ? n : prev.endPeriod,
                                        }));
                                    }}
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

                        <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                            <Text style={styles.label}>Đến tiết *</Text>
                            <View style={styles.pickerContainer}>
                                <Picker
                                    selectedValue={form.endPeriod}
                                    onValueChange={(v) => update('endPeriod', Number(v))}
                                    style={styles.picker}
                                >
                                    {PERIODS.filter((p) => p.period >= form.startPeriod).map((p) => (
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

                    <View style={{ marginTop: -8, marginBottom: 16 }}>
                        <Text style={{ color: '#1890ff', fontSize: 13, fontWeight: '600' }}>
                            {formatPeriodRange(form.startPeriod, form.endPeriod)}
                        </Text>
                        {sessionOfRange(form.startPeriod, form.endPeriod) === null && (
                            <Text style={{ color: '#fa8c16', fontSize: 12, marginTop: 4 }}>
                                Khoảng tiết này vắt qua giờ nghỉ giữa hai buổi.
                            </Text>
                        )}
                    </View>

                    {/* Loại lịch */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Loại lịch *</Text>
                        <View style={styles.pickerContainer}>
                            <Picker
                                selectedValue={form.type}
                                onValueChange={(v) => {
                                    // Đổi loại lịch thì bỏ hết lựa chọn nhóm / sinh viên cũ
                                    setForm((prev) => ({
                                        ...prev,
                                        type: String(v),
                                        targetGroup: 'all',
                                        selectedStudents: [],
                                    }));
                                }}
                                style={styles.picker}
                            >
                                <Picker.Item label="Lý thuyết" value="theory" />
                                <Picker.Item label="Thực hành" value="practice" />
                            </Picker>
                        </View>
                    </View>

                    {form.type === 'practice' && (
                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Chia nhóm thực hành *</Text>
                            <View style={styles.pickerContainer}>
                                <Picker
                                    selectedValue={form.targetGroup}
                                    onValueChange={(v) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            targetGroup: String(v),
                                            selectedStudents: [],
                                        }))
                                    }
                                    style={styles.picker}
                                >
                                    <Picker.Item label="Cả lớp" value="all" />
                                    <Picker.Item label="Nhóm 1" value="group1" />
                                    <Picker.Item label="Nhóm 2" value="group2" />
                                </Picker>
                            </View>
                        </View>
                    )}

                    {/* Chọn sinh viên cho nhóm thực hành */}
                    {form.type === 'practice' && form.targetGroup !== 'all' && (
                        <View style={styles.formGroup}>
                            <View
                                style={{
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: 8,
                                }}
                            >
                                <Text style={styles.label}>
                                    Sinh viên {form.targetGroup === 'group1' ? 'Nhóm 1' : 'Nhóm 2'} (
                                    {form.selectedStudents.length}) *
                                </Text>
                                <TouchableOpacity
                                    disabled={studentsInClass.length === 0}
                                    onPress={() =>
                                        update(
                                            'selectedStudents',
                                            allSelected
                                                ? []
                                                : studentsInClass.map((s) => String(s._id))
                                        )
                                    }
                                >
                                    <Text
                                        style={{
                                            color: studentsInClass.length === 0 ? '#ccc' : '#1890ff',
                                            fontWeight: 'bold',
                                        }}
                                    >
                                        {allSelected ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View
                                style={{
                                    maxHeight: 250,
                                    borderWidth: 1,
                                    borderColor: '#d9d9d9',
                                    borderRadius: 8,
                                    padding: 8,
                                    backgroundColor: '#fafafa',
                                }}
                            >
                                <ScrollView nestedScrollEnabled>
                                    {studentsInClass.length === 0 ? (
                                        <Text
                                            style={{
                                                color: '#999',
                                                fontStyle: 'italic',
                                                textAlign: 'center',
                                                padding: 10,
                                            }}
                                        >
                                            Lớp {form.targetClass} chưa có sinh viên nào.
                                        </Text>
                                    ) : (
                                        studentsInClass.map((student) => {
                                            const id = String(student._id);
                                            const picked = form.selectedStudents.some(
                                                (x) => String(x) === id
                                            );
                                            return (
                                                <TouchableOpacity
                                                    key={student._id}
                                                    style={{
                                                        flexDirection: 'row',
                                                        alignItems: 'center',
                                                        paddingVertical: 10,
                                                        borderBottomWidth: 1,
                                                        borderBottomColor: '#f0f0f0',
                                                    }}
                                                    onPress={() => toggleStudent(student._id)}
                                                >
                                                    <Ionicons
                                                        name={picked ? 'checkbox' : 'square-outline'}
                                                        size={24}
                                                        color={picked ? '#1890ff' : '#ccc'}
                                                    />
                                                    <Text
                                                        style={{
                                                            marginLeft: 12,
                                                            fontSize: 15,
                                                            color: '#333',
                                                        }}
                                                    >
                                                        {student.studentId} - {student.fullName}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })
                                    )}
                                </ScrollView>
                            </View>
                        </View>
                    )}

                    {/* Lặp buổi học — chỉ khi TẠO MỚI.
                        Sửa một buổi mà lặp ra nhiều buổi thì rối, không cho. */}
                    {!editingId && (
                        <RecurrenceSection
                            mode={form.repeatMode}
                            weekdays={form.repeatWeekdays}
                            startDate={form.specificDate}
                            until={form.repeatUntil}
                            dates={dates}
                            onChangeMode={(m: RepeatMode) => update('repeatMode', m)}
                            onChangeWeekdays={(d) => update('repeatWeekdays', d)}
                            onChangeUntil={(d) => update('repeatUntil', d)}
                        />
                    )}

                    <TouchableOpacity
                        style={[
                            styles.button,
                            styles.submitButton,
                            { marginTop: 20, marginLeft: 0, flex: 0, minHeight: 48 },
                            submitting && { opacity: 0.6 },
                        ]}
                        onPress={onSubmit}
                        disabled={submitting}
                    >
                        {submitting ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={[styles.buttonText, styles.submitButtonText]}>
                                {submitLabel}
                            </Text>
                        )}
                    </TouchableOpacity>

                    <View style={{ height: 24 }} />
                </ScrollView>
            </View>
        </Modal>
    );
}