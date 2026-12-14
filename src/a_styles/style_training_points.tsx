// a_styles/style_training_points.tsx
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    safeContainer: {
        flex: 1,
        backgroundColor: '#214D8A',
    },
    container: {
        flex: 1,
        backgroundColor: '#f5f6fa',
    },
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
        paddingHorizontal: 32,
    },

    // ===== Bộ lọc =====
    filtersContainer: {
        backgroundColor: '#fff',
        paddingHorizontal: 10,
        paddingTop: 10,
        paddingBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef',
    },
    filterRow: {
        flexDirection: 'row',
        marginBottom: 8,
        gap: 8,
    },
    filterBox: {
        flex: 1,
        backgroundColor: '#f7f8fa',
        borderWidth: 1,
        borderColor: '#e0e3e8',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
        minHeight: 46,
        justifyContent: 'center',
    },
    filterLabel: {
        fontSize: 10,
        color: '#8a94a6',
        fontWeight: '600',
        textTransform: 'uppercase',
        letterSpacing: 0.3,
    },
    filterValue: {
        fontSize: 13,
        color: '#333',
        fontWeight: '500',
        marginTop: 2,
    },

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

    // ===== Thẻ sinh viên =====
    listContent: {
        padding: 12,
        paddingBottom: 24,
        flexGrow: 1,
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#eaecef',
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
    },
    cardEdited: {
        borderColor: '#ffd666',
        backgroundColor: '#fffdf5',
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 8,
    },
    name: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#222',
    },
    code: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
    },

    // ===== Bốn ô tự tính =====
    statsRow: {
        flexDirection: 'row',
        backgroundColor: '#f7f8fa',
        borderRadius: 8,
        paddingVertical: 10,
        marginBottom: 10,
    },
    statBox: {
        flex: 1,
        alignItems: 'center',
    },
    statValue: {
        fontSize: 17,
        fontWeight: 'bold',
        color: '#214D8A',
    },
    statSub: {
        fontSize: 12,
        fontWeight: '400',
        color: '#8a94a6',
    },
    statLabel: {
        fontSize: 10,
        color: '#8a94a6',
        marginTop: 2,
    },
    noGrade: {
        fontSize: 12,
        color: '#fa8c16',
        fontStyle: 'italic',
        marginBottom: 8,
    },

    // ===== Nhập điểm rèn luyện =====
    conductRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#f1f3f5',
        paddingTop: 10,
        gap: 10,
    },
    conductLabel: {
        flex: 1,
        fontSize: 13,
        color: '#5b6b85',
        fontWeight: '500',
    },
    conductInput: {
        width: 62,
        height: 38,
        borderWidth: 1,
        borderColor: '#d9d9d9',
        borderRadius: 6,
        textAlign: 'center',
        fontSize: 15,
        fontWeight: '700',
        color: '#214D8A',
        backgroundColor: '#fafafa',
        paddingVertical: 0,
    },
    conductInputBad: {
        borderColor: '#ff4d4f',
        backgroundColor: '#fff1f0',
        color: '#a8071a',
    },
    conductChip: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
        minWidth: 84,
        alignItems: 'center',
    },
    conductChipText: {
        fontSize: 12,
        fontWeight: '600',
    },

    // ===== Thanh lưu =====
    saveBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#e9ecef',
        paddingHorizontal: 14,
        paddingVertical: 10,
        gap: 12,
    },
    saveInfo: {
        fontSize: 13,
        color: '#5b6b85',
        fontWeight: '500',
    },
    saveWarn: {
        fontSize: 11,
        color: '#a8071a',
        marginTop: 2,
    },
    saveButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#214D8A',
        borderRadius: 8,
        paddingHorizontal: 22,
        paddingVertical: 11,
        gap: 7,
        minHeight: 44,
        minWidth: 100,
    },
    saveButtonDisabled: {
        backgroundColor: '#9bb0cc',
    },
    saveButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },

    // ===== Modal bộ lọc =====
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#fff',
        width: '100%',
        maxHeight: '70%',
        borderRadius: 12,
        padding: 18,
    },
    modalTitle: {
        fontSize: 17,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 12,
        textAlign: 'center',
    },
    modalItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    modalItemSelected: {
        backgroundColor: '#e6f4ff',
        borderRadius: 6,
    },
    modalItemText: {
        flex: 1,
        fontSize: 14,
        color: '#444',
    },
    modalItemTextSelected: {
        color: '#1890ff',
        fontWeight: '600',
    },
    modalCloseBtn: {
        marginTop: 12,
        backgroundColor: '#f1f3f5',
        paddingVertical: 11,
        borderRadius: 8,
        alignItems: 'center',
    },
    modalCloseText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#333',
    },

    // ===== Bảng điểm chi tiết =====
    sheetOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    sheet: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 18,
        paddingBottom: 26,
        maxHeight: '92%',
    },
    sheetHandle: {
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#d9d9d9',
        alignSelf: 'center',
        marginBottom: 14,
    },
    sheetTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#222',
    },
    sheetSubtitle: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
        marginBottom: 14,
    },

    transcriptHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#eef2f9',
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 6,
        gap: 6,
    },
    thName: {
        flex: 1,
        fontSize: 11,
        fontWeight: '700',
        color: '#5b6b85',
        textTransform: 'uppercase',
    },
    thNarrow: {
        width: 44,
        fontSize: 11,
        fontWeight: '700',
        color: '#5b6b85',
        textAlign: 'center',
    },
    transcriptRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 9,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
        gap: 6,
    },
    tcName: {
        fontSize: 13,
        color: '#333',
    },
    tcCode: {
        fontSize: 11,
        color: '#b0b8c6',
        marginTop: 1,
    },
    tdNarrow: {
        width: 44,
        fontSize: 13,
        color: '#333',
        textAlign: 'center',
        fontWeight: '500',
    },
    tdLetter: {
        fontWeight: '700',
        color: '#214D8A',
    },

    sheetSummary: {
        backgroundColor: '#f7f8fa',
        borderRadius: 8,
        padding: 12,
        marginTop: 12,
        gap: 5,
    },
    sheetSummaryLine: {
        fontSize: 13,
        color: '#5b6b85',
    },
    bold: {
        fontWeight: '700',
        color: '#222',
    },

    // ===== Xếp loại cuối kỳ =====
    overallRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        marginTop: 10,
        gap: 8,
    },
    overallLabel: {
        flex: 1,
        fontSize: 13,
        color: '#5b6b85',
        fontWeight: '500',
    },
    overallValue: {
        fontSize: 15,
        fontWeight: '700',
    },
    overallReason: {
        fontSize: 11,
        color: '#8a94a6',
        fontStyle: 'italic',
        marginTop: 5,
        textAlign: 'right',
    },
    sheetOverall: {
        borderRadius: 10,
        borderWidth: 1.5,
        padding: 14,
        marginTop: 10,
        alignItems: 'center',
    },
    sheetOverallLabel: {
        fontSize: 11,
        color: '#8a94a6',
        fontWeight: '700',
        letterSpacing: 0.6,
    },
    sheetOverallValue: {
        fontSize: 24,
        fontWeight: 'bold',
        marginTop: 4,
    },
    sheetOverallNote: {
        fontSize: 11,
        color: '#8a94a6',
        fontStyle: 'italic',
        marginTop: 4,
        textAlign: 'center',
    },
});