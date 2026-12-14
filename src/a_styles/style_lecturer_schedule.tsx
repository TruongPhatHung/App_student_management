import { StyleSheet } from 'react-native';

export const ROW_HEIGHT = 46;      // chiều cao 1 tiết
export const GUTTER_WIDTH = 42;    // cột số tiết bên trái
export const DAY_WIDTH = 195;      // chiều rộng 1 cột ngày

export const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: '#214D8A',
  },
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },

  // ===== Header =====
  header: {
    backgroundColor: '#214D8A',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#ffffff',
    marginLeft: 12,
    flex: 1,
  },

  // ===== Thanh chọn tuần =====
  weekBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  weekNavButton: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#f1f3f5',
  },
  weekLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#214D8A',
    textAlign: 'center',
  },
  weekSubLabel: {
    fontSize: 11,
    color: '#888',
    textAlign: 'center',
    marginTop: 1,
  },
  todayButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: '#6C63FF',
  },
  todayButtonText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '600',
  },

  // ===== Lưới =====
  gridWrapper: {
    flex: 1,
  },
  dayHeaderRow: {
    flexDirection: 'row',
    backgroundColor: '#eef2f9',
    borderBottomWidth: 1,
    borderBottomColor: '#d5deeb',
  },
  gutterHeader: {
    width: GUTTER_WIDTH,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#d5deeb',
  },
  gutterHeaderText: {
    fontSize: 10,
    color: '#8a94a6',
    fontWeight: '600',
  },
  dayHeader: {
    width: DAY_WIDTH,
    paddingVertical: 8,
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#d5deeb',
  },
  dayHeaderToday: {
    backgroundColor: '#dce7f8',
  },
  dayName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#214D8A',
  },
  dayDate: {
    fontSize: 12,
    color: '#5b6b85',
    marginTop: 2,
  },
  dayNameToday: {
    color: '#6C63FF',
  },

  // Thân lưới
  gridBody: {
    flexDirection: 'row',
  },
  gutterColumn: {
    width: GUTTER_WIDTH,
    borderRightWidth: 1,
    borderRightColor: '#d5deeb',
    backgroundColor: '#f6f8fb',
  },
  gutterCell: {
    height: ROW_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#e9edf3',
  },
  gutterCellText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8a94a6',
  },
  gutterCellTime: {
    fontSize: 8,
    color: '#b0b8c6',
  },
  dayColumn: {
    width: DAY_WIDTH,
    borderRightWidth: 1,
    borderRightColor: '#e9edf3',
    position: 'relative',
  },
  dayColumnToday: {
    backgroundColor: '#fafbff',
  },
  gridCell: {
    height: ROW_HEIGHT,
    borderBottomWidth: 1,
    borderBottomColor: '#eef1f5',
  },
  sessionDivider: {
    borderBottomWidth: 1.5,
    borderBottomColor: '#d5deeb',
  },

  // ===== Thẻ môn học =====
  classCard: {
    position: 'absolute',
    left: 4,
    right: 4,
    backgroundColor: '#e8e4d9',
    borderRadius: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#8a7f6b',
    paddingHorizontal: 6,
    paddingVertical: 6,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  classCardPractice: {
    backgroundColor: '#dff0d8',
    borderLeftColor: '#52c41a',
  },
  classCardExam: {
    backgroundColor: '#fde2e2',
    borderLeftColor: '#ff4d4f',
  },
  classCourseName: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#2c2c2c',
    textAlign: 'center',
  },
  classCourseCode: {
    fontSize: 9,
    color: '#5a5a5a',
    textAlign: 'center',
    marginTop: 2,
  },
  classPeriod: {
    fontSize: 10,
    color: '#2c2c2c',
    textAlign: 'center',
    marginTop: 4,
  },
  classRoom: {
    fontSize: 10,
    color: '#2c2c2c',
    textAlign: 'center',
    marginTop: 2,
  },

  // ===== Trạng thái =====
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 15,
    color: '#999',
    marginTop: 12,
  },
  emptySubText: {
    fontSize: 12,
    color: '#bbb',
    marginTop: 4,
  },

  // ===== Modal chi tiết =====
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#d9d9d9',
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 13,
    color: '#888',
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f5',
    gap: 12,
  },
  detailLabel: {
    fontSize: 13,
    color: '#888',
    width: 90,
  },
  detailValue: {
    fontSize: 14,
    color: '#333',
    flex: 1,
    fontWeight: '500',
  },
  typeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 12,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  closeButton: {
    marginTop: 20,
    backgroundColor: '#f1f3f5',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },

  legendBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
    gap: 18,
},
legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
},
legendDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderLeftWidth: 3,
},
legendText: {
    fontSize: 11,
    color: '#5b6b85',
},

  
});