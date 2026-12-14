// models/Attendance.js
//
// Hai model trong một file vì chúng luôn đi cùng nhau:
//   AttendanceSession — một buổi giảng viên mở điểm danh
//   AttendanceRecord  — một sinh viên trong một buổi đó
//
// Nguyên tắc: KHÔNG lưu sẵn "vắng". Sinh viên không điểm danh thì
// không có bản ghi nào, và số buổi vắng được suy ra:
//   vắng = tổng số buổi đã đóng - (có mặt + đi trễ + có phép)
// Nhờ vậy mở thêm một buổi là mọi thống kê tự đúng, không phải
// đi tạo bản ghi 'absent' cho từng sinh viên.

const mongoose = require('mongoose');

// ============================================
// 1. PHIÊN ĐIỂM DANH
// ============================================
const attendanceSessionSchema = new mongoose.Schema({
    scheduleId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Schedule',
        required: true,
    },
    courseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: true,
    },
    lecturerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },

    // Chép lại lúc mở phiên để thống kê không phụ thuộc lịch bị sửa/xóa sau này
    targetClass: { type: String, required: true, trim: true },
    semester: { type: String, required: true, trim: true },
    specificDate: { type: String, required: true },   // YYYY-MM-DD
    startPeriod: { type: Number, required: true, min: 1, max: 13 },
    endPeriod: { type: Number, required: true, min: 1, max: 13 },

    // Loại buổi học — quyết định ngưỡng cấm thi (thực hành chặt hơn lý thuyết)
    scheduleType: {
        type: String,
        enum: ['theory', 'practice', 'exam'],
        default: 'theory',
    },

    // ----- Mã điểm danh -----
    // Sinh ở SERVER, không sinh ở máy giảng viên: máy khách lệch giờ
    // thì mã sai, và người khác đoán được thuật toán.
    code: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
    },
    codeExpiresAt: {
        type: Date,
        required: true,
    },
    // Đổi mã bao lâu một lần (giây). 0 = mã cố định suốt phiên.
    codeRotateSeconds: {
        type: Number,
        default: 45,
        min: 0,
    },

    status: {
        type: String,
        enum: ['active', 'closed'],
        default: 'active',
    },

    // Vào sau ngần này phút thì ghi nhận là 'late' thay vì 'present'
    allowLateMinutes: {
        type: Number,
        default: 15,
        min: 0,
    },

    openedAt: { type: Date, default: Date.now },
    closedAt: { type: Date, default: null },

    // Tổng sĩ số lúc mở phiên, để tính phần trăm có mặt của buổi đó
    expectedStudents: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

// Mỗi lịch học chỉ được có MỘT phiên đang mở tại một thời điểm.
// partialFilterExpression để chỉ ràng buộc trên phiên 'active' —
// lịch đó vẫn mở lại được vào buổi sau.
attendanceSessionSchema.index(
    { scheduleId: 1, status: 1 },
    { unique: true, partialFilterExpression: { status: 'active' } }
);

attendanceSessionSchema.index({ lecturerId: 1, createdAt: -1 });
attendanceSessionSchema.index({ targetClass: 1, semester: 1 });
// Tra mã nhanh khi sinh viên gửi lên
attendanceSessionSchema.index({ code: 1, status: 1 });

attendanceSessionSchema.pre('validate', function () {
    if (this.startPeriod > this.endPeriod) {
        throw new Error('Tiết bắt đầu không được lớn hơn tiết kết thúc');
    }
     
});

/** Mã còn hiệu lực không */
attendanceSessionSchema.methods.isCodeValid = function (input) {
    if (this.status !== 'active') return false;
    if (this.codeExpiresAt && this.codeExpiresAt < new Date()) return false;
    if (!input) return false;
    return String(input).trim().toUpperCase() === this.code;
};

/** Sinh viên vào lúc này thì tính có mặt hay đi trễ */
attendanceSessionSchema.methods.statusForNow = function (now = new Date()) {
    const limit = new Date(this.openedAt.getTime() + this.allowLateMinutes * 60000);
    return now > limit ? 'late' : 'present';
};

// ============================================
// 2. BẢN GHI ĐIỂM DANH
// ============================================
const attendanceRecordSchema = new mongoose.Schema({
    sessionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AttendanceSession',
        required: true,
    },
    scheduleId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Schedule',
        required: true,
    },
    courseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: true,
    },
    studentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },

    // Chép lại để thống kê theo học kỳ không phải join ngược về Schedule
    semester: { type: String, required: true, trim: true },

    status: {
        type: String,
        enum: ['present', 'late', 'excused'],
        required: true,
    },
    // Lưu ý: KHÔNG có 'absent'. Vắng là trạng thái suy ra từ việc
    // không có bản ghi, xem ghi chú đầu file.

    method: {
        type: String,
        enum: ['qr', 'code', 'manual'],
        required: true,
    },

    checkedAt: { type: Date, default: Date.now },

    // Lý do nghỉ phép, hoặc ghi chú khi giảng viên sửa tay
    note: { type: String, trim: true, default: '' },

    // Giảng viên nào sửa tay. Null nghĩa là sinh viên tự điểm danh.
    editedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
    },
}, { timestamps: true });

// Một sinh viên chỉ có MỘT bản ghi trong một phiên.
// Chặn bấm hai lần, và chặn cả trường hợp hai request tới cùng lúc.
attendanceRecordSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });

// Phục vụ thống kê "sinh viên X trong môn Y học kỳ Z"
attendanceRecordSchema.index({ studentId: 1, courseId: 1, semester: 1 });
attendanceRecordSchema.index({ scheduleId: 1, studentId: 1 });

const AttendanceSession = mongoose.model('AttendanceSession', attendanceSessionSchema);
const AttendanceRecord = mongoose.model('AttendanceRecord', attendanceRecordSchema);

module.exports = { AttendanceSession, AttendanceRecord };