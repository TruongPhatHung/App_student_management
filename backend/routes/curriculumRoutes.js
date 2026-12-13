// routes/curriculumRoutes.js
//
// Chỉ khai báo đường dẫn và quyền. Xử lý nằm ở
// controllers/curriculumController.js.

const express = require('express');
const router = express.Router();
const curriculum = require('../controllers/curriculumController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// ============================================================
// THỨ TỰ QUAN TRỌNG
// ============================================================
// Express so khớp theo thứ tự khai báo. '/:id' đứng trước thì
// GET /curriculum/stats/summary sẽ rơi vào nó với id = 'stats',
// findById('stats') ném CastError và trả về lỗi 500.
//
// Bản cũ đặt '/stats/summary' và '/program/:programCode' Ở CUỐI file,
// nên hai đường dẫn đó chưa bao giờ chạy được.
// => Mọi đường dẫn cố định phải nằm TRÊN '/:id'.

// ---------- Đường dẫn cố định ----------
router.get('/stats/summary', protect, curriculum.getStats);
router.get('/my-progress', protect, curriculum.getMyProgress);
router.get('/program/:programCode', protect, curriculum.getByProgram);

// ---------- Đọc ----------
router.get('/', protect, curriculum.getAll);

// ---------- Ghi: CHỈ ADMIN ----------
// Bản cũ chỉ có `protect`, tức sinh viên đăng nhập rồi gọi thẳng
// DELETE /api/curriculum/:id là xoá được chương trình khung của trường.
// `isAdmin` đã được import sẵn nhưng không dùng chỗ nào.
router.post('/', protect, isAdmin, curriculum.create);
router.post('/bulk', protect, isAdmin, curriculum.createBulk);
router.put('/:id', protect, isAdmin, curriculum.update);
router.delete('/:id', protect, isAdmin, curriculum.remove);

// ---------- '/:id' luôn ở CUỐI ----------
router.get('/:id', protect, curriculum.getById);

module.exports = router;