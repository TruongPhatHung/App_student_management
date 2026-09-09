// app/admin/create-lecturer.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_lecturer_management';

import { API_URL } from '../../config/api';

interface Option {
    _id: string;
    name?: string;
    code?: string;
    facultyId?: any;
}

const DEGREES = ['Cử nhân', 'Thạc sĩ', 'Tiến sĩ', 'Phó Giáo sư', 'Giáo sư'];

export default function CreateLecturer() {
    const [formData, setFormData] = useState({
        fullName: '',
        lecturerId: '',
        email: '',
        password: '',
        phone: '',
        address: '',
        specialization: ''
    });

    const [degree, setDegree] = useState('Thạc sĩ');
    const [facultyId, setFacultyId] = useState('');
    const [departmentId, setDepartmentId] = useState('');
    const [faculties, setFaculties] = useState<Option[]>([]);
    const [departments, setDepartments] = useState<Option[]>([]);

    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        loadOptions();
    }, []);

    // ✅ Tải danh sách khoa và ngành
    const loadOptions = async () => {
        try {
            const token = await AsyncStorage.getItem('token');
            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            };

            const [facRes, depRes] = await Promise.all([
                fetch(`${API_URL}/faculties`, { headers }),
                fetch(`${API_URL}/departments`, { headers })
            ]);

            const facData = await facRes.json();
            const depData = await depRes.json();

            // console.log('🏫 Khoa:', facData);
            // console.log('📚 Ngành:', depData);

            // Backend có thể bọc dữ liệu theo nhiều cách khác nhau
            setFaculties(facData.faculties || facData.data || []);
            setDepartments(depData.departments || depData.data || []);
        } catch (error) {
            console.error('❌ Error loading options:', error);
            Alert.alert('Lỗi', 'Không tải được danh sách khoa và ngành');
        }
    };

    // Chỉ hiện ngành thuộc khoa đang chọn
    const filteredDepartments = facultyId
        ? departments.filter((d) => {
            const fid = d.facultyId?._id || d.facultyId;
            return !fid || fid === facultyId;
        })
        : departments;

    // ✅ Tạo tài khoản giảng viên
    const handleCreateLecturer = async () => {
        // Validate
        if (!formData.fullName || !formData.lecturerId || !formData.email || !formData.password) {
            Alert.alert('Lỗi', 'Vui lòng điền đầy đủ thông tin bắt buộc');
            return;
        }

        if (!facultyId) {
            Alert.alert('Lỗi', 'Vui lòng chọn khoa');
            return;
        }

        if (formData.password.length < 5) {
            Alert.alert('Lỗi', 'Mật khẩu phải có ít nhất 5 ký tự');
            return;
        }

        if (!formData.email.includes('@')) {
            Alert.alert('Lỗi', 'Email không hợp lệ');
            return;
        }

        try {
            setSubmitting(true);
            const token = await AsyncStorage.getItem('token');

            const response = await fetch(`${API_URL}/auth/create-lecturer`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    ...formData,
                    facultyId,
                    departmentId: departmentId || null,
                    degree
                })
            });

            const data = await response.json();
            console.log('✅ Tạo giảng viên:', data);

            if (data.success) {
                Alert.alert(
                    'Thành công',
                    `Đã tạo tài khoản cho ${data.user.fullName}\n\nMã đăng nhập: ${data.user.lecturerId}\nEmail: ${data.user.email}`,
                    [{ text: 'OK', onPress: () => router.back() }]
                );
            } else {
                Alert.alert('Lỗi', data.message || 'Không thể tạo tài khoản giảng viên');
            }
        } catch (error) {
            console.error('❌ Error creating lecturer:', error);
            Alert.alert('Lỗi', 'Có lỗi xảy ra khi tạo tài khoản');
        } finally {
            setSubmitting(false);
        }
    };

    const renderChips = (
        options: { id: string; label: string }[],
        selected: string,
        onSelect: (id: string) => void,
        emptyText: string
    ) => {
        if (options.length === 0) {
            return <Text style={styles.chipEmpty}>{emptyText}</Text>;
        }

        return (
            <View style={styles.chipGroup}>
                {options.map((opt) => {
                    const active = selected === opt.id;
                    return (
                        <TouchableOpacity
                            key={opt.id}
                            style={[styles.chip, active && styles.chipActive]}
                            onPress={() => onSelect(opt.id)}
                            activeOpacity={0.7}
                        >
                            <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        );
    };

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top', 'right']}>
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerLeft}>
                        <TouchableOpacity onPress={() => router.back()}>
                            <Ionicons name="arrow-back" size={28} color="#ffffff" />
                        </TouchableOpacity>
                        <View style={{ marginLeft: 12, flex: 1 }}>
                            <Text style={styles.greeting}>TẠO TÀI KHOẢN GIẢNG VIÊN</Text>
                            <Text style={styles.dateText}>Điền thông tin bên dưới</Text>
                        </View>
                    </View>
                </View>

                <KeyboardAvoidingView
                    style={{ flex: 1 }}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    <ScrollView
                        style={styles.body}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={{ paddingBottom: 40 }}
                    >
                        {/* ===== Thông tin tài khoản ===== */}
                        <View style={styles.sectionHeader}>
                            <Ionicons name="person-circle-outline" size={24} color="#6C63FF" />
                            <Text style={styles.sectionTitle}>Thông tin tài khoản</Text>
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Họ và tên *</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="person-outline" size={20} color="#888" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="Nguyễn Văn A"
                                    value={formData.fullName}
                                    onChangeText={(text) => setFormData({ ...formData, fullName: text })}
                                    placeholderTextColor="#999"
                                />
                            </View>
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Mã giảng viên *</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="id-card-outline" size={20} color="#888" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="GV001"
                                    value={formData.lecturerId}
                                    onChangeText={(text) => setFormData({ ...formData, lecturerId: text })}
                                    autoCapitalize="characters"
                                    placeholderTextColor="#999"
                                />
                            </View>
                            <Text style={styles.hintText}>Mã này cũng là tên đăng nhập</Text>
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Email *</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="mail-outline" size={20} color="#888" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="gv.a@ctuet.edu.vn"
                                    value={formData.email}
                                    onChangeText={(text) => setFormData({ ...formData, email: text })}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                    placeholderTextColor="#999"
                                />
                            </View>
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Mật khẩu *</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="lock-closed-outline" size={20} color="#888" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="Nhập mật khẩu"
                                    value={formData.password}
                                    onChangeText={(text) => setFormData({ ...formData, password: text })}
                                    secureTextEntry={!showPassword}
                                    placeholderTextColor="#999"
                                />
                                <TouchableOpacity
                                    onPress={() => setShowPassword(!showPassword)}
                                    style={styles.eyeButton}
                                >
                                    <Ionicons
                                        name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                                        size={20}
                                        color="#888"
                                    />
                                </TouchableOpacity>
                            </View>
                            <Text style={styles.hintText}>
                                Ít nhất 5 ký tự. Giảng viên sẽ đổi mật khẩu ở lần đăng nhập đầu tiên
                            </Text>
                        </View>

                        {/* ===== Đơn vị công tác ===== */}
                        <View style={[styles.sectionHeader, { marginTop: 8 }]}>
                            <Ionicons name="school-outline" size={24} color="#6C63FF" />
                            <Text style={styles.sectionTitle}>Đơn vị công tác</Text>
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Khoa *</Text>
                            {renderChips(
                                faculties.map((f) => ({ id: f._id, label: f.name || f.code || '—' })),
                                facultyId,
                                (id) => {
                                    setFacultyId(id);
                                    setDepartmentId('');
                                },
                                'Chưa có dữ liệu khoa'
                            )}
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Ngành</Text>
                            {renderChips(
                                filteredDepartments.map((d) => ({ id: d._id, label: d.name || d.code || '—' })),
                                departmentId,
                                setDepartmentId,
                                'Chọn khoa trước'
                            )}
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Học vị</Text>
                            {renderChips(
                                DEGREES.map((d) => ({ id: d, label: d })),
                                degree,
                                setDegree,
                                ''
                            )}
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

                        {/* ===== Liên hệ ===== */}
                        <View style={[styles.sectionHeader, { marginTop: 8 }]}>
                            <Ionicons name="call-outline" size={24} color="#6C63FF" />
                            <Text style={styles.sectionTitle}>Liên hệ</Text>
                        </View>

                        <View style={styles.formGroup}>
                            <Text style={styles.label}>Số điện thoại</Text>
                            <View style={styles.inputContainer}>
                                <Ionicons name="call-outline" size={20} color="#888" style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="0901234567"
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
                                    placeholder="Cần Thơ"
                                    value={formData.address}
                                    onChangeText={(text) => setFormData({ ...formData, address: text })}
                                    placeholderTextColor="#999"
                                />
                            </View>
                        </View>

                        {/* ===== Nút hành động ===== */}
                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.modalButtonCancel]}
                                onPress={() => router.back()}
                                disabled={submitting}
                            >
                                <Text style={styles.modalButtonText}>Hủy</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[
                                    styles.modalButton,
                                    submitting ? styles.modalButtonDisabled : styles.modalButtonSubmit
                                ]}
                                onPress={handleCreateLecturer}
                                disabled={submitting}
                            >
                                <Text style={[styles.modalButtonText, { color: '#fff' }]}>
                                    {submitting ? 'Đang tạo...' : 'Tạo tài khoản'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </View>
        </SafeAreaView>
    );
}