// routes/scheduleRoutes.js
const express = require('express');
const router = express.Router();

const { protect, isAdmin } = require('../middleware/authMiddleware');
const schedule = require('../controllers/scheduleController');
const assign = require('../controllers/scheduleAssignController');

// ---- Phân công giảng dạy / coi thi ----
// Đặt trước mọi route '/:id' để Express không khớp nhầm id = 'unassigned', 'exams'...
router.get('/unassigned', protect, isAdmin, assign.getUnassigned);
router.get('/exams/unassigned', protect, isAdmin, assign.getExamsNeedingInvigilators);
router.get('/by-lecturer/:lecturerId', protect, isAdmin, assign.getByLecturer);
// router.get('/my-teaching/:lecturerId', protect, assign.getMySchedule);
router.put('/:id/assign-lecturer', protect, isAdmin, assign.assignLecturer);
router.put('/:id/assign-invigilators', protect, isAdmin, assign.assignInvigilators);

// ---- Lịch học ----
router.get('/', protect, schedule.getAll);
router.get('/student/:studentId', protect, schedule.getByStudent);
router.post('/', protect, isAdmin, schedule.create);
// '/bulk' phải đứng TRƯỚC '/:id', nếu không Express khớp id = 'bulk'
router.post('/bulk', protect, isAdmin, schedule.createBulk);
router.delete('/bulk', protect, isAdmin, schedule.removeMany);

router.put('/:id', protect, isAdmin, schedule.update);
router.delete('/:id', protect, isAdmin, schedule.remove);

module.exports = router;