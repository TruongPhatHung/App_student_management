// a_styles/style_student_attendance.tsx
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
        fontSize: 14,
        color: '#8a94a6',
        fontWeight: '500',
    },
    tabTextActive: {
        color: '#214D8A',
        fontWeight: '700',
    },

    // ===== Nhập mã =====
    checkinContent: {
        padding: 24,
        paddingTop: 32,
    },
    checkinTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
        textAlign: 'center',
    },
    checkinHint: {
        fontSize: 13,
        color: '#8a94a6',
        textAlign: 'center',
        marginTop: 6,
        marginBottom: 22,
        lineHeight: 19,
    },
    codeInput: {
        borderWidth: 1.5,
        borderColor: '#ddd',
        borderRadius: 12,
        backgroundColor: '#fff',
        fontSize: 30,
        fontWeight: 'bold',
        color: '#214D8A',
        letterSpacing: 10,
        textAlign: 'center',
        paddingVertical: 16,
        marginBottom: 16,
    },
    submitButton: {
        backgroundColor: '#214D8A',
        borderRadius: 10,
        paddingVertical: 15,
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 50,
    },
    submitButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    buttonDisabled: {
        opacity: 0.55,
    },
    dividerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 20,
        gap: 12,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: '#e9ecef',
    },
    dividerText: {
        fontSize: 12,
        color: '#b0b8c6',
    },
    scanButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#fff',
        borderWidth: 1.5,
        borderColor: '#214D8A',
        borderRadius: 10,
        paddingVertical: 14,
        gap: 8,
        minHeight: 50,
    },
    scanButtonText: {
        color: '#214D8A',
        fontSize: 15,
        fontWeight: '600',
    },
    resultBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 10,
        padding: 14,
        marginTop: 22,
        gap: 10,
    },
    resultOk: {
        backgroundColor: '#dff0d8',
    },
    resultFail: {
        backgroundColor: '#fde2e2',
    },
    resultText: {
        flex: 1,
        fontSize: 14,
        fontWeight: '500',
        lineHeight: 19,
    },

    // ===== Thống kê =====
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
    statCard: {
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
    statCardWarning: {
        borderLeftColor: '#fa8c16',
    },
    statCardDanger: {
        borderLeftColor: '#ff4d4f',
    },
    statHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    courseName: {
        fontSize: 15,
        fontWeight: 'bold',
        color: '#333',
    },
    courseMeta: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
    },
    bannedChip: {
        backgroundColor: '#ff4d4f',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        marginLeft: 8,
    },
    bannedChipText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '700',
    },

    // Thanh tỷ lệ
    barTrack: {
        height: 8,
        borderRadius: 4,
        backgroundColor: '#f1f3f5',
        overflow: 'hidden',
    },
    barFill: {
        height: 8,
        borderRadius: 4,
        backgroundColor: '#52c41a',
    },
    barFillDanger: {
        backgroundColor: '#ff4d4f',
    },
    rateText: {
        fontSize: 12,
        color: '#5b6b85',
        marginTop: 6,
    },

    // Bốn con số
    numbersRow: {
        flexDirection: 'row',
        marginTop: 12,
        marginBottom: 10,
    },
    numberBox: {
        flex: 1,
        alignItems: 'center',
    },
    numberValue: {
        fontSize: 19,
        fontWeight: 'bold',
    },
    numberLabel: {
        fontSize: 10,
        color: '#8a94a6',
        marginTop: 2,
    },

    // Dòng ngưỡng cấm thi
    thresholdBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f6ffed',
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 9,
        gap: 8,
    },
    thresholdBoxDanger: {
        backgroundColor: '#fde2e2',
    },
    thresholdText: {
        flex: 1,
        fontSize: 12,
        color: '#237804',
        fontWeight: '500',
    },
    thresholdTextWarning: {
        color: '#ad6800',
    },
    thresholdTextDanger: {
        color: '#a8071a',
        fontWeight: '600',
    },
    excusedNote: {
        fontSize: 11,
        color: '#8a94a6',
        fontStyle: 'italic',
        marginTop: 7,
    },

    // ===== Quét QR =====
    scannerContainer: {
        flex: 1,
        backgroundColor: '#000',
    },
    scannerOverlay: {
        ...StyleSheet.absoluteFill,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scannerFrame: {
        width: 240,
        height: 240,
        borderWidth: 3,
        borderColor: '#fff',
        borderRadius: 16,
        backgroundColor: 'transparent',
    },
    scannerHint: {
        color: '#fff',
        fontSize: 14,
        marginTop: 20,
        textAlign: 'center',
        paddingHorizontal: 40,
    },
    scannerClose: {
        position: 'absolute',
        top: 48,
        right: 20,
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
});