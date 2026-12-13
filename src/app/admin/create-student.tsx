// app/admin/create-student.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { confirmAction, notify } from '../../utils/confirm';
import { useEffect, useState } from 'react';
import {
    Modal,
    ScrollView,
    TouchableOpacity,
    View
} from 'react-native';
import {
    ActivityIndicator,
    Button,
    Card,
    IconButton,
    List,
    Text,
    TextInput,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_create_std';
import AppHeader from '../../components/AppHeader';
import { API_URL } from "../../config/api";

// Types
interface Faculty {
    _id: string;
    name: string;
    code: string;
    departments: Department[];
    createdAt: string;
}

interface Department {
    _id: string;
    name: string;
    code: string;
    facultyId: string;
    createdAt: string;
}

interface StudentFormData {
    fullName: string;
    studentId: string;
    email: string;
    password: string;
    facultyId: string;
    departmentId: string;
    class: string;
    phone: string;
    address: string;
    course: string;
    sequenceNumber: string;
    // Thêm mới
    dateOfBirth: string;
    placeOfBirth: string;
    status: string; // 'active' | 'inactive'
}

export default function CreateStudentScreen() {
    const [formData, setFormData] = useState<StudentFormData>({
        fullName: '',
        studentId: '',
        email: '',
        password: '',
        facultyId: '',
        departmentId: '',
        class: '',
        phone: '',
        address: '',
        course: new Date().getFullYear().toString(),
        sequenceNumber: '',
        // Thêm mới
        dateOfBirth: '',
        placeOfBirth: '',
        status: 'active',
    });
    const [isLoading, setIsLoading] = useState(false);
    const [isFetching, setIsFetching] = useState(true);

    // State cho danh sách Khoa và Ngành
    const [faculties, setFaculties] = useState<Faculty[]>([]);
    const [departments, setDepartments] = useState<Department[]>([]);

    // State cho modal quản lý Khoa/Ngành
    const [modalVisible, setModalVisible] = useState(false);
    const [modalType, setModalType] = useState<'faculty' | 'department'>('faculty');
    const [editingItem, setEditingItem] = useState<any>(null);
    const [modalName, setModalName] = useState('');
    const [modalCode, setModalCode] = useState('');
    const [selectedFacultyIdForModal, setSelectedFacultyIdForModal] = useState('');

    // State để lưu tất cả MSSV đã tồn tại
    const [existingStudentIds, setExistingStudentIds] = useState<string[]>([]);

    // Load dữ liệu
    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setIsFetching(true);
        try {
            await Promise.all([loadFaculties(), loadDepartments(), loadExistingStudents()]);
        } catch (error) {
            console.error('Load data error:', error);
            await notify('Lỗi', 'Không thể tải dữ liệu. Vui lòng thử lại.');
        } finally {
            setIsFetching(false);
        }
    };

    const loadFaculties = async () => {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
            await notify('Lỗi', 'Vui lòng đăng nhập lại');
            router.replace('/login');
            return;
        }

        try {
            const response = await fetch(`${API_URL}/faculties`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await response.json();
            if (data.success) {
                setFaculties(data.faculties || []);
            }
        } catch (error) {
            console.error('Load faculties error:', error);
            throw error;
        }
    };

    const loadDepartments = async () => {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
            await notify('Lỗi', 'Vui lòng đăng nhập lại');
            router.replace('/login');
            return;
        }

        try {
            const response = await fetch(`${API_URL}/departments`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await response.json();
            if (data.success) {
                setDepartments(data.departments || []);
            }
        } catch (error) {
            console.error('Load departments error:', error);
            throw error;
        }
    };

    // Load tất cả MSSV đã tồn tại
    const loadExistingStudents = async () => {
        const token = await AsyncStorage.getItem('token');
        if (!token) {
            await notify('Lỗi', 'Vui lòng đăng nhập lại');
            router.replace('/login');
            return;
        }

        try {
            const response = await fetch(`${API_URL}/auth/students`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await response.json();
            if (data.success) {
                const studentIds = data.students.map((s: any) => s.studentId.toUpperCase());
                setExistingStudentIds(studentIds);
            }
        } catch (error) {
            console.error('Load students error:', error);
        }
    };

    // Hàm tìm STT tiếp theo không trùng
    const findNextSequenceNumber = (year: string, departmentCode: string) => {
        if (!year || !departmentCode) return '001';
        const prefix = `${departmentCode.toUpperCase()}${year.slice(-2)}`;
        const matchingIds = existingStudentIds.filter(id => id.startsWith(prefix));
        if (matchingIds.length === 0) return '001';
        let maxSequence = 0;
        matchingIds.forEach(id => {
            const sequenceStr = id.slice(-3);
            const sequenceNum = parseInt(sequenceStr, 10);
            if (sequenceNum > maxSequence) maxSequence = sequenceNum;
        });
        const nextSequence = maxSequence + 1;
        return nextSequence.toString().padStart(3, '0');
    };

    // Tự động tìm STT khi năm học hoặc ngành thay đổi
    useEffect(() => {
        if (formData.course && formData.departmentId) {
            const selectedDept = departments.find(d => d._id === formData.departmentId);
            if (selectedDept) {
                const newSequence = findNextSequenceNumber(formData.course, selectedDept.code);
                setFormData(prev => ({ ...prev, sequenceNumber: newSequence }));
            }
        }
    }, [formData.course, formData.departmentId, departments, existingStudentIds]);

    const generateMSSV = (year: string, departmentCode: string, sequenceNumber: string) => {
        if (!year || !departmentCode || !sequenceNumber) return '';
        const yearShort = year.slice(-2);
        return `${departmentCode.toUpperCase()}${yearShort}${sequenceNumber.padStart(3, '0')}`;
    };

    const removeVietnameseTones = (str: string) => {
        return str
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/đ/g, 'd')
            .replace(/Đ/g, 'D');
    }

    const generateEmail = (
        fullName: string,
        departmentCode: string,
        studentId: string
    ) => {
        if (!fullName || !departmentCode || !studentId) return '';

        const cleanName = removeVietnameseTones(fullName)
            .trim()
            .toLowerCase()
            .replace(/[^a-z\s]/g, '');

        const parts = cleanName.split(/\s+/).filter(Boolean);

        const dept = departmentCode.trim().toLowerCase();

        const numbers = studentId.replace(/\D/g, '');

        if (parts.length === 1) {
            return `${parts[0]}${dept}${numbers}@student.ctuet.edu.vn`;
        }

        const lastName = parts[parts.length - 1];

        const initials = parts
            .slice(0, -1)
            .map(word => word.charAt(0))
            .join('');

        const username =
            `${initials}${lastName}${dept}${numbers.slice(-7)}`
                .toLowerCase();

        return `${username}@student.ctuet.edu.vn`;
    };

    const generatePassword = (studentId: string) => {
        if (!studentId) return '';
        const numbers = studentId.replace(/[^0-9]/g, '');
        return numbers.slice(-7);
    };

    const checkSequenceExists = (year: string, departmentCode: string, sequenceNumber: string) => {
        if (!sequenceNumber || sequenceNumber.length < 3) return false;
        const yearShort = year.slice(-2);
        const prefix = `${departmentCode.toUpperCase()}${yearShort}`;
        const fullMSSV = `${prefix}${sequenceNumber.padStart(3, '0')}`;
        return existingStudentIds.includes(fullMSSV);
    };


    // Xử lý khi người dùng nhập STT thủ công
const handleManualSequenceChange = async (text: string) => {
    const numericText = text.replace(/[^0-9]/g, '');
    if (numericText.length > 3) return;

    setFormData(prev => ({ ...prev, sequenceNumber: numericText }));

    if (numericText.length !== 3 || !formData.course || !formData.departmentId) return;

    const selectedDept = departments.find(d => d._id === formData.departmentId);
    if (!selectedDept) return;

    if (!checkSequenceExists(formData.course, selectedDept.code, numericText)) return;

    const nextSeq = findNextSequenceNumber(formData.course, selectedDept.code);

    const ok = await confirmAction(
        'STT đã tồn tại',
        `STT ${numericText} đã được dùng. Đổi sang ${nextSeq}?`,
        'Dùng ' + nextSeq
    );

    if (ok) {
        setFormData(prev => ({ ...prev, sequenceNumber: nextSeq }));
    }
};
    useEffect(() => {
        if (formData.fullName && formData.departmentId && formData.course && formData.sequenceNumber) {
            const selectedDept = departments.find(d => d._id === formData.departmentId);
            if (selectedDept) {
                const mssv = generateMSSV(formData.course, selectedDept.code, formData.sequenceNumber);
                const email = generateEmail(formData.fullName, selectedDept.code, mssv);
                const password = generatePassword(mssv);
                setFormData(prev => ({ ...prev, studentId: mssv, email, password }));
            }
        }
    }, [formData.fullName, formData.departmentId, formData.course, formData.sequenceNumber]);

    const resetForm = (keepYear: boolean = true) => {
        const year = keepYear ? formData.course : new Date().getFullYear().toString();
        const selectedDept = formData.departmentId ? departments.find(d => d._id === formData.departmentId) : null;
        const newSequence = selectedDept ? findNextSequenceNumber(year, selectedDept.code) : '001';
        setFormData({
            fullName: '',
            studentId: '',
            email: '',
            password: '',
            facultyId: '',
            departmentId: '',
            class: '',
            phone: '',
            address: '',
            course: year,
            sequenceNumber: newSequence,
            dateOfBirth: '',
            placeOfBirth: '',
            status: 'active',
        });
    };

    const handleCreateStudent = async () => {
    if (isLoading) return;                       // chống bấm nhiều lần

    // ---- Validate ----
    if (!formData.fullName.trim()) {
        return await notify('Thiếu họ tên', 'Nhập họ và tên sinh viên.');
    }
    if (!formData.facultyId) {
        return await notify('Thiếu khoa', 'Chọn khoa cho sinh viên.');
    }
    if (!formData.departmentId) {
        return await notify('Thiếu ngành', 'Chọn ngành học.');
    }
    if (!formData.course) {
        return await notify('Thiếu khoá', 'Chọn năm học.');
    }
    if (formData.sequenceNumber.length !== 3) {
        return await notify('STT chưa đúng', 'Số thứ tự phải đủ 3 chữ số, ví dụ 001.');
    }
    if (!formData.studentId.trim()) {
        return await notify('Thiếu MSSV', 'Không sinh được mã số sinh viên. Kiểm tra lại khoa, ngành và khoá.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
        return await notify('Email không hợp lệ', 'Nhập email đúng định dạng.');
    }
    if (!formData.password || formData.password.length < 6) {
        return await notify('Mật khẩu quá ngắn', 'Mật khẩu cần ít nhất 6 ký tự.');
    }

    const selectedDept = departments.find(d => d._id === formData.departmentId);
    if (!selectedDept) {
        return await notify('Không tìm thấy ngành', 'Chọn lại ngành học.');
    }

    // ---- Trùng STT: hỏi rồi mới đổi ----
    if (checkSequenceExists(formData.course, selectedDept.code, formData.sequenceNumber)) {
        const newSeq = findNextSequenceNumber(formData.course, selectedDept.code);
        const ok = await confirmAction(
            'STT đã tồn tại',
            `STT ${formData.sequenceNumber} đã được dùng. Đổi sang ${newSeq}?`,
            `Dùng ${newSeq}`
        );
        if (ok) setFormData(prev => ({ ...prev, sequenceNumber: newSeq }));
        return;
    }

    const token = await AsyncStorage.getItem('token');
    if (!token) {
        await notify('Chưa đăng nhập', 'Đăng nhập lại để tiếp tục.');
        router.replace('/login');
        return;
    }

    const mssv = formData.studentId.trim().toUpperCase();

    setIsLoading(true);
    try {
        const response = await fetch(`${API_URL}/auth/create-student`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify({
                fullName: formData.fullName.trim(),
                studentId: mssv,
                email: formData.email.trim().toLowerCase(),
                password: formData.password,
                facultyId: formData.facultyId,
                departmentId: formData.departmentId,
                class: formData.class.trim(),
                phone: formData.phone.trim(),
                address: formData.address.trim(),
                dateOfBirth: formData.dateOfBirth.trim(),
                placeOfBirth: formData.placeOfBirth.trim(),
                status: formData.status,
            }),
        });

        if (response.status === 401 || response.status === 403) {
            await notify('Phiên đăng nhập hết hạn', 'Đăng nhập lại để tiếp tục.');
            router.replace('/login');
            return;
        }

        const text = await response.text();
        let data;
        try {
            data = JSON.parse(text);
        } catch {
            console.error('🔴 create-student không trả JSON:', text.substring(0, 300));
            return await notify('Lỗi máy chủ', `Mã lỗi ${response.status}. Kiểm tra terminal backend.`);
        }

        if (data.success) {
            setExistingStudentIds(prev => [...prev, mssv]);
            await notify('Đã tạo tài khoản', `Sinh viên ${mssv} đã được tạo.\nEmail: ${formData.email.trim()}`);
            resetForm(true);
        } else {
            await notify('Không tạo được', data.message || 'Máy chủ từ chối yêu cầu.');
        }
    } catch (error) {
        console.error('Create student error:', error);
        await notify('Lỗi kết nối', 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    } finally {
        setIsLoading(false);
    }
};
    // Modal quản lý Khoa/Ngành
    const handleSaveModal = async () => {
        if (!modalName.trim()) {
            await notify('Lỗi', 'Vui lòng nhập tên');
            return;
        }
        if (!modalCode.trim()) {
            await notify('Lỗi', 'Vui lòng nhập mã');
            return;
        }
        if (modalType === 'department' && !selectedFacultyIdForModal) {
            await notify('Lỗi', 'Vui lòng chọn khoa cho ngành này');
            return;
        }

        const token = await AsyncStorage.getItem('token');
        if (!token) {
            await notify('Lỗi', 'Vui lòng đăng nhập lại');
            router.replace('/login');
            return;
        }

        const url = modalType === 'faculty'
            ? `${API_URL}/faculties${editingItem ? `/${editingItem._id}` : ''}`
            : `${API_URL}/departments${editingItem ? `/${editingItem._id}` : ''}`;

        const method = editingItem ? 'PUT' : 'POST';
        const body: any = {
            name: modalName.trim(),
            code: modalCode.trim().toUpperCase(),
        };
        if (modalType === 'department' && selectedFacultyIdForModal) {
            body.facultyId = selectedFacultyIdForModal;
        }

        try {
            const response = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(body),
            });

            const data = await response.json();
            if (data.success) {
                await notify('Thành công', `${modalType === 'faculty' ? 'Khoa' : 'Ngành'} đã được lưu`);
                setModalVisible(false);
                setModalName('');
                setModalCode('');
                setEditingItem(null);
                setSelectedFacultyIdForModal('');
                loadData();
            } else {
                await notify('Thất bại', data.message || 'Không thể lưu dữ liệu');
            }
        } catch (error) {
            console.error('Save error:', error);
            await notify('Lỗi', 'Không thể kết nối đến server');
        }
    };


    const getYearOptions = () => {
        const years = [];
        for (let year = 2020; year <= 2030; year++) {
            years.push(year.toString());
        }
        return years;
    };

    const isSequenceDuplicate = () => {
        if (!formData.sequenceNumber || formData.sequenceNumber.length < 3) return false;
        if (!formData.course || !formData.departmentId) return false;
        const selectedDept = departments.find(d => d._id === formData.departmentId);
        if (!selectedDept) return false;
        return checkSequenceExists(formData.course, selectedDept.code, formData.sequenceNumber);
    };

    if (isFetching) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#007AFF" />
                <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
            </View>
        );
    }



    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader
                title="Tạo tài khoản sinh viên"
                backFallback="/admin/student-management"
            />
            <ScrollView
                style={styles.container}
                contentContainerStyle={{ paddingBottom: 40 }}
                keyboardShouldPersistTaps="handled"
            >
                {/* Form tạo sinh viên */}
                <Card style={styles.card}>
                    <Card.Content>
                        {/* Họ tên */}
                        <TextInput
                            label="Họ và tên"
                            value={formData.fullName}
                            onChangeText={text => setFormData(prev => ({ ...prev, fullName: text }))}
                            mode="outlined"
                            style={styles.input}
                        />

                        {/* Chọn Năm học */}
                        <View style={styles.pickerContainer}>
                            <Text style={styles.pickerLabel}>Năm học</Text>
                            <View style={styles.pickerRow}>
                                <View style={styles.pickerWrapper}>
                                    <List.Section>
                                        <List.Accordion
                                            title={formData.course ? `${formData.course} - ${parseInt(formData.course) + 1}` : 'Chọn năm học'}
                                            left={props => <List.Icon {...props} icon="calendar" />}
                                        >
                                            {getYearOptions().map(year => (
                                                <List.Item
                                                    key={year}
                                                    title={`${year} - ${parseInt(year) + 1}`}
                                                    description={`Khóa ${year}`}
                                                    onPress={() => setFormData(prev => ({ ...prev, course: year }))}
                                                />
                                            ))}
                                        </List.Accordion>
                                    </List.Section>
                                </View>
                            </View>
                        </View>

                        {/* Chọn Khoa */}
                        <View style={styles.pickerContainer}>
                            <Text style={styles.pickerLabel}>Khoa</Text>
                            <View style={styles.pickerRow}>
                                <View style={styles.pickerWrapper}>
                                    <List.Section>
                                        <List.Accordion
                                            title={formData.facultyId ? faculties.find(f => f._id === formData.facultyId)?.name || 'Chọn khoa' : 'Chọn khoa'}
                                            left={props => <List.Icon {...props} icon="school" />}
                                        >
                                            {faculties.map(faculty => (
                                                <List.Item
                                                    key={faculty._id}
                                                    title={faculty.name}
                                                    description={faculty.code}
                                                    onPress={() => {
                                                        setFormData(prev => ({
                                                            ...prev,
                                                            facultyId: faculty._id,
                                                            departmentId: '',
                                                        }));
                                                    }}
                                                />
                                            ))}
                                        </List.Accordion>
                                    </List.Section>
                                </View>
                                <IconButton
                                    icon="plus-circle"
                                    size={32}
                                    iconColor="#007AFF"
                                    onPress={() => {
                                        setModalType('faculty');
                                        setModalName('');
                                        setModalCode('');
                                        setEditingItem(null);
                                        setSelectedFacultyIdForModal('');
                                        setModalVisible(true);
                                    }}
                                />
                            </View>
                        </View>

                        {/* Chọn Ngành */}
                        <View style={styles.pickerContainer}>
                            <Text style={styles.pickerLabel}>Ngành</Text>
                            <View style={styles.pickerRow}>
                                <View style={styles.pickerWrapper}>
                                    <List.Section>
                                        <List.Accordion
                                            title={formData.departmentId ? departments.find(d => d._id === formData.departmentId)?.name || 'Chọn ngành' : 'Chọn ngành'}
                                            left={props => <List.Icon {...props} icon="book-open" />}
                                        >
                                            {departments
                                                .filter(d => d.facultyId === formData.facultyId)
                                                .map(dept => (
                                                    <List.Item
                                                        key={dept._id}
                                                        title={dept.name}
                                                        description={dept.code}
                                                        onPress={() => setFormData(prev => ({ ...prev, departmentId: dept._id }))}
                                                    />
                                                ))}
                                            {departments.filter(d => d.facultyId === formData.facultyId).length === 0 && (
                                                <List.Item title="Chưa có ngành nào" disabled />
                                            )}
                                        </List.Accordion>
                                    </List.Section>
                                </View>
                                {formData.facultyId && (
                                    <IconButton
                                        icon="plus-circle"
                                        size={32}
                                        iconColor="#007AFF"
                                        onPress={() => {
                                            setModalType('department');
                                            setModalName('');
                                            setModalCode('');
                                            setEditingItem(null);
                                            setSelectedFacultyIdForModal(formData.facultyId);
                                            setModalVisible(true);
                                        }}
                                    />
                                )}
                            </View>
                        </View>
                        <View>
                            <TextInput
                                label="Số thứ tự (3 số, VD: 001, 002,...)"
                                value={formData.sequenceNumber}
                                onChangeText={handleManualSequenceChange}
                                mode="outlined"
                                style={[
                                    styles.input,
                                    isSequenceDuplicate() && styles.inputError,
                                ]}
                                keyboardType="numeric"
                                maxLength={3}
                                right={
                                    <TextInput.Icon
                                        icon={
                                            isSequenceDuplicate()
                                                ? "alert-circle"
                                                : formData.sequenceNumber.length === 3
                                                    ? "check-circle"
                                                    : "dots-horizontal"
                                        }
                                        color={
                                            isSequenceDuplicate()
                                                ? "#dc3545"
                                                : formData.sequenceNumber.length === 3
                                                    ? "#28a745"
                                                    : "#999"
                                        }
                                    />
                                }
                            />

                            {isSequenceDuplicate() && (
                                <Text style={styles.errorText}>⚠️ STT này đã tồn tại! Vui lòng chọn STT khác</Text>
                            )}
                            {/* Chỉ hiển thị "hợp lệ" khi STT có đủ 3 số và KHÔNG bị trùng */}
                            {formData.sequenceNumber &&
                                formData.sequenceNumber.length === 3 &&
                                !isSequenceDuplicate() && (
                                    <Text style={styles.successText}>✅ STT hợp lệ, chưa tồn tại</Text>
                                )}

                            {/* Hiển thị khi chưa nhập đủ 3 số */}
                            {formData.sequenceNumber &&
                                formData.sequenceNumber.length > 0 &&
                                formData.sequenceNumber.length < 3 && (
                                    <Text style={styles.warningText}>⚠️ Cần nhập đủ 3 số (VD: 001)</Text>
                                )}

                        </View>
                        {/* MSSV tự động */}
                        <TextInput
                            label="MSSV (tự động)"
                            value={formData.studentId.toUpperCase()}
                            mode="outlined"
                            style={styles.input}
                            disabled
                            right={<TextInput.Icon icon="badge-account" />}
                        />

                        {/* Email tự động */}
                        <TextInput
                            label="Email (tự động)"
                            value={formData.email}
                            mode="outlined"
                            style={styles.input}
                            disabled
                            right={<TextInput.Icon icon="email" />}
                        />

                        {/* Password tự động */}
                        <TextInput
                            label="Mật khẩu (tự động)"
                            value={formData.password}
                            mode="outlined"
                            style={styles.input}
                            disabled
                            secureTextEntry
                            right={<TextInput.Icon icon="lock" />}
                        />

                        {/* Lớp */}
                        <TextInput
                            label="Lớp (VD: KTPM01)"
                            value={formData.class}
                            onChangeText={text => setFormData(prev => ({ ...prev, class: text }))}
                            mode="outlined"
                            style={styles.input}
                        />

                        {/* Ngày sinh */}
                        <TextInput
                            label="Ngày sinh (DD/MM/YYYY)"
                            value={formData.dateOfBirth}
                            onChangeText={text => setFormData(prev => ({ ...prev, dateOfBirth: text }))}
                            mode="outlined"
                            style={styles.input}
                            placeholder="VD: 15/08/2000"
                        />

                        {/* Nơi sinh */}
                        <TextInput
                            label="Nơi sinh"
                            value={formData.placeOfBirth}
                            onChangeText={text => setFormData(prev => ({ ...prev, placeOfBirth: text }))}
                            mode="outlined"
                            style={styles.input}
                            placeholder="VD: TP. Hồ Chí Minh"
                        />

                        {/* Trạng thái */}
                        <View style={styles.pickerContainer}>
                            <Text style={styles.pickerLabel}>Trạng thái</Text>
                            <View style={styles.statusContainer}>
                                <TouchableOpacity
                                    style={[
                                        styles.statusButton,
                                        formData.status === 'active' && styles.statusButtonActive
                                    ]}
                                    onPress={() => setFormData(prev => ({ ...prev, status: 'active' }))}
                                >
                                    <Ionicons
                                        name={formData.status === 'active' ? "checkmark-circle" : "ellipse-outline"}
                                        size={20}
                                        color={formData.status === 'active' ? "#28a745" : "#999"}
                                    />
                                    <Text style={[
                                        styles.statusText,
                                        formData.status === 'active' && styles.statusTextActive
                                    ]}>Đang học</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[
                                        styles.statusButton,
                                        formData.status === 'inactive' && styles.statusButtonInactive
                                    ]}
                                    onPress={() => setFormData(prev => ({ ...prev, status: 'inactive' }))}
                                >
                                    <Ionicons
                                        name={formData.status === 'inactive' ? "checkmark-circle" : "ellipse-outline"}
                                        size={20}
                                        color={formData.status === 'inactive' ? "#dc3545" : "#999"}
                                    />
                                    <Text style={[
                                        styles.statusText,
                                        formData.status === 'inactive' && styles.statusTextInactive
                                    ]}>Nghỉ học</Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Số điện thoại */}
                        <TextInput
                            label="Số điện thoại"
                            value={formData.phone}
                            onChangeText={text => setFormData(prev => ({ ...prev, phone: text }))}
                            mode="outlined"
                            style={styles.input}
                            keyboardType="phone-pad"
                        />

                        {/* Địa chỉ */}
                        <TextInput
                            label="Địa chỉ"
                            value={formData.address}
                            onChangeText={text => setFormData(prev => ({ ...prev, address: text }))}
                            mode="outlined"
                            style={styles.input}
                            multiline
                            numberOfLines={2}
                        />

                        <Button
                            mode="contained"
                            onPress={handleCreateStudent}
                            loading={isLoading}
                            disabled={
                                isLoading ||
                                isSequenceDuplicate() ||
                                !formData.sequenceNumber ||
                                formData.sequenceNumber.length < 3
                            }
                            style={styles.createButton}
                        >
                            Tạo tài khoản
                        </Button>
                    </Card.Content>
                </Card>

                {/* Modal thêm/sửa Khoa/Ngành */}
                <Modal
                    animationType="slide"
                    transparent
                    visible={modalVisible}
                    onRequestClose={() => setModalVisible(false)}
                >
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <Text style={styles.modalTitle}>
                                {editingItem ? 'Sửa' : 'Thêm'} {modalType === 'faculty' ? 'Khoa' : 'Ngành'}
                            </Text>

                            <TextInput
                                label="Tên"
                                value={modalName}
                                onChangeText={setModalName}
                                mode="outlined"
                                style={styles.modalInput}
                            />

                            <TextInput
                                label="Mã"
                                value={modalCode}
                                onChangeText={setModalCode}
                                mode="outlined"
                                style={styles.modalInput}
                                autoCapitalize="characters"
                            />

                            {modalType === 'department' && (
                                <View style={styles.modalPicker}>
                                    <Text style={styles.modalPickerLabel}>Thuộc khoa</Text>
                                    <List.Section>
                                        <List.Accordion
                                            title={faculties.find(f => f._id === selectedFacultyIdForModal)?.name || 'Chọn khoa'}
                                        >
                                            {faculties.map(f => (
                                                <List.Item
                                                    key={f._id}
                                                    title={f.name}
                                                    description={f.code}
                                                    onPress={() => setSelectedFacultyIdForModal(f._id)}
                                                />
                                            ))}
                                        </List.Accordion>
                                    </List.Section>
                                </View>
                            )}

                            <View style={styles.modalButtons}>
                                <Button
                                    mode="outlined"
                                    onPress={() => {
                                        setModalVisible(false);
                                        setModalName('');
                                        setModalCode('');
                                        setEditingItem(null);
                                        setSelectedFacultyIdForModal('');
                                    }}
                                    style={styles.modalCancel}
                                >
                                    Hủy
                                </Button>
                                <Button
                                    mode="contained"
                                    onPress={handleSaveModal}
                                    style={styles.modalSave}
                                >
                                    {editingItem ? 'Cập nhật' : 'Thêm'}
                                </Button>
                            </View>
                        </View>
                    </View>
                </Modal>
            </ScrollView>
        </SafeAreaView>
    );
}