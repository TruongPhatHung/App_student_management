// models/CourseClass.js
const mongoose = require('mongoose');

const courseClassSchema = new mongoose.Schema({
  classCode: {                    // VD: LTW01_HK1_2526
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
  },
  courseId: {                     // Trỏ về môn học trong danh mục
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: true,
  },
  lecturerId: {                   // Giảng viên phụ trách
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  semester: {                     // Học kỳ: 1, 2, 3
    type: Number,
    required: true,
  },
  academicYear: {                 // Năm học: "2025-2026"
    type: String,
    required: true,
    trim: true,
  },
  students: [{                    // Sinh viên trong lớp
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  maxStudents: {
    type: Number,
    default: 60,
  },
  status: {
    type: String,
    enum: ['open', 'ongoing', 'closed'],
    default: 'open',
  },
}, { timestamps: true });

courseClassSchema.index({ lecturerId: 1, academicYear: 1, semester: 1 });

module.exports = mongoose.model('CourseClass', courseClassSchema);