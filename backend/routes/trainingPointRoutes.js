// ============================================================
// routes/trainingPointRoutes.js
// ============================================================

  const express = require('express');
  const router = express.Router();
  const { protect, isAdmin } = require('../middleware/authMiddleware');
  const ctrl = require('../controllers/trainingPointController');

  router.get('/', protect, isAdmin, ctrl.getBySemester);
  router.post('/bulk', protect, isAdmin, ctrl.saveBulk);
  router.get('/student/:studentId', protect, ctrl.getHistory);

  module.exports = router;

