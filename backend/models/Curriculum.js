// models/Curriculum.js — Chương trình khung
//
// Một chương trình khung gồm NHIỀU học phần. Mỗi bản ghi ở đây là
// một dòng "môn X thuộc chương trình Y, học ở học kỳ Z".
//
// Chương trình khung là DANH SÁCH MÔN PHẢI HỌC của cả ngành — nó không
// mang trạng thái hoàn thành của ai. Sinh viên A đã qua môn, sinh viên B
// chưa, cùng một dòng khung. Vì vậy `status` và `completedDate` đã bị bỏ:
// tiến độ của từng sinh viên suy ra từ bảng điểm (xem getMyProgress
// trong controllers/curriculumController.js).

const mongoose = require('mongoose');

const curriculumSchema = new mongoose.Schema(
    {
        // ---- Học phần ----
        courseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Course',
            required: true,
        },
        // Chụp lại lúc thêm, để khung cũ không đổi theo khi Course bị sửa tên
        courseCode: { type: String, required: true, trim: true },
        courseName: { type: String, required: true, trim: true },
        credits: { type: Number, required: true, min: 1 },

        // ---- Chương trình ----
        programName: { type: String, required: true, trim: true },

        // KHÔNG unique. Một chương trình có hàng trăm môn nên mã này lặp
        // lại ở mọi dòng của cùng chương trình — đánh unique ở đây thì
        // chỉ thêm được đúng MỘT môn cho cả ngành.
        programCode: { type: String, required: true, trim: true, uppercase: true },

        facultyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Faculty',
            required: true,
        },
        departmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Department',
            required: true,
        },

        // ---- Vị trí trong chương trình ----
        semester: { type: String, required: true, enum: ['HK1', 'HK2', 'HK3'] },
        academicYear: { type: String, required: true, trim: true }, // '2025-2026'

        notes: { type: String, default: '', trim: true },

        createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    {
        timestamps: true,
        toJSON: { virtuals: true },
        toObject: { virtuals: true },
    }
);

// ---- Index ----

// Một môn chỉ xuất hiện MỘT lần trong một chương trình. Đây mới là ràng
// buộc đúng, thay cho unique trên programCode.
curriculumSchema.index({ programCode: 1, courseId: 1 }, { unique: true });

curriculumSchema.index({ departmentId: 1, semester: 1, academicYear: 1 });
curriculumSchema.index({ facultyId: 1 });

// ---- Virtual ----

/**
 * Khoá học kỳ theo cùng định dạng với Schedule, Grade, TrainingPoint:
 * 'HK1' + '2025-2026' -> 'HK1 2025'.
 *
 * Quy ước cả app (constants/semesters.ts): số năm trong 'HK1 2025' là năm
 * BẮT ĐẦU năm học — năm học bắt đầu tháng 9/2025. Nên lấy vế đầu của
 * '2025-2026', không phải vế sau.
 *
 * Nhờ vậy đối chiếu được khung với điểm và lịch mà không phải đổi dữ liệu
 * đang có. Tách riêng semester/academicYear vẫn hợp lý cho khung, vì khung
 * gắn với khoá tuyển sinh chứ không phải một học kỳ cụ thể.
 */
curriculumSchema.virtual('semesterKey').get(function () {
    const startYear = String(this.academicYear || '').split('-')[0].trim();
    return /^\d{4}$/.test(startYear) ? `${this.semester} ${startYear}` : this.semester;
});

module.exports = mongoose.model('Curriculum', curriculumSchema);