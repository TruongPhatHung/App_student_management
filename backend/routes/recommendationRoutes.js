// routes/recommendationRoutes.js
const express = require('express');
const router = express.Router();
const rec = require('../controllers/recommendationController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// Gợi ý của CHÍNH sinh viên đang đăng nhập — id lấy từ token
router.get('/me', protect, rec.getMine);

// Đo độ chính xác của dự đoán điểm (cho báo cáo)
router.get('/evaluate', protect, isAdmin, rec.evaluate);

module.exports = router;

// ============================================================
// Đăng ký trong server.js:
//
//   app.use('/api/recommendations', require('./routes/recommendationRoutes'));
// ============================================================