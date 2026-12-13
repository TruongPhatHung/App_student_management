// a_styles/style_exam_schedule.tsx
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

    // ===== Bộ lọc =====
    filterBar: {
        flexDirection: 'row',
        paddingHorizontal: 12,
        paddingVertical: 10,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef',
        gap: 8,
    },
    filterItem: {
        flex: 1,
    },
    filterLabel: {
        fontSize: 11,
        color: '#8a94a6',
        marginBottom: 4,
        fontWeight: '600',
    },

    // ===== Banner lỗi =====
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fffbe6',
        borderWidth: 1,
        borderColor: '#ffe58f',
        marginHorizontal: 12,
        marginTop: 10,
        padding: 10,
        borderRadius: 8,
        gap: 8,
    },
    errorBannerText: {
        flex: 1,
        fontSize: 12,
        color: '#ad6800',
    },

    // ===== Danh sách =====
    listContent: {
        padding: 12,
        paddingBottom: 32,
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 14,
        marginBottom: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#ff4d4f',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 10,
    },
    cardTitle: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#333',
    },
    cardSubtitle: {
        fontSize: 12,
        color: '#888',
        marginTop: 2,
    },
    examBadge: {
        backgroundColor: '#ff4d4f',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        marginLeft: 8,
    },
    examBadgeText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '600',
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 6,
        gap: 8,
    },
    infoText: {
        flex: 1,
        fontSize: 13,
        color: '#5b6b85',
    },
    infoTextWarning: {
        color: '#fa8c16',
        fontStyle: 'italic',
    },
    noteText: {
        fontSize: 12,
        color: '#888',
        fontStyle: 'italic',
        marginTop: 4,
    },
    cardActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        borderTopWidth: 1,
        borderTopColor: '#f1f3f5',
        marginTop: 10,
        paddingTop: 10,
        gap: 20,
    },
    actionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    actionBtnText: {
        fontSize: 13,
        color: '#1890ff',
        fontWeight: '500',
    },

    // ===== Trạng thái =====
    centerBox: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 60,
    },
    emptyText: {
        fontSize: 15,
        color: '#999',
        marginTop: 12,
        textAlign: 'center',
    },
    emptySubText: {
        fontSize: 12,
        color: '#bbb',
        marginTop: 4,
        textAlign: 'center',
    },

    // ===== Modal =====
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        paddingBottom: 28,
        maxHeight: '90%',
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
        flex: 1,
    },

    // ===== Form =====
    row: {
        flexDirection: 'row',
    },
    formGroup: {
        marginBottom: 14,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: '#5b6b85',
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 15,
        color: '#333',
        backgroundColor: '#fff',
        minHeight: 44,
    },
    inputTouchable: {
        justifyContent: 'center',
    },
    textArea: {
        minHeight: 70,
        textAlignVertical: 'top',
        paddingTop: 10,
    },
    pickerContainer: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        backgroundColor: '#fff',
        overflow: 'hidden',
        justifyContent: 'center',
        minHeight: 44,
    },
    picker: {
        height: 44,
        width: '100%',
    },
    pickerDoneButton: {
        alignSelf: 'flex-end',
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    pickerDoneText: {
        color: '#1890ff',
        fontSize: 15,
        fontWeight: '600',
    },
    periodSummary: {
        fontSize: 13,
        color: '#214D8A',
        fontWeight: '600',
        marginTop: -4,
        marginBottom: 10,
    },
    periodWarning: {
        fontSize: 12,
        color: '#fa8c16',
        marginTop: -6,
        marginBottom: 10,
    },

    // ===== Chọn cán bộ coi thi =====
    lecturerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
        gap: 12,
    },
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
        backgroundColor: '#1890ff',
        borderColor: '#1890ff',
    },
    lecturerName: {
        fontSize: 15,
        color: '#333',
    },
    lecturerMeta: {
        fontSize: 13,
        color: '#888',
        marginTop: 2,
    },

    // ===== Nút submit =====
    submitButton: {
        backgroundColor: '#214D8A',
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
        marginTop: 8,
        minHeight: 48,
        justifyContent: 'center',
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