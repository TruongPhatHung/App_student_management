// a_styles/style_lecturer_stats.tsx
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
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 70,
    },
    emptyText: {
        fontSize: 15,
        color: '#999',
        marginTop: 12,
        textAlign: 'center',
        paddingHorizontal: 30,
    },
    emptySubText: {
        fontSize: 12,
        color: '#bbb',
        marginTop: 4,
        textAlign: 'center',
        paddingHorizontal: 40,
    },
    listContent: {
        padding: 12,
        paddingBottom: 32,
        backgroundColor: '#f8f9fa',
        flexGrow: 1,
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fffbe6',
        borderWidth: 1,
        borderColor: '#ffe58f',
        padding: 10,
        borderRadius: 8,
        marginBottom: 12,
        gap: 8,
    },
    errorBannerText: {
        flex: 1,
        fontSize: 12,
        color: '#ad6800',
    },

    // ===== Thẻ lớp học phần =====
    classCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 14,
        marginBottom: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#214D8A',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    className: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 4,
    },
    classMeta: {
        fontSize: 12,
        color: '#5b6b85',
        marginTop: 2,
    },

    // ===== Cảnh báo tổng =====
    alertBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fde2e2',
        paddingHorizontal: 14,
        paddingVertical: 10,
        gap: 8,
    },
    alertText: {
        flex: 1,
        fontSize: 13,
        color: '#a8071a',
        fontWeight: '500',
    },

    // ===== Bộ lọc =====
    filterBar: {
        backgroundColor: '#fff',
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef',
    },
    filterInfo: {
        fontSize: 12,
        color: '#8a94a6',
        marginBottom: 8,
    },
    filterToggle: {
        alignSelf: 'flex-start',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
        backgroundColor: '#f1f3f5',
    },
    filterToggleActive: {
        backgroundColor: '#214D8A',
    },
    filterToggleText: {
        fontSize: 12,
        color: '#5b6b85',
    },
    filterToggleTextActive: {
        color: '#fff',
        fontWeight: '600',
    },

    // ===== Thẻ sinh viên =====
    studentCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 14,
        marginBottom: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#52c41a',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    studentCardDanger: {
        borderLeftColor: '#ff4d4f',
    },
    studentHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    studentName: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#333',
    },
    studentCode: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
    },
    banChip: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        marginLeft: 8,
    },
    banChipText: {
        fontSize: 11,
        fontWeight: '600',
    },

    numbersRow: {
        flexDirection: 'row',
        marginBottom: 8,
    },
    numberBox: {
        flex: 1,
        alignItems: 'center',
    },
    numberValue: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    numberLabel: {
        fontSize: 10,
        color: '#8a94a6',
        marginTop: 2,
    },
    rateText: {
        fontSize: 12,
        color: '#5b6b85',
    },

    proposeButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#dc3545',
        borderRadius: 8,
        paddingVertical: 10,
        marginTop: 12,
        gap: 7,
    },
    proposeButtonText: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '600',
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
        paddingBottom: 28,
        maxHeight: '88%',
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
        fontSize: 19,
        fontWeight: 'bold',
        color: '#333',
    },
    modalSubtitle: {
        fontSize: 13,
        color: '#888',
        marginTop: 2,
        marginBottom: 16,
    },
    summaryBox: {
        backgroundColor: '#fff7e6',
        borderRadius: 8,
        padding: 12,
        marginBottom: 16,
    },
    summaryLine: {
        fontSize: 12,
        color: '#5b6b85',
    },
    summaryHighlight: {
        fontSize: 15,
        color: '#a8071a',
        fontWeight: '700',
        marginTop: 6,
    },
    summaryNote: {
        fontSize: 11,
        color: '#8a94a6',
        fontStyle: 'italic',
        marginTop: 4,
    },
    noteLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: '#5b6b85',
        marginBottom: 6,
    },
    noteInput: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 14,
        color: '#333',
        minHeight: 70,
        textAlignVertical: 'top',
        marginBottom: 12,
    },
    warnText: {
        fontSize: 12,
        color: '#8a94a6',
        fontStyle: 'italic',
        marginBottom: 14,
    },
    confirmButton: {
        backgroundColor: '#dc3545',
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 48,
    },
    confirmButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    cancelButton: {
        alignItems: 'center',
        paddingVertical: 14,
        marginTop: 4,
    },
    cancelButtonText: {
        fontSize: 15,
        color: '#888',
        fontWeight: '500',
    },
});