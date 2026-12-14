// components/AppHeader.tsx
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { goBackOr } from '../utils/confirm';

export interface HeaderAction {
    /** Tên icon Ionicons, VD: 'refresh-outline', 'add', 'search-outline' */
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
    /** Số hiển thị trên badge đỏ. Bỏ qua nếu không cần. */
    badge?: number;
}

interface AppHeaderProps {
    /** Dòng chữ lớn. VD: 'Quản lý giảng viên' */
    title: string;
    /** Dòng chữ nhỏ bên dưới. VD: ngày hiện tại, số bản ghi */
    subtitle?: string;
    /** Hiện nút mũi tên quay lại. Mặc định true. */
    showBack?: boolean;
    /**
     * Màn hình quay về khi không lùi được (mở thẳng URL trên web).
     * Bắt buộc khi showBack = true.
     */
    backFallback?: string;
    /** Hàm quay lại tự định nghĩa. Nếu có thì dùng thay cho backFallback. */
    onBack?: () => void;
    /** Tối đa 3 nút bên phải. */
    actions?: HeaderAction[];
}

export default function AppHeader({
    title,
    subtitle,
    showBack = true,
    backFallback = '/admin/dashboard',
    onBack,
    actions = [],
}: AppHeaderProps) {
    const handleBack = () => {
        if (onBack) {
            onBack();
        } else {
            goBackOr(backFallback);
        }
    };

    return (
        <View style={styles.header}>
            {showBack && (
                <TouchableOpacity onPress={handleBack} hitSlop={10} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={26} color="#ffffff" />
                </TouchableOpacity>
            )}

            <View style={styles.titleWrap}>
                <Text style={styles.title} numberOfLines={1}>
                    {title}
                </Text>
                {subtitle ? (
                    <Text style={styles.subtitle} numberOfLines={1}>
                        {subtitle}
                    </Text>
                ) : null}
            </View>

            <View style={styles.actions}>
                {actions.slice(0, 3).map((action, index) => (
                    <TouchableOpacity
                        key={`${action.icon}-${index}`}
                        onPress={action.onPress}
                        hitSlop={10}
                        style={styles.actionButton}
                    >
                        <Ionicons name={action.icon} size={24} color="#ffffff" />
                        {action.badge && action.badge > 0 ? (
                            <View style={styles.badge}>
                                <Text style={styles.badgeText}>
                                    {action.badge > 99 ? '99+' : action.badge}
                                </Text>
                            </View>
                        ) : null}
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        backgroundColor: '#214D8A',
        paddingHorizontal: 16,
        paddingTop: 10,
        paddingBottom: 16,
        flexDirection: 'row',
        alignItems: 'center',
    },
    backButton: {
        marginRight: -12,
    },
    titleWrap: {
        flex: 1,
    },
    title: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#ffffff',
        textAlign:'center'   
    },
    subtitle: {
        fontSize: 12,
        color: '#ffffff',
        opacity: 0.85,
        marginTop: 2,
         textAlign:'center'  
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    actionButton: {
        position: 'relative',
        padding: 2,
    },
    badge: {
        position: 'absolute',
        top: -4,
        right: -6,
        backgroundColor: '#dc3545',
        borderRadius: 10,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 4,
        justifyContent: 'center',
        alignItems: 'center',
    },
    badgeText: {
        color: '#fff',
        fontSize: 10,
        fontWeight: 'bold',
    },
});