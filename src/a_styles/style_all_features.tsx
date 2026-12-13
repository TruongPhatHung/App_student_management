// a_styles/style_all_features.tsx
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
    safeContainer: {
        flex: 1,
        backgroundColor: '#214D8A',
    },
    container: {
        flex: 1,
        backgroundColor: '#f2f4f8',
    },
    scrollContent: {
        paddingHorizontal: 14,
        paddingBottom: 30,
    },

    // ===== Tìm kiếm =====
    searchWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        marginHorizontal: 14,
        marginTop: 12,
        marginBottom: 6,
        paddingHorizontal: 13,
        borderRadius: 12,
        height: 44,
        gap: 9,
        borderWidth: 1,
        borderColor: '#e6e9f0',
    },
    searchInput: {
        flex: 1,
        fontSize: 14,
        color: '#1a1a2e',
        paddingVertical: 0,
    },

    // ===== Nhóm =====
    section: {
        marginTop: 12,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 9,
        marginLeft: 4,
        gap: 7,
    },
    sectionTitle: {
        flex: 1,
        fontSize: 13,
        fontWeight: '700',
        color: '#214D8A',
        textTransform: 'uppercase',
        letterSpacing: 0.4,
    },
    sectionCount: {
        fontSize: 11,
        color: '#8a94a6',
        backgroundColor: '#e8ecf3',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 9,
        overflow: 'hidden',
    },

    // ===== Lưới ô vuông =====
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        backgroundColor: '#fff',
        borderRadius: 14,
        paddingVertical: 12,
        paddingHorizontal: 4,
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    tile: {
        width: '25%',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 3,
    },
    tileIcon: {
        width: 50,
        height: 50,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 7,
    },
    tileText: {
        fontSize: 11.5,
        color: '#3a4256',
        textAlign: 'center',
        lineHeight: 15,
    },

    // ===== Danh sách khi tìm kiếm =====
    card: {
        backgroundColor: '#fff',
        borderRadius: 14,
        marginTop: 10,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: '#e9ecf2',
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 13,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f3f7',
        gap: 12,
    },
    rowIcon: {
        width: 42,
        height: 42,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rowTitle: {
        fontSize: 14.5,
        fontWeight: '600',
        color: '#1a1a2e',
    },
    rowDesc: {
        fontSize: 12,
        color: '#8a94a6',
        marginTop: 2,
    },

    emptyBox: {
        alignItems: 'center',
        paddingVertical: 44,
        gap: 12,
    },
    emptyText: {
        fontSize: 13.5,
        color: '#8a94a6',
        textAlign: 'center',
        paddingHorizontal: 30,
    },

    footNote: {
        fontSize: 11,
        color: '#b0b8c6',
        fontStyle: 'italic',
        textAlign: 'center',
        marginTop: 18,
    },
});