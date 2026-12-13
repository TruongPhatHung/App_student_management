// a_styles/style_lecturer_class.ts
import { StyleSheet } from 'react-native';

const PRIMARY = '#214D8A';
const INK = '#1f2933';
const MUTED = '#6b7280';
const BORDER = '#e5e7eb';

export const styles = StyleSheet.create({
  safeContainer: { flex: 1, backgroundColor: '#fff' },
  container: { flex: 1, backgroundColor: '#f5f7fb' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },

  // ----- Tìm kiếm & lọc -----
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
    backgroundColor: '#fff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 15, color: INK },
  chipRow: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: BORDER,
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
  chipText: { fontSize: 13, color: INK },
  chipTextActive: { color: '#fff', fontWeight: '600' },

  // ----- Thẻ lớp -----
  listContent: { padding: 16, paddingTop: 4, gap: 12 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: BORDER,
    borderLeftWidth: 4,
    borderLeftColor: PRIMARY,
    gap: 8,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  courseName: { flex: 1, fontSize: 16, fontWeight: '600', color: INK },
  classBadge: { fontSize: 13, fontWeight: '700', color: PRIMARY },
  courseCode: { fontSize: 13, color: MUTED },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 13, color: MUTED },

  // ----- Trống / lỗi -----
  emptyTitle: { fontSize: 16, fontWeight: '600', color: INK, marginTop: 8 },
  emptyText: { fontSize: 14, color: MUTED, textAlign: 'center', marginTop: 6 },
  errorText: { fontSize: 14, color: '#b42318', textAlign: 'center' },
  retryButton: {
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
    backgroundColor: PRIMARY,
  },
  retryButtonText: { color: '#fff', fontWeight: '600' },

  // ----- Chi tiết lớp -----
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: BORDER,
    borderLeftWidth: 4,
    borderLeftColor: PRIMARY,
    gap: 6,
    marginBottom: 14,
  },
  infoTitle: { fontSize: 20, fontWeight: '700', color: INK },
  infoSub: { fontSize: 14, color: MUTED },
  infoDivider: { height: 1, backgroundColor: BORDER, marginVertical: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoRowText: { fontSize: 14, color: '#374151' },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: INK, marginBottom: 8 },

  studentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: BORDER,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#e3eefb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: PRIMARY, fontWeight: '700' },
  studentName: { fontSize: 15, fontWeight: '600', color: INK },
  studentSub: { fontSize: 13, color: MUTED, marginTop: 1 },
});