// a_styles/style_lecturer_attendance.tsx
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

    // ===== Thẻ buổi dạy =====
    scheduleCard: {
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
    scheduleCourse: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 6,
    },
    scheduleMeta: {
        fontSize: 13,
        color: '#5b6b85',
        marginBottom: 2,
    },
    openButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#214D8A',
        borderRadius: 8,
        paddingVertical: 11,
        marginTop: 12,
        gap: 8,
    },
    openButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },

    // ===== Thẻ mã điểm danh =====
    codeCard: {
        backgroundColor: '#fff',
        alignItems: 'center',
        paddingVertical: 24,
        paddingHorizontal: 16,
        marginBottom: 12,
    },
    qrWrap: {
        padding: 12,
        backgroundColor: '#fff',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e9ecef',
    },
    codeLabel: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 18,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    codeValue: {
        fontSize: 38,
        fontWeight: 'bold',
        color: '#214D8A',
        letterSpacing: 8,
        marginTop: 4,
    },
    countdownRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
        gap: 5,
    },
    countdownText: {
        fontSize: 12,
        color: '#8a94a6',
    },
    codeHint: {
        fontSize: 12,
        color: '#b0b8c6',
        marginTop: 10,
        textAlign: 'center',
    },

    // ===== Thống kê nhanh =====
    countsRow: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        paddingVertical: 14,
        marginBottom: 12,
    },
    countBox: {
        flex: 1,
        alignItems: 'center',
    },
    countNumber: {
        fontSize: 22,
        fontWeight: 'bold',
    },
    countLabel: {
        fontSize: 11,
        color: '#8a94a6',
        marginTop: 2,
    },

    // ===== Danh sách lớp =====
    rosterSection: {
        backgroundColor: '#fff',
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    sectionTitle: {
        fontSize: 13,
        fontWeight: '700',
        color: '#214D8A',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    sectionHint: {
        fontSize: 11,
        color: '#b0b8c6',
        marginTop: 2,
        marginBottom: 8,
    },
    rosterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 11,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
        gap: 10,
    },
    rosterName: {
        fontSize: 14,
        color: '#333',
        fontWeight: '500',
    },
    rosterCode: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
    },
    statusChip: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        minWidth: 72,
        alignItems: 'center',
    },
    statusChipText: {
        fontSize: 11,
        fontWeight: '600',
    },

    // ===== Nút đóng phiên =====
    closeSessionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#dc3545',
        borderRadius: 10,
        paddingVertical: 14,
        margin: 16,
        gap: 8,
        minHeight: 48,
    },
    closeSessionText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },

    // ===== Modal sửa tay =====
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
        marginTop: 2,
        marginBottom: 14,
    },
    noteInput: {
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingTop: 10,
        paddingBottom: 10,
        fontSize: 14,
        color: '#333',
        minHeight: 60,
        textAlignVertical: 'top',
        marginBottom: 14,
    },
    statusOption: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        borderRadius: 10,
        paddingHorizontal: 16,
        paddingVertical: 13,
        marginBottom: 8,
    },
    statusOptionText: {
        fontSize: 15,
        fontWeight: '600',
    },
    cancelButton: {
        alignItems: 'center',
        paddingVertical: 13,
        marginTop: 4,
    },
    cancelButtonText: {
        fontSize: 15,
        color: '#888',
        fontWeight: '500',
    },
});