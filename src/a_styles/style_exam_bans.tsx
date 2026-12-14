// a_styles/style_exam_bans.tsx
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    safeContainer: {
        flex: 1,
        backgroundColor: '#214D8A',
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
        paddingHorizontal: 40,
    },

    // ===== Tổng quan =====
    overviewRow: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef',
    },
    overviewBox: {
        flex: 1,
        alignItems: 'center',
    },
    overviewNumber: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#ad6800',
    },
    overviewLabel: {
        fontSize: 10,
        color: '#8a94a6',
        marginTop: 2,
        textAlign: 'center',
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
        paddingVertical: 12,
        alignItems: 'center',
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    tabActive: {
        borderBottomColor: '#214D8A',
    },
    tabText: {
        fontSize: 13,
        color: '#8a94a6',
        fontWeight: '500',
    },
    tabTextActive: {
        color: '#214D8A',
        fontWeight: '700',
    },

    // ===== Lọc học kỳ =====
    semesterBar: {
        backgroundColor: '#fff',
        maxHeight: 48,
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef',
    },
    semesterBarContent: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        gap: 8,
        alignItems: 'center',
    },
    semesterChip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 14,
        backgroundColor: '#f1f3f5',
    },
    semesterChipActive: {
        backgroundColor: '#214D8A',
    },
    semesterChipText: {
        fontSize: 12,
        color: '#5b6b85',
    },
    semesterChipTextActive: {
        color: '#fff',
        fontWeight: '600',
    },

    // ===== Danh sách =====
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
    card: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 14,
        marginBottom: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#fa8c16',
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
    studentName: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#333',
    },
    studentMeta: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
    },
    statusChip: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        marginLeft: 8,
    },
    statusChipText: {
        fontSize: 11,
        fontWeight: '600',
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
        gap: 7,
    },
    infoText: {
        flex: 1,
        fontSize: 13,
        color: '#5b6b85',
    },

    // ===== Khối số liệu vắng =====
    absentBox: {
        backgroundColor: '#fff7e6',
        borderRadius: 8,
        padding: 10,
        marginBottom: 8,
    },
    absentMain: {
        fontSize: 13,
        color: '#5b6b85',
    },
    absentNumber: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#a8071a',
    },
    absentSub: {
        fontSize: 11,
        color: '#8a94a6',
        marginTop: 4,
    },
    absentWarn: {
        fontSize: 12,
        color: '#a8071a',
        fontWeight: '600',
        marginTop: 4,
    },
    proposedText: {
        fontSize: 11,
        color: '#b0b8c6',
        fontStyle: 'italic',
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
        maxHeight: '90%',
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
        marginBottom: 14,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 9,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
    },
    detailRowHighlight: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 11,
        paddingHorizontal: 10,
        backgroundColor: '#fde2e2',
        borderRadius: 8,
        marginTop: 8,
        marginBottom: 12,
    },
    detailLabel: {
        fontSize: 13,
        color: '#8a94a6',
        width: 118,
    },
    detailValue: {
        flex: 1,
        fontSize: 14,
        color: '#333',
        fontWeight: '500',
    },
    detailValueDanger: {
        color: '#a8071a',
        fontWeight: '700',
    },
    reasonBox: {
        backgroundColor: '#f8f9fa',
        borderRadius: 8,
        padding: 12,
        marginBottom: 12,
    },
    reasonLabel: {
        fontSize: 11,
        color: '#8a94a6',
        marginBottom: 4,
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    reasonText: {
        fontSize: 13,
        color: '#333',
        lineHeight: 19,
    },

    // ===== Duyệt =====
    noteLabel: {
        fontSize: 13,
        fontWeight: '600',
        color: '#5b6b85',
        marginTop: 16,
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
        minHeight: 64,
        textAlignVertical: 'top',
        marginBottom: 14,
    },
    banButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#dc3545',
        borderRadius: 10,
        paddingVertical: 14,
        gap: 8,
        minHeight: 48,
    },
    banButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
    rejectButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#dff0d8',
        borderRadius: 10,
        paddingVertical: 14,
        marginTop: 10,
        gap: 8,
        minHeight: 48,
    },
    rejectButtonText: {
        color: '#237804',
        fontSize: 15,
        fontWeight: '600',
    },
    buttonDisabled: {
        opacity: 0.6,
    },

    // ===== Đã xử lý =====
    reviewedBox: {
        backgroundColor: '#f8f9fa',
        borderRadius: 8,
        padding: 12,
        marginTop: 12,
    },
    reviewedLabel: {
        fontSize: 13,
        color: '#333',
        fontWeight: '600',
    },
    reviewedTime: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
    },
    reviewedNote: {
        fontSize: 13,
        color: '#5b6b85',
        marginTop: 8,
        fontStyle: 'italic',
    },

    cancelButton: {
        alignItems: 'center',
        paddingVertical: 14,
        marginTop: 6,
    },
    cancelButtonText: {
        fontSize: 15,
        color: '#888',
        fontWeight: '500',
    },
});