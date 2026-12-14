// routes/paymentRoutes.js
const express = require('express');
const router = express.Router();
const p = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');

const isStudent = (req, res, next) =>
    req.user?.role === 'student'
        ? next()
        : res.status(403).json({ success: false, message: 'Chỉ sinh viên dùng được chức năng này' });

// ---------- VNPay gọi — KHÔNG có protect ----------
// Hai đường này do trình duyệt (return) và máy chủ VNPay (IPN) gọi, không
// có token đăng nhập. An toàn nhờ kiểm chữ ký HMAC trong controller.
router.get('/vnpay/return', p.vnpayReturn);
router.get('/vnpay/ipn', p.vnpayIpn);

// ---------- Sinh viên ----------
router.post('/vnpay', protect, isStudent, p.createVnpay);
router.post('/transfer', protect, isStudent, p.createTransfer);
router.patch('/:id/cancel', protect, isStudent, p.cancelMine);

module.exports = router;