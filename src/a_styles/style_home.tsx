// a_styles/style_home.tsx
import { StyleSheet } from 'react-native';
import { SHADOW } from '../utils/shadow';

export const styles = StyleSheet.create({
    safeContainer: {
        flex: 1,
        backgroundColor: '#214D8A',
    },
    container: {
        flex: 1,
        backgroundColor: '#f2f4f8',
    },
    centerBox: {
        flex: 1,
        backgroundColor: '#f2f4f8',
        alignItems: 'center',
        justifyContent: 'center',
    },

    // ===== Header =====
    header: {
        backgroundColor: '#214D8A',
        paddingHorizontal: 18,
        paddingTop: 8,
        paddingBottom: 46,
        borderBottomLeftRadius: 26,
        borderBottomRightRadius: 26,
        overflow: 'hidden',
    },
    // Hai vòng tròn mờ làm nền đỡ phẳng, không cần thư viện gradient
    headerBlobA: {
        position: 'absolute',
        width: 190,
        height: 190,
        borderRadius: 95,
        backgroundColor: 'rgba(255,255,255,0.07)',
        top: -70,
        right: -50,
        pointerEvents:"none",
    },
    headerBlobB: {
        position: 'absolute',
        width: 130,
        height: 130,
        borderRadius: 65,
        backgroundColor: 'rgba(255,255,255,0.05)',
        bottom: -60,
        left: -30,
        pointerEvents:"none",
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    userInfo: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    avatar: {
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: 'rgba(255,255,255,0.18)',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.3)',
        overflow: 'hidden',
    },
    avatarImg: {
        width: 52,
        height: 52,
    },
    avatarText: {
        color: '#fff',
        fontSize: 21,
        fontWeight: 'bold',
    },
    greeting: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 13,
    },
    studentName: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginTop: 1,
    },
    studentId: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 12,
        marginTop: 1,
    },
    bellButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    bellDot: {
        position: 'absolute',
        top: 9,
        right: 10,
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: '#ff4d4f',
        borderWidth: 1.5,
        borderColor: '#214D8A',
    },

    // ===== Buổi học tiếp theo =====
    nextCard: {
        backgroundColor: '#fff',
        marginHorizontal: 16,
        marginTop: -32,
        borderRadius: 16,
        padding: 16,
        ...SHADOW.raised,
    },
    nextTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    nextBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#eef2f9',
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 10,
        gap: 6,
    },
    livePulse: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: '#8a94a6',
    },
    livePulseOn: {
        backgroundColor: '#52c41a',
    },
    nextBadgeText: {
        fontSize: 10,
        fontWeight: '800',
        color: '#5b6b85',
        letterSpacing: 0.5,
    },
    nextCountdown: {
        fontSize: 12,
        fontWeight: '700',
        color: '#214D8A',
    },
    nextCourse: {
        fontSize: 17,
        fontWeight: 'bold',
        color: '#1a1a2e',
        lineHeight: 23,
    },
    nextMetaRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginTop: 9,
        gap: 16,
    },
    nextMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
    },
    nextMetaText: {
        fontSize: 12.5,
        color: '#5b6b85',
    },
    nextDate: {
        fontSize: 11.5,
        color: '#8a94a6',
        marginTop: 8,
    },
    nextEmpty: {
        alignItems: 'center',
        paddingVertical: 14,
        gap: 8,
    },
    nextEmptyText: {
        fontSize: 13,
        color: '#8a94a6',
    },

    // ===== Ba số liệu =====
    statsRow: {
        flexDirection: 'row',
        marginHorizontal: 16,
        marginTop: 12,
        gap: 10,
    },
    statCard: {
        flex: 1,
        backgroundColor: '#fff',
        borderRadius: 13,
        paddingVertical: 14,
        paddingHorizontal: 6,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    statValue: {
        fontSize: 21,
        fontWeight: 'bold',
        color: '#214D8A',
    },
    statLabel: {
        fontSize: 11,
        color: '#8a94a6',
        marginTop: 3,
    },
    statSub: {
        fontSize: 10,
        color: '#b0b8c6',
        marginTop: 2,
        fontWeight: '600',
    },

    // ===== Cảnh báo =====
    alertCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff1f0',
        borderWidth: 1,
        borderColor: '#ffccc7',
        marginHorizontal: 16,
        marginTop: 12,
        borderRadius: 13,
        padding: 12,
        gap: 11,
    },
    alertIcon: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: '#ffe7e5',
        alignItems: 'center',
        justifyContent: 'center',
    },
    alertTitle: {
        fontSize: 13.5,
        fontWeight: '700',
        color: '#a8071a',
    },
    alertText: {
        fontSize: 11.5,
        color: '#b35a52',
        marginTop: 2,
    },

    // ===== Lịch thi =====
    examCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        marginHorizontal: 16,
        marginTop: 12,
        borderRadius: 13,
        padding: 13,
        gap: 12,
        borderLeftWidth: 4,
        borderLeftColor: '#ff4d4f',
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    examIcon: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#ff4d4f',
        alignItems: 'center',
        justifyContent: 'center',
    },
    examLabel: {
        fontSize: 10,
        color: '#8a94a6',
        fontWeight: '700',
        letterSpacing: 0.4,
        textTransform: 'uppercase',
    },
    examCourse: {
        fontSize: 14,
        fontWeight: '700',
        color: '#1a1a2e',
        marginTop: 2,
    },
    examMeta: {
        fontSize: 11.5,
        color: '#5b6b85',
        marginTop: 2,
    },

    // ===== Chức năng =====
    sectionTitle: {
        fontSize: 17,
        fontWeight: 'bold',
        color: '#1a1a2e',
        marginLeft: 18,
        marginTop: 22,
        marginBottom: 12,
    },
    sectionTitleInline: {
        fontSize: 17,
        fontWeight: 'bold',
        color: '#1a1a2e',
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        paddingHorizontal: 8,
    },
    featureItem: {
        width: '25%',
        alignItems: 'center',
        marginBottom: 18,
        paddingHorizontal: 4,
    },
    iconWrapper: {
        width: 52,
        height: 52,
        borderRadius: 17,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 7,
    },
    featureText: {
        fontSize: 11.5,
        color: '#3a4256',
        textAlign: 'center',
        lineHeight: 15,
    },

    // Ô "Tất cả" — viền nét đứt để tách khỏi 7 ô chức năng
    iconWrapperAll: {
        backgroundColor: '#eef2f9',
        borderWidth: 1.5,
        borderColor: '#c3d0e4',
        borderStyle: 'dashed',
    },
    featureBadge: {
        position: 'absolute',
        top: -2,
        right: 12,
        backgroundColor: '#214D8A',
        borderRadius: 9,
        minWidth: 18,
        height: 18,
        paddingHorizontal: 5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    featureBadgeText: {
        color: '#fff',
        fontSize: 9.5,
        fontWeight: '700',
    },


    // ===== Hôm nay =====
    todayHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginHorizontal: 18,
        marginTop: 6,
        marginBottom: 10,
    },
    seeAll: {
        fontSize: 13,
        color: '#214D8A',
        fontWeight: '600',
    },
    todayCard: {
        backgroundColor: '#fff',
        marginHorizontal: 16,
        borderRadius: 14,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    todayRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 13,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f7',
        gap: 11,
    },
    todayTime: {
        width: 46,
        alignItems: 'center',
    },
    todayHour: {
        fontSize: 14,
        fontWeight: '700',
        color: '#214D8A',
    },
    todayPeriod: {
        fontSize: 10,
        color: '#b0b8c6',
        marginTop: 1,
    },
    todayLine: {
        width: 3,
        alignSelf: 'stretch',
        borderRadius: 2,
        backgroundColor: '#4F7BFF',
    },
    todayCourse: {
        fontSize: 14,
        fontWeight: '600',
        color: '#1a1a2e',
    },
    todayRoom: {
        fontSize: 11.5,
        color: '#8a94a6',
        marginTop: 2,
    },
    liveChip: {
        backgroundColor: '#f6ffed',
        borderWidth: 1,
        borderColor: '#b7eb8f',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 9,
    },
    liveChipText: {
        fontSize: 10,
        color: '#237804',
        fontWeight: '700',
    },
    todayEmpty: {
        alignItems: 'center',
        paddingVertical: 26,
        gap: 8,
    },
    todayEmptyText: {
        fontSize: 13,
        color: '#8a94a6',
    },
});