// a_styles/style_dashboard.tsx — Trang chủ quản trị
import { Platform, StyleSheet } from 'react-native';
import { SHADOW } from '../utils/shadow';

const BRAND = '#214D8A';
const BG = '#f2f4f8';

export const styles = StyleSheet.create({
    safeContainer: { flex: 1, backgroundColor: BRAND },
    container: { flex: 1, backgroundColor: BG },
    scroll: { flex: 1 },
    scrollContent: { paddingBottom: 30 },

    // ================= HEADER =================
    header: {
        backgroundColor: BRAND,
        paddingTop: 14,
        paddingBottom: 26,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
        overflow: 'hidden',
    },
    // Ba vòng tròn mờ làm nền có chiều sâu, không cần thư viện gradient
    blobA: {
        position: 'absolute',
        width: 240,
        height: 240,
        borderRadius: 120,
        backgroundColor: 'rgba(255,255,255,0.07)',
        top: -110,
        right: -60,
        pointerEvents: 'none',
    },
    blobB: {
        position: 'absolute',
        width: 150,
        height: 150,
        borderRadius: 75,
        backgroundColor: 'rgba(120,170,255,0.12)',
        bottom: -70,
        left: -40,
        pointerEvents: 'none',
    },
    blobC: {
        position: 'absolute',
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: 'rgba(255,255,255,0.06)',
        top: 34,
        right: 120,
        pointerEvents: 'none',
    },
    // Lề 16 khớp với mép thẻ bên dưới (10 của nhóm + 6 của ô) — chữ trong
    // header và thẻ chức năng thẳng một hàng ở mọi bề ngang màn hình
    headerInner: { width: '100%', maxWidth: 1200, alignSelf: 'center', paddingHorizontal: 16 },
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },

    greeting: { color: 'rgba(255,255,255,0.8)', fontSize: 13.5 },
    userName: { color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 2, letterSpacing: 0.2 },
    roleRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 7 },
    rolePill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(255,255,255,0.16)',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 10,
    },
    rolePillText: { color: '#fff', fontSize: 11, fontWeight: '700' },
    dateText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, textTransform: 'capitalize' },

    iconBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: 'rgba(255,255,255,0.14)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    bellBadge: {
        position: 'absolute',
        top: 4,
        right: 3,
        minWidth: 17,
        height: 17,
        borderRadius: 9,
        paddingHorizontal: 4,
        backgroundColor: '#4dffb5',
        borderWidth: 1.5,
        borderColor: BRAND,
        alignItems: 'center',
        justifyContent: 'center',
    },
    bellBadgeText: { color: '#fff', fontSize: 9.5, fontWeight: '800' },

    avatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.45)',
    },
    avatarFallback: {
        backgroundColor: 'rgba(255,255,255,0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarFallbackDark: {
        backgroundColor: BRAND,
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },

    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        backgroundColor: '#fff',
        borderRadius: 14,
        paddingHorizontal: 14,
        height: 46,
        marginTop: 18,
        ...SHADOW.raised,
    },
    searchInput: {
        flex: 1,
        fontSize: 14.5,
        color: '#1a1a2e',
        height: '100%',
        ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {}),
    },

    // ================= VIỆC CẦN LÀM =================
    todoBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: '#fff7e6',
        borderWidth: 1,
        borderColor: '#ffd591',
        borderRadius: 14,
        padding: 13,
    },
    todoIcon: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: '#ffe7ba',
        alignItems: 'center',
        justifyContent: 'center',
    },
    todoTitle: { fontSize: 14, fontWeight: '700', color: '#873800' },
    todoSub: { fontSize: 12, color: '#ad6800', marginTop: 2 },

    resultLine: { fontSize: 13, color: '#5b6b85' },

    // Khung giới hạn bề ngang trên màn rộng, có lề hai bên trên điện thoại
    wrap: {
        width: '100%',
        maxWidth: 1200,
        alignSelf: 'center',
        paddingHorizontal: 16,
        marginTop: 16,
    },

    // ================= NHÓM =================
    section: {
        marginTop: 22,
        paddingHorizontal: 10,
        width: '100%',
        maxWidth: 1200,
        alignSelf: 'center',
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        paddingHorizontal: 8,
        marginBottom: 10,
    },
    sectionIcon: {
        width: 28,
        height: 28,
        borderRadius: 9,
        alignItems: 'center',
        justifyContent: 'center',
    },
    sectionTitle: { fontSize: 15.5, fontWeight: '800', color: '#1a1a2e' },
    sectionLine: { flex: 1, height: 1, backgroundColor: '#e2e7f0', marginLeft: 4 },
    sectionCount: { fontSize: 11.5, color: '#9aa4b5', fontWeight: '700' },

    grid: { flexDirection: 'row', flexWrap: 'wrap' },

    // ================= THẺ =================
    cardCell: { padding: 6 },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 14,
        paddingTop: 16,
        minHeight: 142,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#edf0f5',
        ...SHADOW.card,
        ...(Platform.OS === 'web' ? ({ cursor: 'pointer', transition: 'box-shadow 160ms ease, border-color 160ms ease' } as object) : {}),
    },
    // Chỉ có tác dụng trên web khi rê chuột
    cardHover: {
        borderColor: '#c9d6ec',
        ...SHADOW.raised,
    },
    cardAccent: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 3,
        opacity: 0.85,
    },
    cardIcon: {
        width: 46,
        height: 46,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 11,
        marginBottom: 11,
    },
    cardTitle: { fontSize: 14.5, fontWeight: '700', color: '#1a1a2e', lineHeight: 19 },
    cardDesc: { fontSize: 12, color: '#8a94a6', marginTop: 4, lineHeight: 16 },
    cardFoot: { position: 'absolute', right: 12, bottom: 11, opacity: 0.7 },
    cardBadge: {
        position: 'absolute',
        top: 12,
        right: 12,
        minWidth: 22,
        height: 22,
        borderRadius: 11,
        paddingHorizontal: 6,
        backgroundColor: '#fa541c',
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },

    emptyBox: { alignItems: 'center', paddingVertical: 50, gap: 10 },
    emptyText: { fontSize: 13, color: '#8a94a6', textAlign: 'center', paddingHorizontal: 30 },

    footNote: { textAlign: 'center', fontSize: 11, color: '#b0b8c6', marginTop: 26 },

    // ================= THANH DƯỚI =================
    footer: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        borderTopWidth: 1,
        borderTopColor: '#e9ecf2',
        paddingTop: 8,
        paddingBottom: Platform.OS === 'ios' ? 22 : 10,
    },
    footerItem: { flex: 1, alignItems: 'center', gap: 2 },
    footerLabel: { fontSize: 11.5, color: '#8a94a6', fontWeight: '600' },
    footerLabelActive: { color: BRAND },
    footerDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: BRAND, marginTop: 2 },

    // ================= MENU CÁ NHÂN =================
    overlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
    },
    overlayDim: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15,23,42,0.35)',
    },
    profileMenu: {
        position: 'absolute',
        top: 74,
        right: 14,
        width: 270,
        backgroundColor: '#fff',
        borderRadius: 18,
        padding: 8,
        ...SHADOW.floating,
    },
    profileHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        padding: 10,
        paddingBottom: 14,
        marginBottom: 4,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f7',
    },
    profileAvatar: { width: 46, height: 46, borderRadius: 23 },
    profileName: { fontSize: 15, fontWeight: '800', color: '#1a1a2e' },
    profileRole: { fontSize: 12, color: '#8a94a6', marginTop: 2 },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        paddingVertical: 10,
        paddingHorizontal: 10,
        borderRadius: 11,
    },
    menuItemIcon: {
        width: 34,
        height: 34,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    menuItemText: { flex: 1, fontSize: 14, color: '#2a3245', fontWeight: '600' },
    logoutItem: { marginTop: 4, borderTopWidth: 1, borderTopColor: '#f1f3f7', borderRadius: 0, paddingTop: 13 },
    logoutText: { color: '#dc3545' },
});