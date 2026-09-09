// app/admin/lecturer-management.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { confirmAction, goBackOr, notify } from '../../utils/confirm';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Modal,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_lecturer_management';

import { API_URL } from '../../config/api';

interface Lecturer {
    _id: string;
    username?: string;
    fullName?: string;
    lecturerId?: string;
    email?: string;
    phone?: string;
    address?: string;
    status?: string;
    avatar?: string;
    createdAt?: string;
    degree?: string;
    title?: string;
    specialization?: string;
    facultyId?: { _id: string; name?: string; code?: string } | null;
    departmentId?: { _id: string; name?: string; code?: string } | null;
}

const DEGREES = ['Cử nhân', 'Thạc sĩ', 'Tiến sĩ', 'Phó Giáo sư', 'Giáo sư'];

export default function LecturerManagement() {
    const [lecturers, setLecturers] = useState<Lecturer[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [userName, setUserName] = useState('');
    const [currentDate, setCurrentDate] = useState('');

    // Modal sửa
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState<Lecturer | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        fullName: '',
        phone: '',
        address: '',
        specialization: '',
        title: ''
    });
    const [degree, setDegree] = useState('Thạc sĩ');

    useEffect(() => {
        getUserInfo();
        getCurrentDate();
        fetchLecturers();
    }, []);

    const getUserInfo = async () => {
        try {
            const userData = await AsyncStorage.getItem('user');
            if (userData) {
                const user = JSON.parse(userData);
                setUserName(user.fullName || user.username || 'Admin');
            }
        } catch (error) {
            console.error('Error getting user info:', error);
        }
    };

    const getCurrentDate = () => {
        const now = new Date();
        const options: Intl.DateTimeFormatOptions = {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        };
        setCurrentDate(now.toLocaleDateString('vi-VN', options));
    };

    // ✅ Lấy danh sách giảng viên
    const fetchLecturers = async () => {
        try {
            setLoading(true);
            const token = await AsyncStorage.getItem('token');

            const response = await fetch(`${API_URL}/auth/lecturers`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            const data = await response.json();
            console.log('📋 Danh sách giảng viên:', data);

            if (data.success) {
                setLecturers(data.lecturers || []);
            } else {
                Alert.alert('Lỗi', data.message || 'Không thể tải danh sách giảng viên');
            }
        } catch (error) {
            console.error('❌ Error fetching lecturers:', error);
            Alert.alert('Lỗi', 'Không thể kết nối đến server');
        } finally {
            setLoading(false);
        }
    };

    // ✅ Mở modal sửa
    const handleEdit = (lecturer: Lecturer) => {
        setEditing(lecturer);
        setFormData({
            fullName: lecturer.fullName || '',
            phone: lecturer.phone || '',
            address: lecturer.address || '',
            specialization: lecturer.specialization || '',
            title: lecturer.title || 'Giảng viên'
        });
        setDegree(lecturer.degree || 'Thạc sĩ');
        setShowModal(true);
    };

    // ✅ Lưu chỉnh sửa
    const handleUpdateLecturer = async () => {
        if (!editing?._id) return;

        if (!formData.fullName.trim()) {
            Alert.alert('Lỗi', 'Họ tên không được để trống');
            return;
        }

        try {
            setSubmitting(true);
            const token = await AsyncStorage.getItem('token');

            const response = await fetch(`${API_URL}/auth/lecturers/${editing._id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ ...formData, degree })
            });

            const data = await response.json();
            console.log('✅ Cập nhật giảng viên:', data);

            if (data.success) {
                Alert.alert('Thành công', 'Cập nhật thông tin thành công');
                setShowModal(false);
                setEditing(null);
                fetchLecturers();
            } else {
                Alert.alert('Lỗi', data.message || 'Không thể cập nhật');
            }
        } catch (error) {
            console.error('❌ Error updating lecturer:', error);
            Alert.alert('Lỗi', 'Có lỗi xảy ra khi cập nhật');
        } finally {
            setSubmitting(false);
        }
    };

    // ✅ Vô hiệu hóa / kích hoạt
    const handleToggleStatus = async (lecturer: Lecturer) => {
        const isActive = lecturer.status !== 'inactive';
        const action = isActive ? 'vô hiệu hóa' : 'kích hoạt';

        const ok = await confirmAction(
            'Xác nhận thay đổi',
            `Bạn có chắc muốn ${action} tài khoản "${lecturer.fullName}"?`
        );
        if (!ok) return;
        confirmToggleStatus(lecturer._id);
    };

    const confirmToggleStatus = async (id: string) => {
        try {
            const token = await AsyncStorage.getItem('token');

            const response = await fetch(`${API_URL}/auth/lecturers/${id}/toggle-status`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const data = await response.json();
            console.log('🔄 Toggle status:', data);

            if (data.success) {
                Alert.alert('Thành công', data.message);
                fetchLecturers();
            } else {
                Alert.alert('Lỗi', data.message || 'Không thể thay đổi trạng thái');
            }
        } catch (error) {
            console.error('❌ Error toggling status:', error);
            Alert.alert('Lỗi', 'Có lỗi xảy ra');
        }
    };

    // ✅ Xóa giảng viên
    const handleDeleteLecturer = async (id: string, fullName: string) => {
        const ok = await confirmAction(
            'Xóa giảng viên',
            `Bạn có chắc muốn xóa tài khoản "${fullName}"?`,
            'Xóa'
        );
        if (!ok) return;
        confirmDeleteLecturer(id);
    };

    const confirmDeleteLecturer = async (id: string) => {
        try {
            const token = await AsyncStorage.getItem('token');

            const response = await fetch(`${API_URL}/auth/lecturers/${id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            const data = await response.json();
            console.log('🗑️ Xóa giảng viên:', data);

            if (data.success) {
                Alert.alert('Thành công', 'Xóa tài khoản giảng viên thành công');
                fetchLecturers();
            } else {
                Alert.alert('Không thể xóa', data.message || 'Xóa thất bại');
            }
        } catch (error) {
            console.error('❌ Error deleting lecturer:', error);
            Alert.alert('Lỗi', 'Có lỗi xảy ra khi xóa giảng viên');
        }
    };

    const filteredLecturers = lecturers.filter(lecturer =>
        lecturer.fullName?.toLowerCase().includes(search.toLowerCase()) ||
        lecturer.email?.toLowerCase().includes(search.toLowerCase()) ||
        lecturer.lecturerId?.toLowerCase().includes(search.toLowerCase()) ||
        lecturer.facultyId?.name?.toLowerCase().includes(search.toLowerCase())
    );

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top', 'right']}>
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerLeft}>
                      <TouchableOpacity onPress={() => goBackOr('/admin/dashboard')}>
                            <Ionicons name="arrow-back" size={28} color="#ffffff" />
                        </TouchableOpacity>
                        <View style={{ marginLeft: 12, flex: 1 }}>
                            <Text style={styles.greeting} numberOfLines={1}>
                                {userName.toUpperCase()}
                            </Text>
                            <Text style={styles.dateText}>{currentDate}</Text>
                        </View>
                    </View>
                    <View style={styles.headerRight}>
                        <TouchableOpacity style={styles.notificationButton} onPress={fetchLecturers}>
                            <Ionicons name="refresh-outline" size={26} color="#ffffff" />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Body */}
                <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
                    <View style={styles.sectionHeader}>
                        <Ionicons name="people-circle-outline" size={24} color="#6C63FF" />
                        <Text style={styles.sectionTitle}>Quản lý giảng viên</Text>
                    </View>

                    {/* Search và Add Button */}
                    <View style={styles.actionBar}>
                        <View style={styles.searchContainer}>
                            <Ionicons name="search-outline" size={20} color="#888" style={styles.searchIcon} />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Tìm theo tên, mã GV, email..."
                                value={search}
                                onChangeText={setSearch}
                                placeholderTextColor="#999"
                                autoCapitalize="none"
                            />
                        </View>
                        <TouchableOpacity
                            style={styles.addButton}
                            onPress={() => router.push('/admin/create-lecturer' as any)}
                        >
                            <Ionicons name="add" size={24} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    {!loading && (
                        <Text style={styles.countText}>
                            {filteredLecturers.length} giảng viên
                        </Text>
                    )}

                    {/* Loading */}
                    {loading ? (
                        <ActivityIndicator size="large" color="#6C63FF" style={styles.loading} />
                    ) : filteredLecturers.length === 0 ? (
                        <View style={styles.emptyContainer}>
                            <Ionicons name="people-outline" size={60} color="#ccc" />
                            <Text style={styles.emptyText}>
                                {search ? 'Không tìm thấy giảng viên' : 'Chưa có giảng viên nào'}
                            </Text>
                            {!search && (
                                <Text style={styles.emptySubText}>
                                    Nhấn nút + để tạo tài khoản mới
                                </Text>
                            )}
                        </View>
                    ) : (
                        /* Lecturer List */
                        filteredLecturers.map((lecturer) => {
                            const isActive = lecturer.status !== 'inactive';

                            return (
                                <View key={lecturer._id} style={styles.lecturerCard}>
                                    <View style={styles.lecturerHeader}>
                                        <View style={styles.lecturerInfo}>
                                            <View style={styles.avatarContainer}>
                                                <Image
                                                    source={{ uri: lecturer.avatar }}
                                                    style={styles.lecturerAvatar}
                                                />
                                            </View>
                                            <View style={styles.lecturerTextWrap}>
                                                <Text style={styles.lecturerName} numberOfLines={1}>
                                                    {lecturer.degree ? `${lecturer.degree}. ` : ''}{lecturer.fullName}
                                                </Text>
                                                <Text style={styles.lecturerCode}>
                                                    {lecturer.lecturerId || '—'}
                                                </Text>
                                                <Text style={styles.lecturerEmail} numberOfLines={1}>
                                                    {lecturer.email}
                                                </Text>
                                            </View>
                                        </View>
                                        <View style={styles.lecturerStatus}>
                                            <View style={[
                                                styles.statusBadge,
                                                isActive ? styles.statusActive : styles.statusInactive
                                            ]}>
                                                <Text style={styles.statusText}>
                                                    {isActive ? 'Hoạt động' : 'Vô hiệu hóa'}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>

                                    <View style={styles.lecturerDetails}>
                                        {lecturer.facultyId?.name && (
                                            <View style={styles.detailItem}>
                                                <Ionicons name="school-outline" size={16} color="#666" />
                                                <Text style={styles.detailText}>{lecturer.facultyId.name}</Text>
                                            </View>
                                        )}
                                        {lecturer.specialization ? (
                                            <View style={styles.detailItem}>
                                                <Ionicons name="book-outline" size={16} color="#666" />
                                                <Text style={styles.detailText}>{lecturer.specialization}</Text>
                                            </View>
                                        ) : null}
                                        {lecturer.phone ? (
                                            <View style={styles.detailItem}>
                                                <Ionicons name="call-outline" size={16} color="#666" />
                                                <Text style={styles.detailText}>{lecturer.phone}</Text>
                                            </View>
                                        ) : null}
                                        {lecturer.createdAt && (
                                            <View style={styles.detailItem}>
                                                <Ionicons name="calendar-outline" size={16} color="#666" />
                                                <Text style={styles.detailText}>
                                                    {new Date(lecturer.createdAt).toLocaleDateString('vi-VN')}
                                                </Text>
                                            </View>
                                        )}
                                    </View>

                                    <View style={styles.lecturerActions}>
                                        <TouchableOpacity
                                            style={[styles.actionButton, styles.actionToggle]}
                                            onPress={() => handleToggleStatus(lecturer)}
                                        >
                                            <Ionicons
                                                name={isActive ? 'close-circle-outline' : 'checkmark-circle-outline'}
                                                size={20}
                                                color={isActive ? '#ff6b6b' : '#51cf66'}
                                            />
                                            <Text style={[styles.actionText, { color: isActive ? '#ff6b6b' : '#51cf66' }]}>
                                                {isActive ? 'Vô hiệu' : 'Kích hoạt'}
                                            </Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={[styles.actionButton, styles.actionEdit]}
                                            onPress={() => handleEdit(lecturer)}
                                        >
                                            <Ionicons name="pencil-outline" size={20} color="#4A90E2" />
                                            <Text style={styles.actionEditText}>Sửa</Text>
                                        </TouchableOpacity>

                                        <TouchableOpacity
                                            style={[styles.actionButton, styles.actionDelete]}
                                            onPress={() => handleDeleteLecturer(lecturer._id, lecturer.fullName || '')}
                                        >
                                            <Ionicons name="trash-outline" size={20} color="#dc3545" />
                                            <Text style={styles.actionDeleteText}>Xóa</Text>
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            );
                        })
                    )}
                </ScrollView>

                {/* Modal chỉnh sửa */}
                <Modal
                    visible={showModal}
                    transparent={true}
                    animationType="slide"
                    onRequestClose={() => setShowModal(false)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Chỉnh sửa giảng viên</Text>
                                <TouchableOpacity onPress={() => setShowModal(false)}>
                                    <Ionicons name="close" size={28} color="#333" />
                                </TouchableOpacity>
                            </View>

                            <ScrollView showsVerticalScrollIndicator={false}>
                                {/* Thông tin không sửa được */}
                                <View style={styles.formGroup}>
                                    <Text style={styles.label}>Mã giảng viên</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="id-card-outline" size={20} color="#888" style={styles.inputIcon} />
                                        <TextInput
                                            style={[styles.input, { color: '#999' }]}
                                            value={editing?.lecturerId || ''}
                                            editable={false}
                                        />
                                    </View>
                                    <Text style={styles.hintText}>Không thể thay đổi mã đăng nhập</Text>
                                </View>

                                <View style={styles.formGroup}>
                                    <Text style={styles.label}>Email</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="mail-outline" size={20} color="#888" style={styles.inputIcon} />
                                        <TextInput
                                            style={[styles.input, { color: '#999' }]}
                                            value={editing?.email || ''}
                                            editable={false}
                                        />
                                    </View>
                                </View>

                                {/* Thông tin sửa được */}
                                <View style={styles.formGroup}>
                                    <Text style={styles.label}>Họ tên *</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="person-outline" size={20} color="#888" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Nhập họ tên"
                                            value={formData.fullName}
                                            onChangeText={(text) => setFormData({ ...formData, fullName: text })}
                                            placeholderTextColor="#999"
                                        />
                                    </View>
                                </View>

                                <View style={styles.formGroup}>
                                    <Text style={styles.label}>Học vị</Text>
                                    <View style={styles.chipGroup}>
                                        {DEGREES.map((d) => {
                                            const active = degree === d;
                                            return (
                                                <TouchableOpacity
                                                    key={d}
                                                    style={[styles.chip, active && styles.chipActive]}
                                                    onPress={() => setDegree(d)}
                                                    activeOpacity={0.7}
                                                >
                                                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                                        {d}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>

                                <View style={styles.formGroup}>
                                    <Text style={styles.label}>Chức danh</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="ribbon-outline" size={20} color="#888" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Giảng viên"
                                            value={formData.title}
                                            onChangeText={(text) => setFormData({ ...formData, title: text })}
                                            placeholderTextColor="#999"
                                        />
                                    </View>
                                </View>

                                <View style={styles.formGroup}>
                                    <Text style={styles.label}>Chuyên ngành giảng dạy</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="book-outline" size={20} color="#888" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Công nghệ phần mềm"
                                            value={formData.specialization}
                                            onChangeText={(text) => setFormData({ ...formData, specialization: text })}
                                            placeholderTextColor="#999"
                                        />
                                    </View>
                                </View>

                                <View style={styles.formGroup}>
                                    <Text style={styles.label}>Số điện thoại</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="call-outline" size={20} color="#888" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Nhập số điện thoại"
                                            value={formData.phone}
                                            onChangeText={(text) => setFormData({ ...formData, phone: text })}
                                            keyboardType="phone-pad"
                                            placeholderTextColor="#999"
                                        />
                                    </View>
                                </View>

                                <View style={styles.formGroup}>
                                    <Text style={styles.label}>Địa chỉ</Text>
                                    <View style={styles.inputContainer}>
                                        <Ionicons name="location-outline" size={20} color="#888" style={styles.inputIcon} />
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Nhập địa chỉ"
                                            value={formData.address}
                                            onChangeText={(text) => setFormData({ ...formData, address: text })}
                                            placeholderTextColor="#999"
                                        />
                                    </View>
                                </View>

                                <View style={styles.modalActions}>
                                    <TouchableOpacity
                                        style={[styles.modalButton, styles.modalButtonCancel]}
                                        onPress={() => setShowModal(false)}
                                        disabled={submitting}
                                    >
                                        <Text style={styles.modalButtonText}>Hủy</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[
                                            styles.modalButton,
                                            submitting ? styles.modalButtonDisabled : styles.modalButtonSubmit
                                        ]}
                                        onPress={handleUpdateLecturer}
                                        disabled={submitting}
                                    >
                                        <Text style={[styles.modalButtonText, { color: '#fff' }]}>
                                            {submitting ? 'Đang lưu...' : 'Cập nhật'}
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </ScrollView>
                        </View>
                    </View>
                </Modal>

                {/* Footer */}
                <View style={styles.footer}>
                    <TouchableOpacity
                        style={styles.footerItem}
                        onPress={() => router.push('/admin/dashboard' as any)}
                    >
                        <Ionicons name="home-outline" size={28} color="#888" />
                        <Text style={styles.footerLabel}>Trang chủ</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.footerItem}
                        onPress={() => router.push('/admin/create-lecturer' as any)}
                    >
                        <Ionicons name="person-add" size={28} color="#6C63FF" />
                        <Text style={[styles.footerLabel, styles.footerLabelActive]}>Thêm GV</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}