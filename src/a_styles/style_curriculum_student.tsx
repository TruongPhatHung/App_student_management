// a_styles/style_curriculum_student.tsx
import { StyleSheet } from 'react-native';
import { SHADOW } from '../utils/shadow';

export const styles = StyleSheet.create({
        safeContainer: {
        flex: 1,
        backgroundColor: '#214D8A',   // cùng màu header, phần trên nốt ruồi liền mạch
    },
    container: { flex: 1, backgroundColor: '#f2f4f8'  },
    centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
    loadingText: { fontSize: 14, color: '#8a94a6' },

    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#fff1f0',
        borderWidth: 1,
        borderColor: '#ffccc7',
        marginHorizontal: 14,
        marginTop: 12,
        padding: 11,
        borderRadius: 11,
    },
    errorText: { flex: 1, fontSize: 12.5, color: '#a8071a' },

    // ===== Tiến độ =====
    summaryCard: {
        backgroundColor: '#fff',
        marginHorizontal: 14,
        marginTop: 14,
        borderRadius: 14,
        padding: 15,
        ...SHADOW.card,
    },
    summaryRow: { flexDirection: 'row', alignItems: 'center' },
    summaryItem: { flex: 1, alignItems: 'center' },
    summaryNumber: { fontSize: 20, fontWeight: 'bold', color: '#214D8A' },
    summaryLabel: { fontSize: 10.5, color: '#8a94a6', marginTop: 2 },
    summaryDivider: { width: 1, height: 28, backgroundColor: '#e9ecf2' },

    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 16,
        marginBottom: 7,
    },
    progressLabel: { fontSize: 12.5, color: '#5b6b85', fontWeight: '600' },
    progressPercent: { fontSize: 15, fontWeight: 'bold', color: '#237804' },

    progressBar: {
        height: 9,
        backgroundColor: '#eef2f9',
        borderRadius: 5,
        overflow: 'hidden',
    },
    // Lớp dưới: đã qua + đang học
    progressFillPending: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        backgroundColor: '#ffd591',
        borderRadius: 5,
    },
    // Lớp trên: chỉ phần đã qua
    progressFill: {
        position: 'absolute',
        left: 0,
        top: 0,
        bottom: 0,
        backgroundColor: '#52c41a',
        borderRadius: 5,
    },
    progressNote: { fontSize: 11, color: '#d46b08', marginTop: 7 },

    // ===== Danh sách =====
    listHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginHorizontal: 16,
        marginTop: 20,
        marginBottom: 8,
    },
    listTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a1a2e' },
    expandAllText: { fontSize: 13, color: '#214D8A', fontWeight: '600' },

    semesterCard: {
        backgroundColor: '#fff',
        marginHorizontal: 14,
        marginBottom: 9,
        borderRadius: 13,
        borderWidth: 1,
        borderColor: '#e9ecf2',
        overflow: 'hidden',
    },
    semesterHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        padding: 14,
    },
    semesterDot: {
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: '#c3d0e4',
    },
    semesterTitle: { fontSize: 14.5, fontWeight: '700', color: '#1a1a2e' },
    semesterStats: { fontSize: 11.5, color: '#8a94a6', marginTop: 3 },

    semesterBody: {
        paddingHorizontal: 12,
        paddingBottom: 12,
        borderTopWidth: 1,
        borderTopColor: '#f1f3f7',
        paddingTop: 11,
    },

    subjectCard: {
        backgroundColor: '#f7f9fc',
        borderRadius: 10,
        padding: 12,
        marginBottom: 8,
        borderLeftWidth: 3,
    },
    subjectTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
    subjectName: { fontSize: 13.5, fontWeight: '600', color: '#1a1a2e', lineHeight: 19 },
    subjectCode: { fontSize: 11, color: '#8a94a6', marginTop: 3 },

    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 9,
    },
    statusText: { fontSize: 10.5, fontWeight: '700' },

    scoreRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 9 },
    scoreLabel: { fontSize: 11.5, color: '#8a94a6' },
    scoreValue: { fontSize: 14, fontWeight: 'bold' },
    scoreMeta: { fontSize: 10.5, color: '#b0b8c6' },

    subjectNote: {
        fontSize: 11,
        color: '#5b6b85',
        marginTop: 7,
        fontStyle: 'italic',
        lineHeight: 15,
    },

    emptyContainer: { alignItems: 'center', paddingVertical: 50, gap: 8 },
    emptyText: { fontSize: 15, color: '#5b6b85', fontWeight: '600' },
    emptySubText: { fontSize: 12.5, color: '#b0b8c6', textAlign: 'center', paddingHorizontal: 30 },
});