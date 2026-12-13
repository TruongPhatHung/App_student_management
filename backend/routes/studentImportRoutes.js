// routes/studentImportRoutes.js
const express = require('express');
const router = express.Router();
const studentImport = require('../controllers/studentImportController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

router.get('/template', protect, isAdmin, studentImport.downloadTemplate);
router.post('/', protect, isAdmin, studentImport.importStudents);

module.exports = router;

// ============================================================
// Đăng ký trong server.js
// ============================================================
//
//   const studentImportRoutes = require('./routes/studentImportRoutes');
//   app.use('/api/student-import', studentImportRoutes);
//
// Gắn ở đường dẫn riêng '/api/student-import' chứ không lồng vào
// '/api/students' — tránh mọi khả năng va với route '/:id' sẵn có.
//
// ⚠️ BẮT BUỘC nâng giới hạn body JSON. Mặc định express.json() chỉ nhận
// 100 KB, file Excel vài trăm sinh viên đổi ra base64 là vượt, server
// trả lỗi 413 "request entity too large" mà không vào tới controller:
//
//   app.use(express.json({ limit: '10mb' }));
//
// Dòng này phải đứng TRƯỚC mọi app.use('/api/...').