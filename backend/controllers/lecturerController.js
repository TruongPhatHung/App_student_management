const Schedule = require('../models/Schedule');
const Attendance = require('../models/Attendance');
const Grade = require('../models/Grade');
const User = require('../models/User');
const ExamBan = require('../models/ExamBan');

// GET /api/lecturer/my-classes
exports.getMyClasses = async (req, res) => {
  try {
    const { semester } = req.query;
    const filter = { lecturerId: req.user._id, type: { $ne: 'exam' } };
    if (semester) filter.semester = semester;

    const schedules = await Schedule.find(filter)
      .populate('courseId', 'courseCode courseName credits')
      .sort({ specificDate: 1, startPeriod: 1 });

    res.json({ success: true, count: schedules.length, data: schedules });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/lecturer/classes/:scheduleId/students
exports.getClassStudents = async (req, res) => {
  try {
    const schedule = await Schedule.findOne({
      _id: req.params.scheduleId,
      lecturerId: req.user._id,          // chặn xem lớp người khác
    }).populate('studentIds', 'fullName studentId email class avatar');

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: 'Không tìm thấy lớp hoặc bạn không phụ trách lớp này',
      });
    }

    res.json({ success: true, data: schedule.studentIds });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/lecturer/attendance/open
exports.openAttendance = async (req, res) => {
  try {
    const { scheduleId } = req.body;

    const schedule = await Schedule.findOne({
      _id: scheduleId,
      lecturerId: req.user._id,
    }).populate('courseId', 'courseCode courseName');

    if (!schedule) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không phụ trách lớp này',
      });
    }

    const existing = await Attendance.findOne({ scheduleId, status: 'active' });
    if (existing) {
      return res.json({ success: true, data: existing, message: 'Phiên đang mở' });
    }

    const session = await Attendance.create({
      scheduleId,
      courseId: schedule.courseId._id,
      courseCode: schedule.courseId.courseCode,
      courseName: schedule.courseId.courseName,
      requestedBy: req.user._id,
      status: 'active',
    });

    res.status(201).json({ success: true, data: session });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/lecturer/grades
