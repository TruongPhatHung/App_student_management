// a_styles/style_mng_framework.tsx
import { StyleSheet } from 'react-native';
import { SHADOW } from '../utils/shadow';

export const styles = StyleSheet.create({
       safeContainer: {
    flex: 1,
    backgroundColor: '#214D8A',
  },
    container: { flex: 1, backgroundColor: '#f2f4f8' },

    loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
    loadingText: { fontSize: 14, color: '#8a94a6' },

    // ===== Thống kê =====
    statsContainer: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        paddingVertical: 14,
        paddingHorizontal: 8,
        ...SHADOW.card,
    },
    statWrap: { flexDirection: 'row', alignItems: 'center', flex: 1 },
    statItem: { flex: 1, alignItems: 'center' },
    statNumber: { fontSize: 19, fontWeight: 'bold' },
    statLabel: { fontSize: 10.5, color: '#8a94a6', marginTop: 2 },
    statDivider: { width: 1, height: 26, backgroundColor: '#e9ecf2' },

    // ===== Ô tìm =====
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#fff',
        marginHorizontal: 14,
        marginTop: 12,
        paddingHorizontal: 12,
        height: 42,
        borderRadius: 11,
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    searchInput: { flex: 1, fontSize: 14, color: '#1a1a2e', outlineStyle: 'none' as any },

    // ===== Bộ lọc =====
    filterContainer: {
        backgroundColor: '#fff',
        marginHorizontal: 14,
        marginTop: 10,
        padding: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    filterRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
    filterGroup: { flex: 1 },
    filterLabel: { fontSize: 11, color: '#5b6b85', marginBottom: 4, fontWeight: '600' },
    pickerWrapper: {
        backgroundColor: '#f7f9fc',
        borderRadius: 9,
        borderWidth: 1,
        borderColor: '#e2e7f0',
        overflow: 'hidden',
    },
    picker: { height: 42, fontSize: 13, color: '#1a1a2e', borderWidth: 0 },
    filterActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: 4,
    },
    clearFilterText: { fontSize: 13, color: '#EF4444', fontWeight: '600' },
    filterResultText: { fontSize: 12, color: '#8a94a6' },

    // ===== Danh sách =====
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginHorizontal: 16,
        marginTop: 18,
        marginBottom: 8,
    },
    sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1a1a2e' },
    courseCount: { fontSize: 12, color: '#8a94a6' },

    groupHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginHorizontal: 14,
        marginTop: 14,
        marginBottom: 8,
    },
    groupTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#214D8A' },
    groupBadge: {
        backgroundColor: '#eef2f9',
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 9,
    },
    groupBadgeText: { fontSize: 10.5, color: '#5b6b85', fontWeight: '600' },

    card: {
        backgroundColor: '#fff',
        marginHorizontal: 14,
        marginBottom: 9,
        borderRadius: 12,
        padding: 13,
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    courseName: { fontSize: 14.5, fontWeight: '600', color: '#1a1a2e', lineHeight: 20 },
    courseCode: { fontSize: 11.5, color: '#8a94a6', marginTop: 3 },
    cardActions: { flexDirection: 'row', gap: 14, paddingTop: 2 },

    metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
    metaChip: {
        backgroundColor: '#eef2f9',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 7,
    },
    metaChipText: { fontSize: 10.5, fontWeight: '700', color: '#214D8A' },
    metaText: { flex: 1, fontSize: 11.5, color: '#8a94a6' },

    notesText: {
        fontSize: 11.5,
        color: '#5b6b85',
        marginTop: 8,
        fontStyle: 'italic',
        lineHeight: 16,
    },

    emptyContainer: { alignItems: 'center', paddingVertical: 50, gap: 8 },
    emptyText: { fontSize: 15, color: '#5b6b85', fontWeight: '600' },
    emptySubText: { fontSize: 12.5, color: '#b0b8c6' },

    // ===== Modal =====
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(15,23,42,0.45)',
        justifyContent: 'center',
        padding: 18,
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 18,
        maxHeight: '86%',
        ...SHADOW.raised,
    },
    modalTitle: { fontSize: 17, fontWeight: 'bold', color: '#1a1a2e' },
    modalSubtitle: { fontSize: 12, color: '#8a94a6', marginTop: 3, marginBottom: 14 },
    modalInput: {
        backgroundColor: '#f7f9fc',
        borderWidth: 1,
        borderColor: '#e2e7f0',
        borderRadius: 9,
        paddingHorizontal: 12,
        height: 44,
        fontSize: 14,
        color: '#1a1a2e',
        marginBottom: 10,
        outlineStyle: 'none' as any,
    },
    textArea: { height: 78, paddingTop: 11, textAlignVertical: 'top' },
    modalRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
    modalHalf: { flex: 1 },
    modalButtons: { flexDirection: 'row', gap: 10, marginTop: 14 },
    modalButton: {
        flex: 1,
        height: 45,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelButton: { backgroundColor: '#f2f4f8' },
    cancelButtonText: { fontSize: 14.5, fontWeight: '600', color: '#5b6b85' },
    confirmButton: { backgroundColor: '#214D8A' },
    confirmButtonText: { fontSize: 14.5, fontWeight: '700', color: '#fff' },
});