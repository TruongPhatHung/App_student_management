// components/schedule/RecurrenceSection.tsx
//
// Phần "lặp buổi học" trong form tạo lịch: chọn kiểu lặp, chọn thứ,
// chọn ngày kết thúc, và xem trước danh sách buổi sẽ được tạo.
//
// Component này chỉ hiển thị và báo thay đổi lên trên. Việc tính ra
// danh sách ngày nằm ở constants/recurrence.ts để còn kiểm thử được.

import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { styles } from '../../a_styles/style_schedule';
import {
    MAX_BULK_DATES,
    QUICK_RANGES,
    REPEAT_LABELS,
    WEEKDAY_LABELS,
    addWeeks,
    describeRecurrence,
    parseLocalDate,
    toDateString,
    type RepeatMode,
} from '../../constants/recurrence';

interface Props {
    mode: RepeatMode;
    weekdays: number[];
    startDate: Date;
    until: Date;
    /** Danh sách ngày đã tính sẵn ở màn cha, dùng để xem trước */
    dates: string[];

    onChangeMode: (m: RepeatMode) => void;
    onChangeWeekdays: (days: number[]) => void;
    onChangeUntil: (d: Date) => void;
}

const MODES: RepeatMode[] = ['none', 'weekly', 'biweekly'];

const shortDate = (s: string) => {
    const d = parseLocalDate(s);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default function RecurrenceSection({
    mode,
    weekdays,
    startDate,
    until,
    dates,
    onChangeMode,
    onChangeWeekdays,
    onChangeUntil,
}: Props) {
    const [showPicker, setShowPicker] = useState(false);

    const toggleWeekday = (d: number) => {
        onChangeWeekdays(
            weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d].sort()
        );
    };

    const repeating = mode !== 'none';
    const tooMany = dates.length >= MAX_BULK_DATES;

    return (
        <View style={styles.formGroup}>
            <Text style={styles.label}>Lặp buổi học</Text>

            {/* Kiểu lặp */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {MODES.map((m) => {
                    const active = mode === m;
                    return (
                        <TouchableOpacity
                            key={m}
                            style={[styles.dayButton, active && styles.dayButtonSelected]}
                            onPress={() => onChangeMode(m)}
                        >
                            <Text
                                style={[styles.dayButtonText, active && styles.dayButtonTextSelected]}
                            >
                                {REPEAT_LABELS[m]}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            {repeating && (
                <>
                    {/* Chọn thứ trong tuần */}
                    <Text style={styles.filterLabel}>
                        Các thứ trong tuần (bỏ trống = theo thứ của ngày bắt đầu)
                    </Text>
                    <View style={styles.dayPickerContainer}>
                        {WEEKDAY_LABELS.map((label, index) => {
                            const active = weekdays.includes(index);
                            return (
                                <TouchableOpacity
                                    key={label}
                                    style={[
                                        styles.dayButton,
                                        { paddingHorizontal: 12 },
                                        active && styles.dayButtonSelected,
                                    ]}
                                    onPress={() => toggleWeekday(index)}
                                >
                                    <Text
                                        style={[
                                            styles.dayButtonText,
                                            active && styles.dayButtonTextSelected,
                                        ]}
                                    >
                                        {label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>

                    {/* Mốc kết thúc bấm nhanh */}
                    <Text style={[styles.filterLabel, { marginTop: 10 }]}>Lặp đến</Text>
                    <View style={styles.dayPickerContainer}>
                        {QUICK_RANGES.map((q) => (
                            <TouchableOpacity
                                key={q.label}
                                style={styles.dayButton}
                                onPress={() => onChangeUntil(addWeeks(startDate, q.weeks))}
                            >
                                <Text style={styles.dayButtonText}>{q.label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* Ngày kết thúc cụ thể */}
                    <View style={{ marginTop: 8 }}>
                        {Platform.OS === 'web' ? (
                            // DateTimePicker không hỗ trợ web — dùng input gốc
                            <input
                                type="date"
                                value={toDateString(until)}
                                min={toDateString(startDate)}
                                onChange={(e: any) => {
                                    if (e.target.value) onChangeUntil(parseLocalDate(e.target.value));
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
                            <>
                                <TouchableOpacity
                                    style={[styles.input, { justifyContent: 'center', minHeight: 44 }]}
                                    onPress={() => setShowPicker(true)}
                                >
                                    <Text>Kết thúc: {until.toLocaleDateString('vi-VN')}</Text>
                                </TouchableOpacity>

                                {showPicker && (
                                    <DateTimePicker
                                        value={until}
                                        mode="date"
                                        minimumDate={startDate}
                                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                        onChange={(event: any, picked?: Date) => {
                                            if (Platform.OS === 'android') {
                                                setShowPicker(false);
                                                if (event?.type === 'dismissed') return;
                                            }
                                            if (picked) onChangeUntil(picked);
                                        }}
                                    />
                                )}

                                {Platform.OS === 'ios' && showPicker && (
                                    <TouchableOpacity
                                        style={{ alignSelf: 'flex-end', padding: 8 }}
                                        onPress={() => setShowPicker(false)}
                                    >
                                        <Text style={{ color: '#1890ff', fontWeight: 'bold' }}>
                                            Xong
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </>
                        )}
                    </View>

                    {/* Xem trước */}
                    <View
                        style={[
                            styles.conflictContainer,
                            dates.length === 0 ? styles.conflictError : styles.conflictSuccess,
                        ]}
                    >
                        <Text style={[styles.conflictText, { fontWeight: '600' }]}>
                            {describeRecurrence({ mode, weekdays, startDate, endDate: until }, dates)}
                        </Text>

                        {dates.length > 0 && (
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                style={{ marginTop: 6 }}
                            >
                                {dates.slice(0, 12).map((d) => (
                                    <View
                                        key={d}
                                        style={{
                                            paddingHorizontal: 8,
                                            paddingVertical: 3,
                                            borderRadius: 10,
                                            backgroundColor: '#fff',
                                            marginRight: 6,
                                            borderWidth: 1,
                                            borderColor: '#d9d9d9',
                                        }}
                                    >
                                        <Text style={{ fontSize: 12, color: '#333' }}>
                                            {shortDate(d)}
                                        </Text>
                                    </View>
                                ))}
                                {dates.length > 12 && (
                                    <Text style={{ fontSize: 12, color: '#888', paddingTop: 4 }}>
                                        +{dates.length - 12} buổi nữa
                                    </Text>
                                )}
                            </ScrollView>
                        )}

                        {tooMany && (
                            <Text style={{ fontSize: 12, color: '#fa8c16', marginTop: 6 }}>
                                Đã chạm trần {MAX_BULK_DATES} buổi mỗi lần tạo. Rút ngắn ngày kết
                                thúc, hoặc tạo tiếp đợt sau.
                            </Text>
                        )}

                        <Text style={{ fontSize: 12, color: '#888', marginTop: 6 }}>
                            Buổi nào trùng phòng, trùng giảng viên hoặc trùng lớp sẽ tự động bị bỏ
                            qua và báo lại sau khi tạo.
                        </Text>
                    </View>
                </>
            )}
        </View>
    );
}