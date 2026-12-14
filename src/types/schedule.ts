// types/schedule.ts
//
// Kiểu dữ liệu dùng chung cho màn quản lý lịch học và các component con.
// Trước đây mỗi file khai lại một bản — lệch nhau là nguồn lỗi âm thầm.

export interface Student {
    _id: string;
    fullName: string;
    studentId: string;
    class?: string;
    facultyId?: string;
    departmentId?: string;
}

export interface Faculty {
    _id: string;
    name: string;
    code: string;
}

export interface Department {
    _id: string;
    name: string;
    code: string;
    facultyId: string;
}

export interface Course {
    _id: string;
    courseCode: string;
    courseName: string;
    credits?: number;
}

export interface Lecturer {
    _id: string;
    fullName?: string;
    lecturerId?: string;
    degree?: string;
    status?: string;
    facultyId?: { _id: string; name?: string } | null;
}

export interface Schedule {
    _id: string;
    courseId: Course | { _id: string; courseName: string; courseCode: string };
    lecturerId?: Lecturer | string | null;
    room: string;
    specificDate: string;
    startPeriod?: number;
    endPeriod?: number;

    // Ba trường dưới thuộc mô hình cũ (ca sáng/chiều/tối).
    // Giữ lại để bản ghi chưa chạy migration vẫn hiển thị được.
    session?: string;
    startTime?: string;
    endTime?: string;

    semester: string;
    type: string;
    targetClass: string;
    targetGroup: string;
    studentIds?: string[];
}

export interface Filters {
    facultyId: string;
    departmentId: string;
    class: string;
}

/** Dữ liệu form tạo/sửa lịch. lecturerId luôn là chuỗi ('' = chưa phân công). */
export interface ScheduleForm {
    courseId: string;
    lecturerId: string;
    room: string;
    type: string;
    specificDate: Date;
    startPeriod: number;
    endPeriod: number;
    targetGroup: string;
    targetClass: string;
    semester: string;
    selectedStudents: string[];

    // ----- Lặp buổi học -----
    repeatMode: 'none' | 'weekly' | 'biweekly';
    repeatWeekdays: number[];   // 0 = CN ... 6 = T7
    repeatUntil: Date;
}

/** Gói dữ liệu tham chiếu mà màn hình tải một lần rồi dùng chung */
export interface ScheduleData {
    schedules: Schedule[];
    courses: Course[];
    lecturers: Lecturer[];
    faculties: Faculty[];
    departments: Department[];
    filteredDepartments: Department[];
    classOptions: string[];
    students: Student[];
}

/** Một ngày bị bỏ qua khi tạo hàng loạt, kèm lý do */
export interface SkippedDate {
    date: string;
    reasons: string[];
}