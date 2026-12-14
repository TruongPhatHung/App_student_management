const Schedule = require('../models/Schedule');
const User = require('../models/User');
const { checkConflicts } = require('../utils/scheduleConflict');

// GET /api/schedules/unassigned — lịch chưa có giảng viên
exports.getUnassigned = async (req, res) => {
  try {
    const { semester } = req.query;
    const filter = {
      $or: [{ lecturerId: null }, { lecturerId: { $exists: false } }],
      status: { $ne: 'inactive' },
    };
    if (semester) filter.semester = semester;

    const data = await Schedule.find(filter)
      .populate('courseId', 'courseCode courseName credits')
      .sort({ specificDate: 1, startPeriod: 1 })
      .lean();

    res.json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/schedules/by-lecturer/:lecturerId
exports.getByLecturer = async (req, res) => {
  try {
    const { semester } = req.query;
    const filter = {
  $or: [
    { lecturerId: req.params.lecturerId },
    { invigilatorIds: req.params.lecturerId },
  ],
};
    if (semester) filter.semester = semester;

    const data = await Schedule.find(filter)
      .populate('courseId', 'courseCode courseName credits')
      .sort({ specificDate: 1, startPeriod: 1 })
      .lean();

    // Đếm số tiết để biết tải giảng dạy
    const totalPeriods = data.reduce(
      (sum, s) => sum + ((s.endPeriod || 0) - (s.startPeriod || 0) + 1), 0
    );

    res.json({ success: true, count: data.length, totalPeriods, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/schedules/:id/assign-lecturer
exports.assignLecturer = async (req, res) => {
  try {
    const { lecturerId } = req.body;
    const schedule = await Schedule.findById(req.params.id);

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy lịch học' });
    }

    // Gỡ phân công
    if (!lecturerId) {
      schedule.lecturerId = null;
      schedule.lecturer = '';
      await schedule.save();
      return res.json({ success: true, message: 'Đã gỡ phân công giảng viên' });
    }

    const lecturer = await User.findById(lecturerId);
    if (!lecturer || lecturer.role !== 'lecturer') {
      return res.status(400).json({ success: false, message: 'Tài khoản không phải giảng viên' });
    }
    if (lecturer.status === 'inactive') {
      return res.status(400).json({
        success: false,
        message: 'Giảng viên đang bị vô hiệu hóa, không thể phân công'
      });
    }

    // ⚠️ Chặn xếp trùng giờ cho cùng một giảng viên
    const conflicts = await checkConflicts(
      {
        specificDate: schedule.specificDate,
        startPeriod: schedule.startPeriod,
        endPeriod: schedule.endPeriod,
        lecturerId,
        room: null,          // phòng và lớp đã xác thực lúc tạo lịch
        targetClass: null,
      },
      schedule._id
    );

    if (conflicts.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Giảng viên đã có lịch dạy trùng giờ',
        conflicts,
      });
    }

    schedule.lecturerId = lecturer._id;
    schedule.lecturer = lecturer.fullName;
    await schedule.save();

    res.json({ success: true, message: `Đã phân công cho ${lecturer.fullName}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/schedules/exams/unassigned — ca thi chưa đủ người gác
exports.getExamsNeedingInvigilators = async (req, res) => {
  try {
    const { semester } = req.query;
    const filter = {
      type: 'exam',
      status: { $ne: 'inactive' },
      $or: [
        { invigilatorIds: { $size: 0 } },
        { invigilatorIds: { $exists: false } },
      ],
    };
    if (semester) filter.semester = semester;

    const data = await Schedule.find(filter)
      .populate('courseId', 'courseCode courseName')
      .sort({ specificDate: 1, startPeriod: 1 })
      .lean();

    res.json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/schedules/:id/assign-invigilators
exports.assignInvigilators = async (req, res) => {
  try {
    const { invigilatorIds = [] } = req.body;
    const schedule = await Schedule.findById(req.params.id);

    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Không tìm thấy ca thi' });
    }
    if (schedule.type !== 'exam') {
      return res.status(400).json({ success: false, message: 'Lịch này không phải ca thi' });
    }

    // Gỡ toàn bộ phân công
    if (invigilatorIds.length === 0) {
      schedule.invigilatorIds = [];
      await schedule.save();
      return res.json({ success: true, message: 'Đã gỡ phân công coi thi' });
    }

    const lecturers = await User.find({
      _id: { $in: invigilatorIds },
      role: 'lecturer',
      status: { $ne: 'inactive' },
    });

    if (lecturers.length !== invigilatorIds.length) {
      return res.status(400).json({
        success: false,
        message: 'Có tài khoản không phải giảng viên hoặc đang bị vô hiệu hóa',
      });
    }

    const conflicts = await checkConflicts(
      {
        specificDate: schedule.specificDate,
        startPeriod: schedule.startPeriod,
        endPeriod: schedule.endPeriod,
        invigilatorIds,
        type: 'exam',
        room: null,
        targetClass: null,
      },
      schedule._id
    );

    if (conflicts.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cán bộ coi thi bị trùng lịch',
        conflicts,
      });
    }

    schedule.invigilatorIds = invigilatorIds;
    await schedule.save();

    res.json({
      success: true,
      message: `Đã phân công ${lecturers.length} cán bộ coi thi`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};