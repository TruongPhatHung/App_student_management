// routes/attendanceRoutes.js
const express = require('express');
const router = express.Router();

const { protect, isAdmin } = require('../middleware/authMiddleware');
const ctrl = require('../controllers/attendanceController');

// ---- Admin: đề nghị cấm thi ----
// Đặt trước '/:id' để Express không khớp id = 'exam-bans', 'overview'
router.get('/exam-bans', protect, isAdmin, ctrl.listBans);
router.put('/exam-bans/:id/review', protect, isAdmin, ctrl.reviewBan);
router.get('/overview', protect, isAdmin, ctrl.getOverview);

// ---- Sinh viên ----
router.post('/check-in', protect, ctrl.checkIn);
router.get('/my-attendance', protect, ctrl.getMyAttendance);

// ---- Giảng viên ----
router.post('/sessions', protect, ctrl.openSession);
router.get('/sessions/:id/code', protect, ctrl.getCurrentCode);
router.get('/sessions/:id', protect, ctrl.getSessionDetail);
router.put('/sessions/:id/manual', protect, ctrl.markManual);
router.put('/sessions/:id/close', protect, ctrl.closeSession);

router.get('/schedules/:scheduleId/stats', protect, ctrl.getScheduleStats);
router.post('/exam-bans', protect, ctrl.proposeBan);

module.exports = router;