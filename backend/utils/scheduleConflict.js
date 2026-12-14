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

/** Đưa mọi kiểu id (ObjectId, string, object đã populate) về string để so sánh */
const idStr = (v) => {
  if (!v) return '';
  if (typeof v === 'object') return String(v._id || v);
  return String(v);
};

/** Hai mảng id có phần tử chung không */
const shareAny = (a = [], b = []) => {
  const setB = new Set(b.map(idStr).filter(Boolean));
  return a.map(idStr).some((x) => x && setB.has(x));
};

async function checkConflicts(data, excludeId = null) {
  const {
    specificDate,
    startPeriod,
    endPeriod,
    room,
    lecturerId,
    targetClass,
    targetGroup = 'all',
    invigilatorIds = [],
    type = 'theory',
  } = data;

  const sp = Number(startPeriod);
  const ep = Number(endPeriod);

  if (!specificDate || !Number.isInteger(sp) || !Number.isInteger(ep)) {
    throw new Error('Thiếu ngày hoặc khoảng tiết để kiểm tra trùng lịch');
  }

  const conflicts = [];

  // Điều kiện chồng tiết trong cùng một ngày
  const overlap = {
    specificDate,
    startPeriod: { $lte: ep },
    endPeriod: { $gte: sp },
    status: { $ne: 'inactive' },
  };

  if (excludeId) {
    overlap._id = { $ne: excludeId };
  }

  // Lấy MỘT lần, mọi kiểm tra bên dưới dùng chung kết quả này
  const candidates = await Schedule.find(overlap)
    .populate('courseId', 'courseCode courseName')
    .populate('lecturerId', 'fullName')
    .populate('invigilatorIds', 'fullName')
    .lean();

  const label = (s) => {
    const name = s.courseId?.courseName || 'môn học';
    const kind = s.type === 'exam' ? 'ca thi' : 'lịch';
    return `${kind} ${name} (tiết ${s.startPeriod}-${s.endPeriod})`;
  };

  const myInvigilators = invigilatorIds.map(idStr).filter(Boolean);
  const myLecturer = idStr(lecturerId);

  for (const s of candidates) {
    const sLecturer = idStr(s.lecturerId);
    const sInvigilators = (s.invigilatorIds || []).map(idStr).filter(Boolean);

    // 1. Trùng phòng — hai lớp không thể ngồi cùng một phòng
    if (room && s.room && s.room.trim().toLowerCase() === room.trim().toLowerCase()) {
      conflicts.push(`Phòng ${s.room} đã có ${label(s)} của lớp ${s.targetClass}`);
    }

    // 2. Trùng giảng viên — một người không dạy được 2 lớp cùng lúc
    if (myLecturer && sLecturer && sLecturer === myLecturer) {
      conflicts.push(`Giảng viên đã có ${label(s)} tại phòng ${s.room}`);
    }

    // 2b. Giảng viên đang được xếp gác thi vào đúng giờ này
    if (myLecturer && sInvigilators.includes(myLecturer)) {
      conflicts.push(`Giảng viên đang gác ${label(s)} tại phòng ${s.room}`);
    }

    // 3. Trùng lớp — sinh viên không học được 2 môn cùng lúc
    if (targetClass && s.targetClass === targetClass) {
      // Hai nhóm thực hành khác nhau của cùng lớp thì học song song được.
      // Lịch thi thì không: cả lớp thi chung, không tách nhóm.
      const bothSplit =
        type !== 'exam' &&
        s.type !== 'exam' &&
        targetGroup !== 'all' &&
        s.targetGroup !== 'all' &&
        s.targetGroup !== targetGroup;

      if (!bothSplit) {
        conflicts.push(`Lớp ${targetClass} đã có ${label(s)} tại phòng ${s.room}`);
      }
    }

    // 4. Trùng người gác thi
    if (myInvigilators.length) {
      // 4a. Người gác này đã được xếp gác một ca thi khác
      if (shareAny(myInvigilators, sInvigilators)) {
        conflicts.push(`Cán bộ coi thi đã được xếp gác ${label(s)} tại phòng ${s.room}`);
      }

      // 4b. Người gác này đang có tiết dạy vào đúng giờ đó
      if (sLecturer && myInvigilators.includes(sLecturer)) {
        const name = s.lecturerId?.fullName || 'Cán bộ coi thi';
        conflicts.push(`${name} đang có ${label(s)} tại phòng ${s.room}`);
      }
    }
  }

  // Bỏ trùng lặp thông báo
  return [...new Set(conflicts)];
}

module.exports = { checkConflicts };