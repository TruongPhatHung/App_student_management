// constants/periods.js
// Bảng tiết học — sửa giờ ở đây nếu trường bạn quy định khác.
// Mọi nơi khác đều tham chiếu file này, không hard-code giờ.

const PERIODS = [
  { period: 1, start: '07:00', end: '07:50', session: 'morning' },
  { period: 2, start: '08:00', end: '08:50', session: 'morning' },
  { period: 3, start: '09:00', end: '09:50', session: 'morning' },
  { period: 4, start: '10:00', end: '10:50', session: 'morning' },
  { period: 5, start: '11:00', end: '11:50', session: 'morning' },

  { period: 6, start: '13:00', end: '13:50', session: 'afternoon' },
  { period: 7, start: '14:00', end: '14:50', session: 'afternoon' },
  { period: 8, start: '15:00', end: '15:50', session: 'afternoon' },
  { period: 9, start: '16:00', end: '16:50', session: 'afternoon' },
  { period: 10, start: '17:00', end: '17:50', session: 'afternoon' },

  { period: 11, start: '18:00', end: '18:50', session: 'evening' },
  { period: 12, start: '19:00', end: '19:50', session: 'evening' },
  { period: 13, start: '20:00', end: '20:50', session: 'evening' },
  { period: 14, start: '21:00', end: '21:50', session: 'evening' },
  { period: 15, start: '22:00', end: '22:50', session: 'evening' },
];

// Ca học ứng với khoảng tiết nào
const SESSION_RANGE = {
  morning: { start: 1, end: 5 },
  afternoon: { start: 6, end: 10 },
  evening: { start: 11, end: 15 },
};

/**
 * Lấy giờ bắt đầu và kết thúc từ khoảng tiết.
 * VD: getTimeRange(11, 13) → { startTime: '18:00', endTime: '20:50' }
 */
function getTimeRange(startPeriod, endPeriod) {
  const first = PERIODS.find(p => p.period === Number(startPeriod));
  const last = PERIODS.find(p => p.period === Number(endPeriod));

  if (!first || !last) {
    throw new Error(`Tiết học không hợp lệ: ${startPeriod} - ${endPeriod}`);
  }

  return { startTime: first.start, endTime: last.end };
}

/**
 * Suy ra ca học từ tiết bắt đầu.
 */
function getSession(startPeriod) {
  const p = PERIODS.find(x => x.period === Number(startPeriod));
  return p ? p.session : 'morning';
}

module.exports = { PERIODS, SESSION_RANGE, getTimeRange, getSession };