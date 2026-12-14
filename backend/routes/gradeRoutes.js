// routes/gradeRoutes.js
const express = require('express');
const router = express.Router();
const gradeController = require('../controllers/gradeController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// ============================================
// [ADMIN] — bắt buộc có isAdmin
// ============================================
// ⚠️ Bản cũ chỉ có `protect`: sinh viên đăng nhập rồi gọi thẳng
// POST /api/grades/admin là tự sửa được điểm của chính mình.
router.get('/admin', protect, isAdmin, gradeController.getGradesBySemester);
router.post('/admin', protect, isAdmin, gradeController.updateGrade);

// Lưu nhiều điểm một lần — xem gradeController-bulk.js
router.post('/admin/bulk', protect, isAdmin, gradeController.updateGradesBulk);

// ============================================
// [STUDENT]
// ============================================
 router.get('/my-transcript', protect, gradeController.getMyTranscript);
router.get('/student/me', protect, gradeController.getMyGrades);
router.get('/student/gpa', protect, gradeController.getMyGPA);
router.get('/class/average', protect, gradeController.getClassAverage);
router.get('/class/gpa-summary', protect, gradeController.getClassGPASummary);
router.get('/summary', protect, isAdmin, gradeController.getSemesterSummary);

module.exports = router;