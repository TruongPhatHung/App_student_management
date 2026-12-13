// constants/features.ts
//
// Danh sách chức năng của sinh viên, dùng chung cho trang chủ và màn
// "Tất cả tính năng". Khai một chỗ để hai màn không bao giờ lệch nhau —
// thêm chức năng mới chỉ cần sửa file này.
//
// ⚠️ `href` phải trỏ tới màn hình CÓ THẬT. Đối chiếu với thư mục app/
// trước khi thêm; trỏ sai thì bấm vào là lỗi điều hướng.

import type { Ionicons } from '@expo/vector-icons';

export interface Feature {
    /** Khoá duy nhất, dùng làm key khi render */
    key: string;
    title: string;
    /** Mô tả ngắn, hiện ở màn Tất cả */
    desc: string;
    icon: keyof typeof Ionicons.glyphMap;
    color: string;
    href: string;
    category: CategoryKey;
    /** Hiện ở trang chủ hay không */
    onHome?: boolean;
}

export type CategoryKey = 'study' | 'attendance' | 'info' | 'account' | 'finance' | 'suggestions';

export const CATEGORIES: { key: CategoryKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'study', label: 'Học tập', icon: 'school-outline' },
    { key: 'attendance', label: 'Chuyên cần & Rèn luyện', icon: 'checkmark-done-outline' },
    { key: 'info', label: 'Thông tin', icon: 'newspaper-outline' },
    { key: 'account', label: 'Tài khoản', icon: 'person-outline' },
    { key: 'finance', label: 'Học phí', icon: 'wallet-outline' },
    { key: 'suggestions', label: 'Gợi ý cho bạn', icon: 'sparkles-outline' },


];

export const FEATURES: Feature[] = [
    // ----- Học tập -----
    {
        key: 'schedule',
        title: 'Lịch học',
        desc: 'Thời khóa biểu theo tuần, xem tiết và phòng',
        icon: 'calendar-outline',
        color: '#4F7BFF',
        href: '/tabs/ScheduleScreen',
        category: 'study',
        onHome: true,
    },
    {
        key: 'grades',
        title: 'Xem điểm',
        desc: 'Điểm từng môn, điểm trung bình và xếp loại',
        icon: 'document-text-outline',
        color: '#FF8A4C',
        href: '/tabs/GradeScreen',
        category: 'study',
        onHome: true,
    },
    {
        key: 'exam',
        title: 'Lịch thi',
        desc: 'Ngày thi, phòng thi, hình thức và thời lượng',
        icon: 'school-outline',
        color: '#EA5455',
        href: '/tabs/ScheduleScreen',
        category: 'study',
        onHome: true,
    },
    {
        key: 'curriculum',
        title: 'Chương trình',
        desc: 'Chương trình khung của ngành đang học',
        icon: 'book-outline',
        color: '#7367F0',
        href: '/tabs/CurriculumStudentScreen',
        category: 'study',
        onHome: true,
    },

    // ----- Chuyên cần & Rèn luyện -----
    {
        key: 'attendance',
        title: 'Điểm danh',
        desc: 'Quét mã QR hoặc nhập mã giảng viên đưa',
        icon: 'qr-code-outline',
        color: '#28C76F',
        href: '/tabs/AttendanceScreen',
        category: 'attendance',
        onHome: true,
    },
 
    {
        key: 'training',
        title: 'Rèn luyện',
        desc: 'Điểm rèn luyện và xếp loại từng học kỳ',
        icon: 'ribbon-outline',
        color: '#EF4B4B',
        href: '/tabs/GradeScreen',
        category: 'attendance',
    },
    {
        key: 'achievements',
        title: 'Thành tích',
        desc: 'Khen thưởng và thành tích đã đạt được',
        icon: 'trophy-outline',
        color: '#FF9F43',
        href: '/tabs/AchievementScreen',
        category: 'attendance',
        onHome: true,
    },

    // ----- Thông tin -----
    {
        key: 'notification',
        title: 'Thông báo',
        desc: 'Thông báo từ nhà trường và giảng viên',
        icon: 'notifications-outline',
        color: '#F2B233',
        href: '/tabs/NotificationScreen',
        category: 'info',
    },
    {
        key: 'news',
        title: 'Tin tức',
        desc: 'Tin tức và sự kiện của trường',
        icon: 'newspaper-outline',
        color: '#20B28A',
        href: '/tabs/NewsScreen',
        category: 'info',
    },
    // ----- Học phí -----
    {
        key: 'tuition',
        title: 'Học phí',
        desc: 'Xem công nợ, thanh toán VNPay hoặc chuyển khoản',
        icon: 'wallet-outline',
        color: '#237804',
        href: '/tabs/TuitionScreen',
        category: 'finance',
        onHome: true,
    },
    {
        key: 'suggestions',
        title: 'Gợi ý',
        desc: 'Hệ thống gợi ý',
        icon: 'sparkles-outline',
        color: '#3721de',
        href: '/tabs/SuggestionsScreen',
        category: 'suggestions',
        onHome: true,
    },

    {
        key: 'feedback',
        title: 'Góp ý',
        desc: 'Gửi góp ý tới phòng đào tạo',
        icon: 'chatbubble-ellipses-outline',
        color: '#13c2c2',
        href: '/tabs/screens-for-profile/FeedbackScreen',
        category: 'info',
        onHome: true,
    },

    // ----- Tài khoản -----
    {
        key: 'profile',
        title: 'Cá nhân',
        desc: 'Thông tin sinh viên và ảnh đại diện',
        icon: 'person-circle-outline',
        color: '#8a94a6',
        href: '/tabs/ProfileScreen',
        category: 'account',
    },
    {
        key: 'password',
        title: 'Đổi mật khẩu',
        desc: 'Thay đổi mật khẩu đăng nhập',
        icon: 'lock-closed-outline',
        color: '#5b6b85',
        href: '/tabs/ChangePasswordScreen',
        category: 'account',
    },
];

/** Bảy chức năng hiện thẳng ở trang chủ, ô thứ tám là nút "Tất cả" */
export const HOME_FEATURES = FEATURES.filter((f) => f.onHome).slice(0, 7);

/** Bỏ dấu tiếng Việt để tìm kiếm không cần gõ dấu */
export const removeDiacritics = (s: string): string =>
    s
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase();

/** Tìm chức năng theo tên hoặc mô tả, không phân biệt dấu */
export const searchFeatures = (keyword: string): Feature[] => {
    const kw = removeDiacritics(keyword.trim());
    if (!kw) return FEATURES;
    return FEATURES.filter(
        (f) =>
            removeDiacritics(f.title).includes(kw) || removeDiacritics(f.desc).includes(kw)
    );
};