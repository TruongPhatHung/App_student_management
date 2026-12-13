// a_styles/style_import_students.tsx
import { StyleSheet } from 'react-native';
import { SHADOW } from '../utils/shadow';

export const styles = StyleSheet.create({
    safeTop: { flex: 1, backgroundColor: '#214D8A' },
    container: { flex: 1, backgroundColor: '#f2f4f8' },
    content: { padding: 14, paddingBottom: 32, gap: 12 },

    card: {
        backgroundColor: '#fff',
        borderRadius: 14,
        padding: 15,
        ...SHADOW.card,
    },

    // ===== Bước =====
    stepHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
    stepNum: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#214D8A',
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepNumText: { color: '#fff', fontSize: 12, fontWeight: '800' },
    stepTitle: { fontSize: 15, fontWeight: '700', color: '#1a1a2e' },
    stepText: { fontSize: 13, color: '#5b6b85', lineHeight: 19 },
    bold: { fontWeight: '700', color: '#1a1a2e' },

    // ===== Nút =====
    outlineBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        borderWidth: 1.5,
        borderColor: '#214D8A',
        borderRadius: 10,
        height: 42,
        marginTop: 12,
    },
    outlineBtnText: { color: '#214D8A', fontSize: 14, fontWeight: '700' },
    primaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#214D8A',
        borderRadius: 10,
        height: 46,
        marginTop: 16,
    },
    commitBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: '#237804',
        borderRadius: 10,
        height: 48,
        marginTop: 14,
    },
    primaryBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
    btnDisabled: { opacity: 0.45 },

    // ===== Chọn file =====
    dropZone: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderWidth: 1.5,
        borderColor: '#c3d0e4',
        borderStyle: 'dashed',
        borderRadius: 12,
        padding: 14,
        backgroundColor: '#f7f9fc',
        minHeight: 68,
        justifyContent: 'center',
    },
    dropZoneFilled: {
        borderStyle: 'solid',
        borderColor: '#b7eb8f',
        backgroundColor: '#f6ffed',
    },
    fileName: { fontSize: 14, fontWeight: '600', color: '#1a1a2e' },
    fileMeta: { fontSize: 11.5, color: '#8a94a6', marginTop: 2 },

    // ===== Ô nhập =====
    label: { fontSize: 12.5, fontWeight: '600', color: '#3a4256', marginTop: 16, marginBottom: 6 },
    input: {
        backgroundColor: '#f7f9fc',
        borderWidth: 1,
        borderColor: '#e2e7f0',
        borderRadius: 9,
        paddingHorizontal: 12,
        height: 44,
        fontSize: 14,
        color: '#1a1a2e',
    },
    passwordWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f7f9fc',
        borderWidth: 1,
        borderColor: '#e2e7f0',
        borderRadius: 9,
        paddingHorizontal: 12,
        height: 44,
        gap: 8,
    },
    passwordInput: { flex: 1, fontSize: 14, color: '#1a1a2e', height: '100%' },
    hint: { fontSize: 11.5, color: '#8a94a6', marginTop: 6, lineHeight: 16 },

    // ===== Xem trước =====
    summaryRow: {
        flexDirection: 'row',
        backgroundColor: '#f7f9fc',
        borderRadius: 11,
        paddingVertical: 12,
    },
    summaryItem: { flex: 1, alignItems: 'center' },
    summaryValue: { fontSize: 22, fontWeight: 'bold', color: '#214D8A' },
    summaryLabel: { fontSize: 11, color: '#8a94a6', marginTop: 2 },
    columnsLine: { fontSize: 11.5, color: '#5b6b85', marginTop: 10, lineHeight: 16 },

    warnBox: {
        flexDirection: 'row',
        gap: 7,
        backgroundColor: '#fff7e6',
        borderWidth: 1,
        borderColor: '#ffd591',
        borderRadius: 9,
        padding: 10,
        marginTop: 10,
    },
    warnText: { flex: 1, fontSize: 12, color: '#ad4e00', lineHeight: 17 },

    tabs: {
        flexDirection: 'row',
        backgroundColor: '#f2f4f8',
        borderRadius: 10,
        padding: 3,
        marginTop: 14,
        marginBottom: 10,
    },
    tab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
    tabActive: { backgroundColor: '#fff', ...SHADOW.card },
    tabText: { fontSize: 13, color: '#8a94a6', fontWeight: '600' },
    tabTextActive: { color: '#214D8A' },

    rowCard: {
        borderWidth: 1,
        borderColor: '#e9ecf2',
        borderRadius: 10,
        padding: 11,
        marginBottom: 8,
    },
    rowCardError: { borderColor: '#ffccc7', backgroundColor: '#fffafa' },
    rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    rowNum: { fontSize: 11, color: '#8a94a6', fontWeight: '700' },
    rowId: { fontSize: 12, color: '#214D8A', fontWeight: '700' },
    rowName: { fontSize: 14, fontWeight: '600', color: '#1a1a2e', marginTop: 3 },
    rowMeta: { fontSize: 11.5, color: '#8a94a6', marginTop: 2 },
    errLine: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginTop: 6 },
    errText: { flex: 1, fontSize: 12, color: '#a8071a', lineHeight: 16 },

    emptyText: { textAlign: 'center', color: '#8a94a6', fontSize: 13, paddingVertical: 18 },
    moreBtn: { alignItems: 'center', paddingVertical: 10 },
    moreText: { color: '#214D8A', fontSize: 13, fontWeight: '600' },

    // ===== Kết quả =====
    resultIcon: { alignItems: 'center', marginTop: 6 },
    resultTitle: {
        fontSize: 17,
        fontWeight: 'bold',
        color: '#1a1a2e',
        textAlign: 'center',
        marginTop: 10,
    },
    resultSub: {
        fontSize: 13,
        color: '#5b6b85',
        textAlign: 'center',
        marginTop: 6,
        lineHeight: 19,
    },
    skipBox: {
        backgroundColor: '#fff7e6',
        borderRadius: 10,
        padding: 12,
        marginTop: 16,
    },
    skipTitle: { fontSize: 13, fontWeight: '700', color: '#ad4e00', marginBottom: 6 },
    skipLine: { fontSize: 12, color: '#5b6b85', lineHeight: 18 },
    skipMore: { fontSize: 12, color: '#8a94a6', marginTop: 4, fontStyle: 'italic' },
});