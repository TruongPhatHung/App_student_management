// a_styles/style_lecturer_profile.tsx
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    safeContainer: {
        flex: 1,
        backgroundColor: '#214D8A',
    },
    container: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },
    centerBox: {
        flex: 1,
        backgroundColor: '#f8f9fa',
        alignItems: 'center',
        justifyContent: 'center',
    },

    // ===== Banner lỗi =====
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fffbe6',
        borderWidth: 1,
        borderColor: '#ffe58f',
        marginHorizontal: 16,
        marginTop: 12,
        padding: 10,
        borderRadius: 8,
        gap: 8,
    },
    errorBannerText: {
        flex: 1,
        fontSize: 12,
        color: '#ad6800',
    },

    // ===== Thẻ đầu trang =====
    profileCard: {
        backgroundColor: '#fff',
        alignItems: 'center',
        paddingVertical: 24,
        paddingHorizontal: 16,
        marginBottom: 12,
    },
    avatar: {
        width: 76,
        height: 76,
        borderRadius: 38,
        backgroundColor: '#214D8A',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    avatarText: {
        color: '#fff',
        fontSize: 30,
        fontWeight: 'bold',
    },
    profileName: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
        textAlign: 'center',
    },
    profileCode: {
        fontSize: 13,
        color: '#8a94a6',
        marginTop: 4,
    },
    profileFaculty: {
        fontSize: 13,
        color: '#5b6b85',
        marginTop: 2,
    },

    // ===== Khối thông tin =====
    section: {
        backgroundColor: '#fff',
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginBottom: 12,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: '#214D8A',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 10,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
    },
    infoIcon: {
        width: 26,
    },
    infoLabel: {
        fontSize: 13,
        color: '#8a94a6',
        width: 92,
    },
    infoValue: {
        flex: 1,
        fontSize: 14,
        color: '#333',
        fontWeight: '500',
        textAlign: 'right',
    },

    // ===== Nút hành động =====
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        paddingHorizontal: 16,
        paddingVertical: 16,
        marginBottom: 1,
        gap: 12,
    },
    actionButtonText: {
        flex: 1,
        fontSize: 15,
        color: '#333',
        fontWeight: '500',
    },
    logoutButton: {
        marginTop: 12,
    },
    hintText: {
        fontSize: 12,
        color: '#b0b8c6',
        textAlign: 'center',
        marginTop: 20,
        paddingHorizontal: 32,
    },

    // ===== Form đổi mật khẩu =====
    formContent: {
        padding: 16,
        paddingBottom: 40,
    },
    noteBox: {
        flexDirection: 'row',
        backgroundColor: '#eef2f9',
        borderRadius: 8,
        padding: 12,
        marginBottom: 20,
        gap: 10,
    },
    noteText: {
        flex: 1,
        fontSize: 12,
        color: '#214D8A',
        lineHeight: 17,
    },
    formGroup: {
        marginBottom: 16,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: '#5b6b85',
        marginBottom: 6,
    },
    passwordWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        backgroundColor: '#fff',
        minHeight: 46,
        paddingRight: 12,
    },
    passwordInput: {
        flex: 1,
        fontSize: 15,
        color: '#333',
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    eyeButton: {
        paddingLeft: 4,
    },
    fieldWarning: {
        fontSize: 12,
        color: '#fa8c16',
        marginTop: 5,
    },
    submitButton: {
        backgroundColor: '#214D8A',
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 10,
        minHeight: 48,
    },
    submitButtonDisabled: {
        backgroundColor: '#9bb0cc',
    },
    submitButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
});