// app/lecturer/dashboard.tsx
import { useAuth } from '@/contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Image, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_lecturer_dashboard';

interface MenuItem {
    title: string;
    desc: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    route: string;
}

const MENU_ITEMS: MenuItem[] = [
    {
        title: 'Lớp giảng dạy',
        desc: 'Danh sách lớp bạn phụ trách',
        icon: 'people-outline',
        color: '#4A90E2',
        route: '/lecturer/my-classes',
    },
    {
        title: 'Điểm danh',
        desc: 'Mở phiên điểm danh buổi học',
        icon: 'checkmark-done-circle',
        color: '#24cd37',
        route: '/lecturer/attendance',
    },
    {
        title: 'Nhập điểm',
        desc: 'Điểm giữa kỳ và cuối kỳ',
        icon: 'create-outline',
        color: '#f92408',
        route: '/lecturer/grade-entry',
    },
    {
        title: 'Lịch giảng dạy',
        desc: 'Xem lịch dạy theo tuần',
        icon: 'calendar-outline',
        color: '#ef6b0c',
        route: '/lecturer/schedule',
    },
];

export default function LecturerDashboard() {
    const { user, logout } = useAuth();
    const [currentDate, setCurrentDate] = useState('');
    const [showProfileMenu, setShowProfileMenu] = useState(false);

    const userName = user?.fullName || user?.username || 'Giảng viên';
    const avatar = user?.avatar ;

    useEffect(() => {
        const now = new Date();
        const options: Intl.DateTimeFormatOptions = {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        };
        setCurrentDate(now.toLocaleDateString('vi-VN', options));
    }, []);

    const handleLogout = async () => {
        try {
            await logout();
            router.replace('/login');
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    const toggleProfileMenu = () => setShowProfileMenu(!showProfileMenu);

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top', 'right']}>
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerLeft}>
                        <Text style={styles.greeting} numberOfLines={1}>
                            {userName.toUpperCase()} - GIẢNG VIÊN
                        </Text>
                        <Text style={styles.dateText}>{currentDate}</Text>
                    </View>
                    <View style={styles.headerRight}>
                        <TouchableOpacity style={styles.notificationButton}>
                            <Ionicons name="notifications-outline" size={28} color="#ffffff" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={toggleProfileMenu}>
                            <Image source={{ uri: avatar }} style={styles.avatar} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Body */}
                <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
                    <View style={styles.sectionHeader}>
                        <Ionicons name="grid-outline" size={24} color="#6C63FF" />
                        <Text style={styles.sectionTitle}>Trang chủ</Text>
                    </View>

                    <View style={styles.menuGrid}>
                        {MENU_ITEMS.map((item) => (
                            <TouchableOpacity
                                key={item.route}
                                style={styles.menuCard}
                                activeOpacity={0.7}
                                onPress={() => router.push(item.route as any)}
                            >
                                <View style={styles.menuIconWrapper}>
                                    <Ionicons name={item.icon} size={32} color={item.color} />
                                </View>
                                <Text style={styles.menuTitle}>{item.title}</Text>
                                <Text style={styles.menuDesc}>{item.desc}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </ScrollView>

                {/* Profile Menu Popup */}
                {showProfileMenu && (
                    <TouchableOpacity
                        style={styles.overlay}
                        activeOpacity={1}
                        onPress={toggleProfileMenu}
                    >
                        <View style={styles.profileMenu}>
                            <View style={styles.profileHeader}>
                                <Image source={{ uri: avatar }} style={styles.profileAvatar} />
                                <View style={styles.profileTextWrap}>
                                    <Text style={styles.profileName} numberOfLines={1}>
                                        {userName}
                                    </Text>
                                    <Text style={styles.profileRole}>Giảng viên</Text>
                                </View>
                            </View>

                            <TouchableOpacity
                                style={styles.menuItem}
                                onPress={() => router.push('/lecturer/LecturerProfileScreen' as any)}
                            >
                                <Ionicons name="person-outline" size={22} color="#333" />
                                <Text style={styles.menuItemText}>Thông tin cá nhân</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.menuItem}
                                onPress={() => router.push('/lecturer/LE_ChangePasswordScreen' as any)}
                            >
                                <Ionicons name="lock-closed-outline" size={22} color="#333" />
                                <Text style={styles.menuItemText}>Đổi mật khẩu</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.menuItem, styles.logoutItem]}
                                onPress={handleLogout}
                            >
                                <Ionicons name="log-out-outline" size={22} color="#dc3545" />
                                <Text style={[styles.menuItemText, styles.logoutText]}>Đăng xuất</Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                )}

                {/* Footer */}
                <View style={styles.footer}>
                    <TouchableOpacity
                        style={styles.footerItem}
                        onPress={() => router.push('/lecturer/dashboard' as any)}
                    >
                        <Ionicons name="home" size={28} color="#6C63FF" />
                        <Text style={[styles.footerLabel, styles.footerLabelActive]}>Trang chủ</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.footerItem} onPress={toggleProfileMenu}>
                        <Ionicons name="person-outline" size={28} color="#888" />
                        <Text style={styles.footerLabel}>Cá nhân</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}