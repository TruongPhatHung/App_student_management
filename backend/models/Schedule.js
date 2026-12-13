// models/Schedule.js
const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: true,
  },

  // ⚠️ SỬA: sinh viên nằm ở collection User, không phải Student
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
  },
  studentIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],

  // ✅ MỚI: tham chiếu giảng viên thật, thay cho so khớp bằng tên
  lecturerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  // Giữ lại để hiển thị nhanh và tương thích dữ liệu cũ.
  // Bỏ required để bản ghi cũ không vỡ khi validate.
  lecturer: {
    type: String,
    trim: true,
    default: '',
  },

  type: {
    type: String,
    enum: ['theory', 'practice', 'exam'],
    required: true,
    default: 'theory'
  },
  room: {
    type: String,
    required: true,
    trim: true,
  },
  targetClass: {
    type: String,
    required: true,
  },
  specificDate: {
    type: String, // YYYY-MM-DD
    required: true,
  },
  session: {
    type: String, // morning, afternoon, evening
    required: true,
  },
  targetGroup: {
    type: String,
    default: 'all',
  },

  // ✅ MỚI: tiết học — đơn vị nhỏ nhất để kiểm tra trùng lịch
  startPeriod: {
    type: Number,
    min: 1,
    max: 13,
    required: [true, 'Thiếu tiết bắt đầu'],
  },
  endPeriod: {
    type: Number,
    min: 1,
    max: 13,
    required: [true, 'Thiếu tiết kết thúc'],
  },
  // Cán bộ coi thi — chỉ dùng khi type === 'exam'
  invigilatorIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],

  exam: {
    format: { type: String, enum: ['Tự luận', 'Trắc nghiệm', 'Vấn đáp', 'Thực hành'] },
    durationMinutes: { type: Number, min: 15, max: 300 },
    note: { type: String, trim: true, default: '' },
  },
  dayOfWeek: [{
    type: Number,
    enum: [0, 1, 2, 3, 4, 5, 6]
  }],
  startTime: {
    type: String,
    required: true,
    validate: {
      validator: function (v) {
        return /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
      },
      message: props => `${props.value} is not a valid time format (HH:MM)`,
    },
  },
  endTime: {
    type: String,
    required: true,
    validate: {
      validator: function (v) {
        return /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/.test(v);
      },
      message: props => `${props.value} is not a valid time format (HH:MM)`,
    },
  },
  semester: {
    type: String,
    required: true,
    trim: true,
  },
  maxStudents: {
    type: Number,
    required: true,
    min: 1,
    default: 50,
  },
  currentStudents: {
    type: Number,
    default: 0,
    min: 0,
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'full'],
    default: 'active',
  },
  isGroupSchedule: {
    type: Boolean,
    default: false,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, {
  timestamps: true,
});

// Index phục vụ kiểm tra trùng lịch và truy vấn lịch dạy
scheduleSchema.index({ specificDate: 1, startPeriod: 1, endPeriod: 1 });
scheduleSchema.index({ lecturerId: 1, specificDate: 1 });
scheduleSchema.index({ room: 1, specificDate: 1 });
scheduleSchema.index({ targetClass: 1, specificDate: 1 });
scheduleSchema.index({ invigilatorIds: 1, specificDate: 1 });

// Kiểm tra tiết bắt đầu không lớn hơn tiết kết thúc
scheduleSchema.pre('validate', function () {
  if (this.startPeriod > this.endPeriod) {
    throw new Error('Tiết bắt đầu không được lớn hơn tiết kết thúc');
  }
});

// Tự động cập nhật status dựa trên currentStudents
scheduleSchema.pre('save', function () {
  if (this.currentStudents >= this.maxStudents) {
    this.status = 'full';
  } else if (this.status === 'full' && this.currentStudents < this.maxStudents) {
    this.status = 'active';
  }
});

module.exports = mongoose.model('Schedule', scheduleSchema);