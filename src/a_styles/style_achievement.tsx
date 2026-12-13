// a_styles/style_achievement.tsx
import { StyleSheet } from 'react-native';
import { SHADOW } from '../utils/shadow';

export const styles = StyleSheet.create({
    safeTop: { flex: 1, backgroundColor: '#214D8A' },
    container: { flex: 1, backgroundColor: '#f2f4f8' },

    centerBox: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 30,
        gap: 10,
    },
    centerText: { fontSize: 13.5, color: '#8a94a6', textAlign: 'center' },
    centerSub: { fontSize: 12, color: '#b0b8c6', textAlign: 'center' },
    errorText: { fontSize: 13.5, color: '#a8071a', textAlign: 'center', lineHeight: 20 },
    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#214D8A',
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 22,
        marginTop: 4,
    },
    retryText: { color: '#fff', fontSize: 13.5, fontWeight: '700' },
    emptyBox: { alignItems: 'center', paddingVertical: 26 },

    // ===== Thẻ tích luỹ =====
    heroCard: {
        backgroundColor: '#fff',
        marginHorizontal: 14,
        marginTop: 14,
        borderRadius: 16,
        padding: 16,
        ...SHADOW.card,
    },
    heroLabel: {
        fontSize: 11,
        color: '#8a94a6',
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    heroRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        marginTop: 6,
    },
    heroGpa: { fontSize: 38, fontWeight: 'bold', lineHeight: 44 },
    heroSide: { alignItems: 'flex-end', gap: 5, paddingBottom: 5 },
    rankPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 11 },
    rankPillText: { fontSize: 12, fontWeight: '800' },
    heroRank: { fontSize: 11.5, color: '#5b6b85' },

    compareRow: {
        flexDirection: 'row',
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f1f3f7',
    },
    compareItem: { flex: 1, alignItems: 'center', gap: 3 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    compareLabel: { fontSize: 10.5, color: '#8a94a6' },
    compareValue: { fontSize: 15, fontWeight: 'bold', color: '#1a1a2e' },

    heroFoot: { fontSize: 11, color: '#b0b8c6', marginTop: 10, textAlign: 'center' },

    // ===== Tiêu đề mục =====
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginHorizontal: 16,
        marginTop: 20,
        marginBottom: 9,
    },
    sectionTitle: { fontSize: 15.5, fontWeight: 'bold', color: '#1a1a2e' },
    sectionMeta: { fontSize: 12, color: '#8a94a6' },

    // ===== Biểu đồ =====
    chartCard: {
        backgroundColor: '#fff',
        marginHorizontal: 14,
        borderRadius: 14,
        paddingVertical: 14,
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    legendRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingHorizontal: 14,
        marginBottom: 12,
    },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    legendBar: { width: 11, height: 11, borderRadius: 3 },
    legendText: { fontSize: 11, color: '#5b6b85' },
    legendScale: { flex: 1, fontSize: 10.5, color: '#b0b8c6', textAlign: 'right' },

    chartScroll: { paddingHorizontal: 10, gap: 6, alignItems: 'flex-end' },
    chartCol: {
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderRadius: 10,
        minWidth: 74,
    },
    chartColActive: { backgroundColor: '#eef2f9' },

    barValue: { fontSize: 11.5, fontWeight: '800', marginBottom: 5 },
    barArea: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 4,
        height: 130,
    },
    bar: { width: 15, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
    barLabel: { fontSize: 10.5, color: '#5b6b85', marginTop: 7, fontWeight: '600' },
    barRank: { fontSize: 9.5, color: '#b0b8c6', marginTop: 1 },

    chartHint: {
        fontSize: 10.5,
        color: '#b0b8c6',
        textAlign: 'center',
        marginTop: 10,
        paddingHorizontal: 14,
    },

    // ===== Tổng kết học kỳ =====
    summaryCard: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        marginHorizontal: 14,
        borderRadius: 14,
        paddingVertical: 14,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    summaryItem: { flex: 1, alignItems: 'center' },
    summaryValue: { fontSize: 17, fontWeight: 'bold', color: '#1a1a2e' },
    summaryLabel: { fontSize: 10, color: '#8a94a6', marginTop: 3 },
    summaryDivider: { width: 1, height: 26, backgroundColor: '#e9ecf2' },

    // ===== Từng môn =====
    courseCard: {
        backgroundColor: '#fff',
        marginHorizontal: 14,
        marginBottom: 9,
        borderRadius: 13,
        padding: 13,
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    courseTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    courseName: { fontSize: 14, fontWeight: '600', color: '#1a1a2e', lineHeight: 19 },
    courseMeta: { fontSize: 11, color: '#8a94a6', marginTop: 3 },
    courseScoreBox: { alignItems: 'flex-end' },
    courseScore: { fontSize: 19, fontWeight: 'bold', color: '#214D8A' },
    courseLetter: { fontSize: 10.5, color: '#8a94a6', fontWeight: '700', marginTop: 1 },

    barsWrap: { marginTop: 11, gap: 6 },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    barRowLabel: { width: 26, fontSize: 10.5, color: '#8a94a6' },
    barTrack: {
        flex: 1,
        height: 7,
        backgroundColor: '#f1f3f7',
        borderRadius: 4,
        overflow: 'hidden',
    },
    barFill: { height: '100%', borderRadius: 4 },
    barRowValue: {
        width: 30,
        fontSize: 11,
        fontWeight: '700',
        color: '#5b6b85',
        textAlign: 'right',
    },

    courseFoot: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 10,
        paddingTop: 9,
        borderTopWidth: 1,
        borderTopColor: '#f1f3f7',
    },
    courseFootText: { fontSize: 11.5, fontWeight: '600' },
    courseBest: { fontSize: 11, color: '#b0b8c6' },

    footNote: {
        fontSize: 10.5,
        color: '#b0b8c6',
        textAlign: 'center',
        marginTop: 18,
        marginHorizontal: 30,
        lineHeight: 15,
    },
});