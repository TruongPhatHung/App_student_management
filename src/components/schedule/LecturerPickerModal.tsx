// components/schedule/LecturerPickerModal.tsx
//
// Modal chọn giảng viên phụ trách. Có ô tìm kiếm vì danh sách
// giảng viên toàn trường thường dài.

import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Modal, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { styles } from '../../a_styles/style_schedule';
import type { Lecturer } from '../../types/schedule';

interface Props {
    visible: boolean;
    lecturers: Lecturer[];
    currentId: string;
    onSelect: (id: string) => void;
    onClose: () => void;
}

export default function LecturerPickerModal({
    visible,
    lecturers,
    currentId,
    onSelect,
    onClose,
}: Props) {
    const [search, setSearch] = useState('');

    const filtered = lecturers.filter((l) => {
        const kw = search.trim().toLowerCase();
        if (!kw) return true;
        return (
            l.fullName?.toLowerCase().includes(kw) ||
            l.lecturerId?.toLowerCase().includes(kw) ||
            l.facultyId?.name?.toLowerCase().includes(kw)
        );
    });

    const pick = (id: string) => {
        onSelect(id);
        setSearch('');
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <View style={[styles.modalContent, { height: '70%' }]}>
                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Chọn giảng viên</Text>
                        <TouchableOpacity onPress={onClose}>
                            <Ionicons name="close" size={24} color="#333" />
                        </TouchableOpacity>
                    </View>

                    <TextInput
                        style={[styles.input, { marginBottom: 12 }]}
                        value={search}
                        onChangeText={setSearch}
                        placeholder="Tìm theo tên, mã GV, khoa..."
                        placeholderTextColor="#999"
                        autoCapitalize="none"
                    />

                    <TouchableOpacity
                        style={{
                            paddingVertical: 12,
                            borderBottomWidth: 1,
                            borderBottomColor: '#f0f0f0',
                        }}
                        onPress={() => pick('')}
                    >
                        <Text style={{ color: '#999', fontStyle: 'italic' }}>
                            Để trống, phân công sau
                        </Text>
                    </TouchableOpacity>

                    <FlatList
                        style={{ flex: 1 }}
                        contentContainerStyle={{ paddingBottom: 20 }}
                        data={filtered}
                        keyExtractor={(item) => item._id}
                        keyboardShouldPersistTaps="handled"
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    paddingVertical: 12,
                                    borderBottomWidth: 1,
                                    borderBottomColor: '#f0f0f0',
                                }}
                                onPress={() => pick(item._id)}
                            >
                                <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 15, color: '#333' }}>
                                        {item.degree ? `${item.degree}. ` : ''}
                                        {item.fullName}
                                    </Text>
                                    <Text style={{ fontSize: 13, color: '#888', marginTop: 2 }}>
                                        {item.lecturerId}
                                        {item.facultyId?.name ? ` · ${item.facultyId.name}` : ''}
                                    </Text>
                                </View>
                                {item._id === currentId && (
                                    <Ionicons name="checkmark" size={20} color="#1890ff" />
                                )}
                            </TouchableOpacity>
                        )}
                        ListEmptyComponent={
                            <Text style={{ textAlign: 'center', color: '#999', padding: 24 }}>
                                {search
                                    ? 'Không tìm thấy giảng viên nào khớp'
                                    : 'Chưa có giảng viên nào trong hệ thống. Thêm ở màn Quản lý giảng viên trước.'}
                            </Text>
                        }
                    />
                </View>
            </View>
        </Modal>
    );
}