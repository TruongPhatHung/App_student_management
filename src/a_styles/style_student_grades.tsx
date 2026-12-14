// a_styles/style_student_grades.tsx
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
    scrollContent: {
        padding: 14,
        paddingBottom: 32,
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
    bold: {
        fontWeight: '700',
        color: '#222',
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
        paddingVertical: 13,
        alignItems: 'center',
        borderBottomWidth: 2.5,
        borderBottomColor: 'transparent',
    },
    tabActive: {
        borderBottomColor: '#214D8A',
    },
    tabText: {
        fontSize: 15,
        color: '#8a94a6',
        fontWeight: '500',
    },
    tabTextActive: {
        color: '#214D8A',
        fontWeight: '700',
    },

    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fffbe6',
        borderWidth: 1,
        borderColor: '#ffe58f',
        marginHorizontal: 14,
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

    // ===== Thẻ điểm tích lũy =====
    heroCard: {
        backgroundColor: '#fff',
        borderRadius: 14,
        padding: 18,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        elevation: 3,
    },
    heroLabel: {
        fontSize: 10,
        color: '#8a94a6',
        fontWeight: '700',
        letterSpacing: 0.6,
    },
    heroRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        marginTop: 6,
        gap: 12,
    },
    heroValue: {
        fontSize: 46,
        fontWeight: 'bold',
        color: '#214D8A',
        lineHeight: 52,
    },
    heroSide: {
        paddingBottom: 8,
        gap: 6,
    },
    heroScale: {
        fontSize: 12,
        color: '#8a94a6',
    },
    rankChip: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        alignSelf: 'flex-start',
    },
    rankChipText: {
        fontSize: 12,
        fontWeight: '700',
    },
    heroSecondary: {
        fontSize: 13,
        color: '#5b6b85',
        marginTop: 4,
    },

    // ===== Tiến độ tín chỉ =====
    progressBlock: {
        marginTop: 16,
        borderTopWidth: 1,
        borderTopColor: '#f1f3f5',
        paddingTop: 14,
    },
    progressLabelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 7,
    },
    progressLabel: {
        fontSize: 13,
        color: '#5b6b85',
        fontWeight: '500',
    },
    progressValue: {
        fontSize: 13,
        color: '#214D8A',
        fontWeight: '700',
    },
    progressTrack: {
        height: 10,
        borderRadius: 5,
        backgroundColor: '#eef1f5',
        overflow: 'hidden',
    },
    progressFill: {
        height: 10,
        borderRadius: 5,
        backgroundColor: '#214D8A',
    },
    progressPercent: {
        fontSize: 11,
        color: '#8a94a6',
        marginTop: 6,
    },

    // ===== Ba ô nhỏ =====
    miniRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 12,
    },
    miniBox: {
        flex: 1,
        backgroundColor: '#fff',
        borderRadius: 10,
        paddingVertical: 14,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#eaecef',
    },
    miniValue: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#214D8A',
    },
    miniLabel: {
        fontSize: 11,
        color: '#8a94a6',
        marginTop: 3,
    },

    // ===== Khối chung =====
    section: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: '#214D8A',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 12,
    },

    // ===== Biểu đồ GPA =====
    chartRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-around',
        height: 140,
        gap: 4,
    },
    chartCol: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'flex-end',
        height: '100%',
    },
    chartValue: {
        fontSize: 11,
        fontWeight: '700',
        color: '#5b6b85',
        marginBottom: 4,
    },
    chartBar: {
        width: '62%',
        borderTopLeftRadius: 4,
        borderTopRightRadius: 4,
        minHeight: 6,
    },
    chartLabel: {
        fontSize: 9,
        color: '#8a94a6',
        marginTop: 6,
        textAlign: 'center',
    },
    chartHint: {
        fontSize: 11,
        color: '#b0b8c6',
        textAlign: 'center',
        marginTop: 10,
        fontStyle: 'italic',
    },

    // ===== Thông tin =====
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f5',
    },
    infoLabel: {
        fontSize: 13,
        color: '#8a94a6',
        width: 130,
    },
    infoValue: {
        flex: 1,
        fontSize: 14,
        color: '#222',
        fontWeight: '500',
        textAlign: 'right',
    },

    footNote: {
        fontSize: 11,
        color: '#b0b8c6',
        fontStyle: 'italic',
        textAlign: 'center',
        marginTop: 10,
        paddingHorizontal: 20,
        lineHeight: 16,
    },

    // ===== Chọn học kỳ =====
    semesterBar: {
        backgroundColor: '#fff',
        maxHeight: 52,
        borderBottomWidth: 1,
        borderBottomColor: '#e9ecef',
    },
    semesterBarContent: {
        paddingHorizontal: 12,
        paddingVertical: 9,
        gap: 8,
        alignItems: 'center',
    },
    semesterChip: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 16,
        backgroundColor: '#f1f3f5',
    },
    semesterChipActive: {
        backgroundColor: '#214D8A',
    },
    semesterChipText: {
        fontSize: 13,
        color: '#5b6b85',
        fontWeight: '500',
    },
    semesterChipTextActive: {
        color: '#fff',
        fontWeight: '700',
    },

    // ===== Tổng kết kỳ =====
    summaryCard: {
        backgroundColor: '#fff',
        borderRadius: 14,
        padding: 16,
        marginBottom: 14,
        shadowColor: '#000',
        shadowOpacity: 0.06,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        elevation: 3,
    },
    summaryTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 14,
    },
    summaryGpa: {
        fontSize: 36,
        fontWeight: 'bold',
        color: '#214D8A',
        lineHeight: 40,
    },
    summaryGpaLabel: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
    },
    deltaChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 12,
        gap: 4,
    },
    deltaText: {
        fontSize: 12,
        fontWeight: '700',
    },
    summaryGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        backgroundColor: '#f7f8fa',
        borderRadius: 10,
        padding: 12,
    },
    summaryCell: {
        width: '50%',
        paddingVertical: 6,
    },
    summaryCellLabel: {
        fontSize: 11,
        color: '#8a94a6',
    },
    summaryCellValue: {
        fontSize: 14,
        fontWeight: '700',
        color: '#222',
        marginTop: 2,
    },
    overallBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 10,
        borderWidth: 1.5,
        paddingHorizontal: 12,
        paddingVertical: 11,
        marginTop: 12,
        gap: 9,
    },
    overallLabel: {
        flex: 1,
        fontSize: 13,
        color: '#5b6b85',
        fontWeight: '500',
    },
    overallValue: {
        fontSize: 17,
        fontWeight: 'bold',
    },
    overallReason: {
        fontSize: 11,
        color: '#8a94a6',
        fontStyle: 'italic',
        marginTop: 6,
        textAlign: 'right',
    },

    // ===== Môn học =====
    listTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: '#214D8A',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 10,
        marginLeft: 2,
    },
    courseCard: {
        backgroundColor: '#fff',
        borderRadius: 10,
        padding: 14,
        marginBottom: 10,
        borderWidth: 1,
        borderColor: '#eaecef',
    },
    courseMain: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    courseName: {
        fontSize: 14,
        fontWeight: '600',
        color: '#222',
        lineHeight: 19,
    },
    courseMeta: {
        fontSize: 11,
        color: '#8a94a6',
        marginTop: 3,
    },
    courseScoreBox: {
        alignItems: 'center',
        minWidth: 56,
    },
    courseScore: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#214D8A',
    },
    courseScoreEmpty: {
        color: '#c8ccd4',
    },
    letterChip: {
        paddingHorizontal: 9,
        paddingVertical: 2,
        borderRadius: 9,
        marginTop: 3,
        minWidth: 32,
        alignItems: 'center',
    },
    letterChipText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '700',
    },
    pendingNote: {
        fontSize: 11,
        color: '#fa8c16',
        fontStyle: 'italic',
        marginTop: 8,
    },
    failNote: {
        fontSize: 11,
        color: '#a8071a',
        fontWeight: '600',
        marginTop: 8,
    },
    breakdown: {
        flexDirection: 'row',
        backgroundColor: '#f7f8fa',
        borderRadius: 8,
        padding: 10,
        marginTop: 10,
    },
    breakdownItem: {
        flex: 1,
        alignItems: 'center',
    },
    breakdownLabel: {
        fontSize: 10,
        color: '#8a94a6',
    },
    breakdownValue: {
        fontSize: 15,
        fontWeight: '700',
        color: '#214D8A',
        marginTop: 2,
    },
});