// a_styles/style_grade_entry.tsx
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
        paddingBottom: 6,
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
    filterBoxDisabled: {
        opacity: 0.5,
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
    looseNote: {
        fontSize: 11,
        color: '#fa8c16',
        fontStyle: 'italic',
        marginBottom: 4,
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

    // ===== Thẻ lớp học phần (màn giảng viên) =====
    classListContent: {
        padding: 12,
        paddingBottom: 32,
        flexGrow: 1,
    },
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

    // ===== Cảnh báo cấm thi =====
    banNote: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fde2e2',
        paddingHorizontal: 14,
        paddingVertical: 9,
        gap: 8,
    },
    banNoteText: {
        flex: 1,
        fontSize: 12,
        color: '#a8071a',
        fontWeight: '500',
    },

    // ===== Tiêu đề cột =====
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#eef2f9',
        paddingHorizontal: 12,
        paddingVertical: 8,
        gap: 8,
    },
    headerIndex: {
        width: 22,
        fontSize: 11,
        color: '#5b6b85',
        fontWeight: '700',
    },
    headerName: {
        flex: 1,
        fontSize: 11,
        color: '#5b6b85',
        fontWeight: '700',
        textTransform: 'uppercase',
    },
    headerScore: {
        width: 56,
        fontSize: 11,
        color: '#5b6b85',
        fontWeight: '700',
        textAlign: 'center',
    },
    headerAvg: {
        width: 40,
        fontSize: 11,
        color: '#5b6b85',
        fontWeight: '700',
        textAlign: 'center',
    },

    // ===== Dòng nhập điểm =====
    listContent: {
        paddingBottom: 24,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
        gap: 8,
    },
    rowEdited: {
        backgroundColor: '#fffbe6',
    },
    rowIndex: {
        width: 22,
        fontSize: 12,
        color: '#b0b8c6',
    },
    rowName: {
        fontSize: 14,
        color: '#333',
        fontWeight: '500',
    },
    rowCode: {
        fontSize: 11,
        color: '#8a94a6',
        marginTop: 1,
    },
    scoreInput: {
        width: 56,
        height: 38,
        borderWidth: 1,
        borderColor: '#d9d9d9',
        borderRadius: 6,
        textAlign: 'center',
        fontSize: 15,
        fontWeight: '600',
        color: '#214D8A',
        backgroundColor: '#fafafa',
        paddingVertical: 0,
    },
    scoreInputBad: {
        borderColor: '#ff4d4f',
        backgroundColor: '#fff1f0',
        color: '#a8071a',
    },
    /** Ô điểm cuối kỳ của sinh viên bị cấm thi */
    scoreInputLocked: {
        backgroundColor: '#fde2e2',
        borderColor: '#ffa39e',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avgText: {
        width: 40,
        textAlign: 'center',
        fontSize: 14,
        fontWeight: '700',
        color: '#237804',
    },
    avgFail: {
        color: '#a8071a',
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

    // ===== Modal chọn bộ lọc =====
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
});