// routes/tuitionRoutes.js
const express = require('express');
const router = express.Router();
const t = require('../controllers/tuitionController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// ---------- Sinh viên ----------
router.get('/my', protect, t.getMyTuition);

// ---------- Admin: đơn giá & phát hành ----------
router.get('/rates', protect, isAdmin, t.getRates);
router.post('/rates', protect, isAdmin, t.saveRate);
router.delete('/rates/:id', protect, isAdmin, t.deleteRate);
router.post('/generate', protect, isAdmin, t.generateInvoices);

// ---------- Admin: công nợ (đường dẫn cố định trước '/:id') ----------
router.get('/export', protect, isAdmin, t.exportDebts);
router.get('/pending-transfers', protect, isAdmin, t.pendingTransfers);
router.patch('/payments/:id/confirm', protect, isAdmin, t.confirmTransfer);
router.patch('/payments/:id/reject', protect, isAdmin, t.rejectTransfer);

router.get('/invoices', protect, isAdmin, t.listInvoices);
router.get('/invoices/:id', protect, isAdmin, t.getInvoice);
router.post('/invoices/:id/adjustments', protect, isAdmin, t.addAdjustment);
router.delete('/invoices/:id/adjustments/:adjId', protect, isAdmin, t.removeAdjustment);
router.post('/invoices/:id/payments', protect, isAdmin, t.recordPayment);
router.patch('/invoices/:id/cancel', protect, isAdmin, t.cancelInvoice);
router.patch('/invoices/:id/reopen', protect, isAdmin, t.reopenInvoice);

module.exports = router;