// routes/notificationRoutes.js
const express = require('express');
const router = express.Router();
const n = require('../controllers/notificationController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// ---------- Admin (đường cố định — phải đứng TRƯỚC /:id) ----------
router.post('/send', protect, isAdmin, n.send);
router.get('/sent', protect, isAdmin, n.listSent);
router.delete('/sent/:batchId', protect, isAdmin, n.recall);
router.get('/audience-options', protect, isAdmin, n.audienceOptions);

// ---------- Mọi người dùng: thông báo của chính mình ----------
router.get('/', protect, n.getMine);
router.get('/unread-count', protect, n.unreadCount);
router.patch('/read-all', protect, n.markAllRead);
router.patch('/:id/read', protect, n.markRead);
router.delete('/:id', protect, n.removeMine);

module.exports = router;

// ============================================================
// Đăng ký trong server.js:
//
//   app.use('/api/notifications', require('./routes/notificationRoutes'));
// ============================================================
