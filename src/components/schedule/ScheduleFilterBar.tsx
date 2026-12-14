// components/schedule/ScheduleFilterBar.tsx
//
// Ba picker chọn Khoa / Ngành / Lớp ở đầu màn quản lý lịch học.

import { Picker } from '@react-native-picker/picker';
import { ScrollView, Text, View } from 'react-native';
import { styles } from '../../a_styles/style_schedule';
import type { Department, Faculty, Filters } from '../../types/schedule';

interface Props {
    filters: Filters;
    faculties: Faculty[];
    departments: Department[];
    classOptions: string[];
    onChange: (key: keyof Filters, value: string) => void;
}

export default function ScheduleFilterBar({
    filters,
    faculties,
    departments,
    classOptions,
    onChange,
}: Props) {
    const groups = [
        { key: 'facultyId' as const, label: 'Khoa', items: faculties },
        { key: 'departmentId' as const, label: 'Ngành', items: departments },
        {
            key: 'class' as const,
            label: 'Lớp (*)',
            items: classOptions.map((c) => ({ _id: c, name: c })),
        },
    ];

    return (
        <View style={styles.filterContainer}>
            <Text style={styles.filterTitle}>1. Chọn đối tượng áp dụng:</Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
                {groups.map(({ key, label, items }) => (
                    <View key={key} style={styles.filterGroup}>
                        <Text style={styles.filterLabel}>{label}</Text>
                        <View style={styles.filterPickerContainer}>
                            <Picker
                                selectedValue={filters[key]}
                                onValueChange={(v) => onChange(key, String(v))}
                                style={styles.filterPicker}
                            >
                                <Picker.Item label="-- Chọn --" value="" />
                                {items.map((item: any) => (
                                    <Picker.Item key={item._id} label={item.name} value={item._id} />
                                ))}
                            </Picker>
                        </View>
                    </View>
                ))}
            </ScrollView>
        </View>
    );
}