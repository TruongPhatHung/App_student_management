const mongoose = require('mongoose');

const lecturerSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true,
  },
  facultyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty',
    required: true,
  },
  departmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    default: null,
  },
  degree: {                 // Học vị
    type: String,
    enum: ['Cử nhân', 'Thạc sĩ', 'Tiến sĩ', 'Phó Giáo sư', 'Giáo sư'],
    default: 'Thạc sĩ',
  },
  title: {                  // Chức danh
    type: String,
    default: 'Giảng viên',
  },
  specialization: {         // Chuyên ngành giảng dạy
    type: String,
    trim: true,
    default: '',
  },
  isHomeroomTeacher: {      // Có làm cố vấn học tập không
    type: Boolean,
    default: false,
  },
  homeroomClasses: [{       // Các lớp đang chủ nhiệm
    type: String,
    trim: true,
  }],
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active',
  },
}, { timestamps: true });

module.exports = mongoose.model('Lecturer', lecturerSchema);