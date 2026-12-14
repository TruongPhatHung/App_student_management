// routes/gradeExportRoutes.js
const express = require('express');
const router = express.Router();
const gradeExport = require('../controllers/gradeExportController');
const { protect } = require('../middleware/authMiddleware');

// Chỉ cần đăng nhập — controller tự chặn: giảng viên chỉ xuất lớp mình
// dạy, admin xuất mọi lớp, sinh viên luôn bị từ chối vì không phải
// lecturerId của lịch nào.
router.get('/class/:scheduleId', protect, gradeExport.exportClassGrades);

module.exports = router;

// server.js:
//   app.use('/api/grade-export', require('./routes/gradeExportRoutes'));