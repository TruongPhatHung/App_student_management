// routes/teachingRequestRoutes.js
const express = require('express');
const router = express.Router();
const tr = require('../controllers/teachingRequestController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

/** Chỉ giảng viên — viết tại chỗ để khỏi phụ thuộc middleware chưa chắc có */
const isLecturer = (req, res, next) =>
    req.user?.role === 'lecturer'
        ? next()
        : res.status(403).json({ success: false, message: 'Chỉ giảng viên dùng được chức năng này' });

// ---------- Giảng viên (đường dẫn cố định đặt trước '/:id') ----------
router.get('/my-sessions', protect, isLecturer, tr.getMySessions);
router.get('/mine', protect, isLecturer, tr.getMyRequests);
router.post('/', protect, isLecturer, tr.createRequest);
router.patch('/:id/cancel', protect, isLecturer, tr.cancelRequest);

// ---------- Admin ----------
router.get('/', protect, isAdmin, tr.getAll);
router.patch('/:id/approve', protect, isAdmin, tr.approve);
router.patch('/:id/reject', protect, isAdmin, tr.reject);

module.exports = router;

// server.js:
//   app.use('/api/teaching-requests', require('./routes/teachingRequestRoutes'));