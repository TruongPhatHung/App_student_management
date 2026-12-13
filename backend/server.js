const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

dotenv.config();

const app = express();
const isDev = process.env.NODE_ENV !== 'production';

// ============================================
// Tạo thư mục uploads nếu chưa có
// ============================================
const uploadDir = path.join(__dirname, 'uploads/avatars');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  console.log('📁 Created uploads/avatars directory');
}

// ============================================
// Middleware
// ============================================
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'cache-control', 'pragma', 'expires'],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (avatar)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Logging chỉ bật ở môi trường dev
if (isDev) {
  app.use((req, res, next) => {
    console.log(`📡 ${req.method} ${req.url}`);
    next();
  });
}

// ============================================
// Route public (không cần auth)
// ============================================
app.get('/api/test', (req, res) => {
  res.json({ success: true, message: 'Server OK' });
});

// ============================================
// ROUTES — mỗi route tự quản lý auth riêng
// ============================================
app.use(express.json({ limit: '10mb' }));
const routes = {
  '/api/auth': 'authRoutes',
  '/api/admin': 'adminRoutes',
  '/api/users': 'userRoutes',
  '/api/faculties': 'facultyRoutes',
  '/api/departments': 'departmentRoutes',
  '/api/courses': 'courses',
  '/api/attendance': 'attendanceRoutes',
  '/api/schedules': 'scheduleRoutes',
  '/api/news': 'newsRoutes',
  '/api/feedback': 'feedbackRoutes',
  '/api/curriculum': 'curriculumRoutes',
  '/api/grades': 'gradeRoutes',
  '/api/training-points': 'trainingPointRoutes',
  '/api/achievements': 'achievementRoutes',
  '/api/lecturer': 'lecturerRoutes',
  '/api/student-import': 'studentImportRoutes',
  '/api/grade-export': 'gradeExportRoutes',
  '/api/teaching-requests': 'teachingRequestRoutes',
  '/api/tuition': 'tuitionRoutes',
  '/api/payments': 'paymentRoutes',
   '/api/recommendations': 'recommendationRoutes',
   '/api/notifications': 'notificationRoutes',
   '/api/search': 'searchRoutes'
    
};

for (const [prefix, file] of Object.entries(routes)) {
  app.use(prefix, require(`./routes/${file}`));
}

// /api/students dùng 2 file nên khai báo riêng, thứ tự có ý nghĩa
app.use('/api/students', require('./routes/updateRequestRoutes'));
app.use('/api/students', require('./routes/studentRoutes'));

// ============================================
// 404 — route không tồn tại
// ============================================
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Không tìm thấy endpoint: ${req.method} ${req.originalUrl}`,
  });
});

// ============================================
// Error handling middleware
// ============================================
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

// ============================================
// CONNECT DB → START SERVER
// ============================================
async function startServer() {
  try {
    console.log('⏳ Connecting MongoDB...');

    await mongoose.connect(process.env.MONGODB_URI);

    console.log('✅ MongoDB connected');

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📁 Uploads directory: ${uploadDir}`);
      console.log(`📋 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 Đã nạp ${Object.keys(routes).length + 2} nhóm route`);
    });

  } catch (err) {
    console.error('❌ MongoDB Error:', err.message);
    process.exit(1);
  }
}

startServer();