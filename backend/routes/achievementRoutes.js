// routes/achievementRoutes.js
const express = require('express');
const router = express.Router();
const achievement = require('../controllers/achievementController');
const { protect } = require('../middleware/authMiddleware');

// Sinh viên chỉ xem được thành tích của CHÍNH MÌNH — id lấy từ token,
// không nhận từ query. Cho phép truyền id là mở đường xem điểm người khác.
router.get('/me', protect, achievement.getMyAchievement);

module.exports = router;

// ============================================================
// Đăng ký trong server.js / app.js:
//
//   const achievementRoutes = require('./routes/achievementRoutes');
//   app.use('/api/achievements', achievementRoutes);
// ============================================================