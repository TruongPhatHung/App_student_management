// constants/attendance.js
//
// Dùng chung cho backend. Nếu frontend cần hiển thị ngưỡng, import
// cùng một chỗ này — đừng chép sang file khác, vì hai bảng lệch nhau
// là lỗi rất khó phát hiện.

/**
 * Ngưỡng vắng KHÔNG PHÉP dẫn tới cấm thi.
 *   practice: vắng đủ 1 buổi là cấm
 *   theory:   vắng QUÁ 3 buổi mới cấm (tức buổi thứ 4)
 * Vắng có phép vẫn hiện trong thống kê nhưng KHÔNG tính vào đây.
 */
const BAN_THRESHOLD = {
    practice: 1,
    theory: 3,
};

/** Với thực hành, chạm ngưỡng là cấm; với lý thuyết, phải vượt ngưỡng */
const IS_INCLUSIVE = {
    practice: true,
    theory: false,
};

const STATUS_LABEL = {
    present: 'Có mặt',
    late: 'Đi trễ',
    excused: 'Vắng có phép',
    absent: 'Vắng không phép',
};

/**
 * Tính thống kê điểm danh của một sinh viên trong một lịch học.
 *
 * @param {Object}   args
 * @param {number}   args.totalSessions - số phiên đã ĐÓNG của lịch này
 * @param {Array}    args.records       - bản ghi của riêng sinh viên đó
 * @param {string}   args.scheduleType  - 'theory' | 'practice'
 */
function summarizeAttendance({ totalSessions = 0, records = [], scheduleType = 'theory' }) {
    const present = records.filter((r) => r.status === 'present').length;
    const late = records.filter((r) => r.status === 'late').length;
    const excused = records.filter((r) => r.status === 'excused').length;

    // Không có bản ghi nào cho buổi đó = vắng không phép.
    // Math.max để phòng trường hợp dữ liệu lệch (bản ghi mồ côi
    // sau khi một phiên bị xóa) khiến kết quả ra số âm.
    const unexcused = Math.max(0, totalSessions - present - late - excused);

    const threshold = BAN_THRESHOLD[scheduleType] ?? BAN_THRESHOLD.theory;
    const inclusive = IS_INCLUSIVE[scheduleType] ?? false;
    const shouldBan = inclusive ? unexcused >= threshold : unexcused > threshold;

    const rate = (n) => (totalSessions > 0 ? Number((n / totalSessions).toFixed(4)) : 0);

    return {
        totalSessions,
        present,
        late,
        excused,
        unexcused,

        // Tổng số buổi không có mặt, gồm cả có phép — dùng để HIỂN THỊ
        absentTotal: excused + unexcused,

        // Đi trễ vẫn tính là đã đến lớp
        attendedCount: present + late,
        attendanceRate: totalSessions > 0 ? rate(present + late) : 1,
        absentRate: rate(excused + unexcused),
        unexcusedRate: rate(unexcused),

        // Con số quyết định cấm thi
        threshold,
        remainingAllowed: Math.max(0, threshold - unexcused + (inclusive ? 0 : 1)),
        shouldBan,
    };
}

module.exports = {
    BAN_THRESHOLD,
    IS_INCLUSIVE,
    STATUS_LABEL,
    summarizeAttendance,
};