exports.upsertGrade = async (req, res) => {
  try {
    const { studentId, courseId, semester, midtermScore, finalScore } = req.body;

    const owns = await Schedule.exists({
      courseId,
      semester,
      lecturerId: req.user._id,
    });
    if (!owns) {
      return res.status(403).json({
        success: false,
        message: 'Bạn không dạy môn này trong học kỳ đã chọn',
      });
    }

    const grade = await Grade.findOneAndUpdate(
      { student: studentId, course: courseId, semester },
      { $set: { midtermScore, finalScore } },
      { new: true, upsert: true, runValidators: true }
    );

    res.json({ success: true, data: grade });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMySchedule = async (req, res) => {
  try {
    const { from, to } = req.query;
    const me = req.user._id;

    const filter = {
      $or: [
        { lecturerId: me },
        { invigilatorIds: me },
      ],
      status: { $ne: 'inactive' },
    };

    if (from && to) {
      filter.specificDate = { $gte: from, $lte: to };
    }

    const data = await Schedule.find(filter)
      .populate('courseId', 'courseCode courseName credits')
      .populate('invigilatorIds', 'fullName degree')
      .sort({ specificDate: 1, startPeriod: 1 })
      .lean();

    // Đánh dấu vai trò để frontend phân biệt dạy / gác thi
    const marked = data.map(s => ({
      ...s,
      myRole: String(s.lecturerId) === String(me) ? 'teach' : 'invigilate',
    }));

    res.json({ success: true, count: marked.length, data: marked });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================================
// THÊM VÀO controllers/lecturerController.js
// ============================================================
//
// Hai endpoint cho giảng viên nhập điểm lớp mình dạy.
//
// Nguyên tắc phân quyền: mọi thao tác đều đi qua `scheduleId`, và
// scheduleId đó phải thuộc về chính giảng viên đang đăng nhập. Không
// bao giờ nhận courseId/semester trực tiếp từ client — làm vậy thì
// giảng viên có thể nhập điểm môn người khác dạy.





/** '8,5' -> 8.5. null nếu trống, NaN nếu không phải số. */
function parseScore(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

/**
 * Lấy lịch học và kiểm tra giảng viên có phụ trách không.
 * Ném lỗi kèm statusCode để hàm gọi trả về đúng mã.
 */
async function ownedSchedule(scheduleId, lecturerId) {
  const schedule = await Schedule.findOne({ _id: scheduleId, lecturerId })
    .populate('courseId', 'courseCode courseName credits');

  if (!schedule) {
    const err = new Error('Bạn không phụ trách lớp học phần này');
    err.statusCode = 403;
    throw err;
  }
  if (!schedule.courseId) {
    const err = new Error('Môn học của lịch này đã bị xoá');
    err.statusCode = 404;
    throw err;
  }
  return schedule;
}

/** Danh sách sinh viên của một lịch học */
async function studentsOfSchedule(schedule) {
  // Lịch nhóm / thực hành: chỉ những người được gán
  if (schedule.isGroupSchedule || (schedule.studentIds || []).length > 0) {
    return User.find({ _id: { $in: schedule.studentIds } })
      .select('_id fullName studentId email class')
      .sort({ fullName: 1 })
      .lean();
  }
  // Lịch cả lớp
  return User.find({ role: 'student', class: schedule.targetClass })
    .select('_id fullName studentId email class')
    .sort({ fullName: 1 })
    .lean();
}

// ============================================
// GET /api/lecturer/classes/:scheduleId/grades
// Danh sách sinh viên + điểm + trạng thái cấm thi, trong một lần gọi
// ============================================
exports.getClassGrades = async (req, res) => {
  try {
    const schedule = await ownedSchedule(req.params.scheduleId, req.user._id);

    const students = await studentsOfSchedule(schedule);

    // Học kỳ lấy thẳng từ lịch — không nhận từ client, nên định dạng
    // luôn khớp với phần lịch học, không bao giờ lệch
    const semester = schedule.semester;

    const [grades, bans] = await Promise.all([
      Grade.find({
        course: schedule.courseId._id,
        semester,
        student: { $in: students.map((s) => s._id) },
      }).lean(),
      ExamBan.find({
        courseId: schedule.courseId._id,
        semester,
        status: 'approved',
        studentId: { $in: students.map((s) => s._id) },
      }).lean(),
    ]);

    const gradeByStudent = new Map(grades.map((g) => [String(g.student), g]));
    const bannedSet = new Set(bans.map((b) => String(b.studentId)));

    const rows = students.map((s) => {
      const g = gradeByStudent.get(String(s._id));
      return {
        studentId: s._id,
        studentCode: s.studentId,
        fullName: s.fullName,
        midtermScore: g?.midtermScore ?? null,
        finalScore: g?.finalScore ?? null,
        // Bị cấm thi thì không được nhập điểm cuối kỳ
        banned: bannedSet.has(String(s._id)),
      };
    });

    res.json({
      success: true,
      data: {
        schedule: {
          _id: schedule._id,
          courseCode: schedule.courseId.courseCode,
          courseName: schedule.courseId.courseName,
          credits: schedule.courseId.credits,
          targetClass: schedule.targetClass,
          targetGroup: schedule.targetGroup,
          type: schedule.type,
          semester,
        },
        count: rows.length,
        rows,
      },
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// POST /api/lecturer/classes/:scheduleId/grades
// Lưu điểm cả lớp một lần
// ============================================
exports.saveClassGrades = async (req, res) => {
  try {
    const schedule = await ownedSchedule(req.params.scheduleId, req.user._id);
    const { rows = [] } = req.body;

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Không có dòng điểm nào để lưu',
      });
    }

    const students = await studentsOfSchedule(schedule);
    const allowed = new Map(students.map((s) => [String(s._id), s]));

    const semester = schedule.semester;

    const bans = await ExamBan.find({
      courseId: schedule.courseId._id,
      semester,
      status: 'approved',
    }).lean();
    const bannedSet = new Set(bans.map((b) => String(b.studentId)));

    const ops = [];
    const failed = [];

    for (const row of rows) {
      const key = String(row.studentId || '');
      const student = allowed.get(key);

      // Chặn nhập điểm cho sinh viên không thuộc lớp này
      if (!student) {
        failed.push({
          studentId: key,
          reason: 'Sinh viên không thuộc lớp học phần này',
        });
        continue;
      }

      const midtermScore = parseScore(row.midtermScore);
      const finalScore = parseScore(row.finalScore);

      const bad = [midtermScore, finalScore].some(
        (s) => s !== null && (Number.isNaN(s) || s < 0 || s > 10)
      );
      if (bad) {
        failed.push({
          studentId: key,
          reason: `${student.fullName}: điểm phải là số từ 0 đến 10`,
        });
        continue;
      }

      // Sinh viên bị cấm thi không có điểm cuối kỳ
      if (bannedSet.has(key) && finalScore !== null) {
        failed.push({
          studentId: key,
          reason: `${student.fullName} đã bị cấm thi, không nhập được điểm cuối kỳ`,
        });
        continue;
      }

      ops.push({
        updateOne: {
          filter: {
            student: student._id,
            course: schedule.courseId._id,
            semester,
          },
          update: { $set: { midtermScore, finalScore } },
          upsert: true,
        },
      });
    }

    let savedCount = 0;
    if (ops.length > 0) {
      const result = await Grade.bulkWrite(ops, { ordered: false });
      savedCount = (result.upsertedCount || 0) + (result.modifiedCount || 0);
    }

    res.json({
      success: true,
      message:
        failed.length > 0
          ? `Đã lưu ${ops.length} dòng, ${failed.length} dòng bị bỏ qua`
          : `Đã lưu điểm cho ${ops.length} sinh viên`,
      requested: rows.length,
      accepted: ops.length,
      savedCount,
      failed,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================================
// THÊM VÀO routes/lecturerRoutes.js
// ============================================================
//
//   router.get('/classes/:scheduleId/grades', protect, ctrl.getClassGrades);
//   router.post('/classes/:scheduleId/grades', protect, ctrl.saveClassGrades);
//
// Chỉ cần `protect` — quyền sở hữu đã được kiểm tra bên trong bằng
// điều kiện lecturerId, chặt hơn isAdmin ở đây.
//
// ============================================================
// GHI CHÚ: upsertGrade cũ
// ============================================================
//
// Hàm upsertGrade sẵn có nhận courseId + semester thẳng từ client và
// kiểm tra quyền bằng Schedule.exists(). Cách đó vẫn an toàn nhưng
// cho phép client tự đặt chuỗi semester — nguồn của việc lệch định dạng
// giữa 'HK1 2026' và 'HK1-2026'. Hai hàm trên lấy semester từ chính
// lịch học nên không thể lệch. Nếu không còn màn nào gọi upsertGrade,
// xoá đi cho gọn.