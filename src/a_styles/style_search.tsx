// a_styles/style_search.tsx
import { Platform, StyleSheet } from 'react-native';
import { SHADOW } from '../utils/shadow';

const BLUE = '#214D8A';

export const styles = StyleSheet.create({
    safeTop: { flex: 1, backgroundColor: BLUE },
    container: { flex: 1, backgroundColor: '#f2f4f8' },
    scroll: { paddingBottom: 30, width: '100%', maxWidth: 760, alignSelf: 'center' },

    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: BLUE,
        paddingHorizontal: 16,
        paddingTop: 8,
        paddingBottom: 14,
    },
    inputWrap: {
        flex: 1,
        minWidth: 0,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#fff',
        borderRadius: 22,
        paddingHorizontal: 14,
        height: 42,
    },
    input: {
        flex: 1,
        minWidth: 0,
        fontSize: 15,
        color: '#1f2a3d',
        paddingVertical: 0,
        // Web: bỏ viền đen của trình duyệt khi ô được chọn — ô đã có nền trắng bo tròn
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
    },

    filters: { paddingHorizontal: 14, paddingVertical: 10, gap: 8 },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#e1e6ef',
    },
    chipActive: { backgroundColor: BLUE, borderColor: BLUE },
    chipText: { fontSize: 12.5, color: '#5b6b85', fontWeight: '600' },
    chipTextActive: { color: '#fff' },

    center: { alignItems: 'center', paddingVertical: 50, gap: 8, paddingHorizontal: 30 },
    centerText: { fontSize: 14, color: '#5b6b85', textAlign: 'center' },
    centerSub: { fontSize: 12.5, color: '#9aa4b5', textAlign: 'center' },
    offline: { fontSize: 12, color: '#d46b08', textAlign: 'center', marginTop: 14, paddingHorizontal: 20 },

    // Khi chưa gõ
    block: { backgroundColor: '#fff', marginHorizontal: 14, marginTop: 14, borderRadius: 14, padding: 14, ...SHADOW.card },
    blockHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    blockTitle: { fontSize: 13, fontWeight: '800', color: '#1f2a3d' },
    blockAction: { fontSize: 12.5, color: BLUE, fontWeight: '600' },
    recentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, gap: 10 },
    recentMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
    recentText: { flex: 1, fontSize: 14, color: '#1f2a3d' },
    suggestWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    suggest: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: '#eef3fb' },
    suggestText: { fontSize: 13, color: BLUE, fontWeight: '600' },
    tip: { fontSize: 12, color: '#8a94a6', marginTop: 12, lineHeight: 17 },

    // Kết quả
    didYouMean: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        marginHorizontal: 14,
        marginTop: 12,
        padding: 11,
        borderRadius: 12,
        backgroundColor: '#eef3fb',
    },
    didYouMeanText: { flex: 1, fontSize: 13, color: '#5b6b85' },
    didYouMeanQ: { color: BLUE, fontWeight: '800' },

    group: { marginTop: 14 },
    groupTitle: {
        fontSize: 11.5,
        fontWeight: '800',
        color: '#8a94a6',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginHorizontal: 18,
        marginBottom: 6,
    },
    groupCard: { backgroundColor: '#fff', marginHorizontal: 14, borderRadius: 14, overflow: 'hidden', ...SHADOW.card },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
    rowBorder: { borderTopWidth: 1, borderTopColor: '#f1f3f7' },
    rowIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
    rowBody: { flex: 1, minWidth: 0 },
    rowTitle: { fontSize: 14.5, color: '#1f2a3d', fontWeight: '600' },
    rowSub: { fontSize: 12, color: '#8a94a6', marginTop: 2 },
    mark: { color: BLUE, fontWeight: '800', backgroundColor: '#fff3c4' },
    more: { justifyContent: 'center' },
    moreText: { fontSize: 13, color: BLUE, fontWeight: '700' },
    footer: { textAlign: 'center', fontSize: 11.5, color: '#b0b8c6', marginTop: 16 },
});
