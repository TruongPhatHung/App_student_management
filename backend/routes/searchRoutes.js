// routes/searchRoutes.js
const express = require('express');
const router = express.Router();
const search = require('../controllers/searchController');
const { protect } = require('../middleware/authMiddleware');

// Dữ liệu tìm kiếm của CHÍNH người đang đăng nhập
router.get('/corpus', protect, search.corpus);

module.exports = router;

// ============================================================
// Đăng ký trong server.js:
//
//   app.use('/api/search', require('./routes/searchRoutes'));
// ============================================================
