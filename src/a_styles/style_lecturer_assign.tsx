import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    safeContainer: {
        flex: 1,
        backgroundColor: '#214D8A',
    },
    body: {
        flex: 1,
        backgroundColor: '#f8f9fa',
    },

    // ===== Tab =====
    tabBar: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef',
    },
    tab: {
        flex: 1,
        paddingVertical: 14,
        alignItems: 'center',
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    tabActive: {
        borderBottomColor: '#6C63FF',
    },
    tabText: {
        fontSize: 14,
        color: '#888',
        fontWeight: '500',
    },
    tabTextActive: {
        color: '#6C63FF',
        fontWeight: '700',
    },

    // ===== Chọn giảng viên =====
    lecturerPicker: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        marginHorizontal: 16,
        marginTop: 12,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e9ecef',
    },
    pickerLabel: {
        fontSize: 15,
        fontWeight: '600',
        color: '#333',
    },
    pickerSub: {
        fontSize: 12,
        color: '#6C63FF',
        marginTop: 2,
    },
    countText: {
        fontSize: 12,
        color: '#888',
        marginHorizontal: 20,
        marginTop: 12,
    },

    // ===== Thẻ lịch =====
    card: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 14,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    cardTop: {
        flexDirection: 'row',
    },
    dateBox: {
        width: 54,
        height: 54,
        borderRadius: 10,
        backgroundColor: '#eef2f9',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    dateBoxDay: {
        fontSize: 12,
        fontWeight: '700',
        color: '#214D8A',
    },
    dateBoxDate: {
        fontSize: 13,
        color: '#5b6b85',
        marginTop: 2,
    },
    cardInfo: {
        flex: 1,
    },
    courseName: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#333',
    },
    courseCode: {
        fontSize: 12,
        color: '#6C63FF',
        marginTop: 2,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 6,
        flexWrap: 'wrap',
    },
    metaText: {
        fontSize: 12,
        color: '#666',
        marginRight: 8,
    },

    // ===== Nút hành động =====
    assignButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: '#6C63FF',
        paddingVertical: 10,
        borderRadius: 8,
        marginTop: 12,
    },
    assignButtonText: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '600',
    },
    unassignButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: '#fde8e8',
        paddingVertical: 10,
        borderRadius: 8,
        marginTop: 12,
    },
    unassignButtonText: {
        color: '#dc3545',
        fontSize: 13,
        fontWeight: '600',
    },

    // ===== Trạng thái rỗng =====
    centerBox: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
    },
    emptyText: {
        fontSize: 14,
        color: '#999',
        marginTop: 12,
        textAlign: 'center',
    },

    // ===== Modal =====
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalSheet: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        paddingBottom: 30,
    },
    modalHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#d9d9d9',
        alignSelf: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
    },
    modalSubtitle: {
        fontSize: 13,
        color: '#888',
        marginTop: 4,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#f8f9fa',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#e9ecef',
        paddingHorizontal: 12,
        marginTop: 14,
        marginBottom: 8,
    },
    searchInput: {
        flex: 1,
        paddingVertical: 10,
        fontSize: 14,
        color: '#333',
    },
    lecturerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
    },
    lecturerAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#6C63FF',
        justifyContent: 'center',
        alignItems: 'center',
    },
    lecturerAvatarText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    lecturerName: {
        fontSize: 15,
        fontWeight: '600',
        color: '#333',
    },
    lecturerMeta: {
        fontSize: 12,
        color: '#888',
        marginTop: 2,
    },
    modalEmpty: {
        fontSize: 13,
        color: '#999',
        textAlign: 'center',
        paddingVertical: 30,
    },
    closeButton: {
        marginTop: 16,
        backgroundColor: '#f1f3f5',
        paddingVertical: 13,
        borderRadius: 10,
        alignItems: 'center',
    },
    closeButtonText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#333',
    },
    // ===== Ca thi =====
    examBadge: {
        backgroundColor: '#ff4d4f',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
        marginLeft: 8,
    },
    examBadgeText: {
        color: '#fff',
        fontSize: 10,
        fontWeight: '600',
    },

    // ===== Chọn nhiều cán bộ coi thi =====
    checkbox: {
        width: 20,
        height: 20,
        borderRadius: 4,
        borderWidth: 1.5,
        borderColor: '#ccc',
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxChecked: {
        backgroundColor: '#6C63FF',
        borderColor: '#6C63FF',
    },
    confirmButton: {
        backgroundColor: '#6C63FF',
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 12,
        minHeight: 48,
    },
    confirmButtonDisabled: {
        backgroundColor: '#b9b5e8',
    },
    confirmButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
});