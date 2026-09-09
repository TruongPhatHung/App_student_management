const Schedule = require('../models/Schedule');
const Attendance = require('../models/Attendance');
const Grade = require('../models/Grade');
const User = require('../models/User');

// GET /api/lecturer/my-classes
exports.getMyClasses = async (req, res) => {
  try {
    const { semester } = req.query;
    const filter = { lecturerId: req.user._id };
    if (semester) filter.semester = semester;

    const schedules = await Schedule.find(filter)
      .populate('courseId', 'courseCode courseName credits')
      .sort({ specificDate: 1, startTime: 1 });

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
    const filter = { lecturerId: req.user._id };

    if (from && to) {
      filter.specificDate = { $gte: from, $lte: to };
    }

    const data = await Schedule.find(filter)
      .populate('courseId', 'courseCode courseName credits')
      .sort({ specificDate: 1, startPeriod: 1 })
      .lean();

    res.json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};