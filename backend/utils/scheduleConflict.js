// utils/scheduleConflict.js
//
// Kiểm tra trùng lịch theo TIẾT HỌC.
// Hai khoảng tiết [a1,a2] và [b1,b2] chồng nhau khi: a1 <= b2 && b1 <= a2
//
// Cách dùng trong route tạo/sửa lịch:
//   const { checkConflicts } = require('../utils/scheduleConflict');
//   const conflicts = await checkConflicts(scheduleData, excludeId);
//   if (conflicts.length > 0) {
//     return res.status(409).json({ success: false, message: 'Lịch bị trùng', conflicts });
//   }

const Schedule = require('../models/Schedule');

async function checkConflicts(data, excludeId = null) {
  const {
    specificDate,
    startPeriod,
    endPeriod,
    room,
    lecturerId,
    targetClass,
    targetGroup = 'all',
  } = data;

  const conflicts = [];

  // Điều kiện chồng tiết trong cùng một ngày
  const overlap = {
    specificDate,
    startPeriod: { $lte: Number(endPeriod) },
    endPeriod: { $gte: Number(startPeriod) },
    status: { $ne: 'inactive' },
  };

  if (excludeId) {
    overlap._id = { $ne: excludeId };
  }

  const candidates = await Schedule.find(overlap)
    .populate('courseId', 'courseCode courseName')
    .lean();

  const label = (s) => {
    const name = s.courseId?.courseName || 'môn học';
    return `${name} (tiết ${s.startPeriod}-${s.endPeriod})`;
  };

  for (const s of candidates) {
    // 1. Trùng phòng — hai lớp không thể ngồi cùng một phòng
    if (room && s.room && s.room.trim().toLowerCase() === room.trim().toLowerCase()) {
      conflicts.push(`Phòng ${s.room} đã có ${label(s)} của lớp ${s.targetClass}`);
    }

    // 2. Trùng giảng viên — một người không dạy được 2 lớp cùng lúc
    if (lecturerId && s.lecturerId && String(s.lecturerId) === String(lecturerId)) {
      conflicts.push(`Giảng viên đã có ${label(s)} tại phòng ${s.room}`);
    }

    // 3. Trùng lớp — sinh viên không học được 2 môn cùng lúc
    if (targetClass && s.targetClass === targetClass) {
      // Hai nhóm thực hành khác nhau của cùng lớp thì học song song được
      const bothSplit =
        targetGroup !== 'all' &&
        s.targetGroup !== 'all' &&
        s.targetGroup !== targetGroup;

      if (!bothSplit) {
        conflicts.push(`Lớp ${targetClass} đã có ${label(s)} tại phòng ${s.room}`);
      }
    }
  }

  // Bỏ trùng lặp thông báo
  return [...new Set(conflicts)];
}

module.exports = { checkConflicts };