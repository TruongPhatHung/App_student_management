const express = require('express');
const router = express.Router();
const { protect, isLecturer } = require('../middleware/authMiddleware');
const ctrl = require('../controllers/lecturerController');

router.use(protect, isLecturer);

router.get('/my-classes', ctrl.getMyClasses);
router.get('/classes/:scheduleId/students', ctrl.getClassStudents);
router.post('/attendance/open', ctrl.openAttendance);
router.put('/grades', ctrl.upsertGrade);
router.get('/my-schedule', ctrl.getMySchedule);
router.get('/classes/:scheduleId/grades', protect, ctrl.getClassGrades);
router.post('/classes/:scheduleId/grades', protect, ctrl.saveClassGrades);

module.exports = router;