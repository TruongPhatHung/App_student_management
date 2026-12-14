// utils/shadow.ts
//
// react-native-web đã bỏ shadowColor / shadowOpacity / shadowRadius /
// shadowOffset, chuyển sang boxShadow của CSS. Nhưng iOS và Android thì
// NGƯỢC LẠI — vẫn chỉ hiểu bộ shadow* cũ (Android dùng elevation).
//
// Nên không thể sửa bằng cách đổi hết sang boxShadow: web hết warning
// nhưng app điện thoại mất bóng đổ. Hàm này trả về đúng bộ thuộc tính
// cho từng nền tảng, khai báo một lần ở một chỗ.
//
// Dùng:
//   import { shadow } from '../utils/shadow';
//   card: { ...shadow('#214D8A', 0.14, 12, 0, 5, 5), backgroundColor: '#fff' }
//
// Hoặc dùng mấy mức dựng sẵn ở cuối file cho gọn:
//   card: { ...SHADOW.card, backgroundColor: '#fff' }

import { Platform, ViewStyle } from 'react-native';

/** Đổi '#214D8A' + opacity -> 'rgba(33,77,138,0.14)' cho boxShadow */
const toRgba = (hex: string, opacity: number): string => {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r},${g},${b},${opacity})`;
};

export const shadow = (
    color = '#000',
    opacity = 0.1,
    radius = 8,
    offsetX = 0,
    offsetY = 3,
    elevation = 4
): ViewStyle => {
    if (Platform.OS === 'web') {
        // boxShadow không có trong kiểu ViewStyle của RN nên phải ép kiểu
        return {
            boxShadow: `${offsetX}px ${offsetY}px ${radius}px ${toRgba(color, opacity)}`,
        } as unknown as ViewStyle;
    }

    if (Platform.OS === 'android') {
        // Android bỏ qua shadowRadius, chỉ nhìn elevation
        return { elevation, shadowColor: color };
    }

    return {
        shadowColor: color,
        shadowOpacity: opacity,
        shadowRadius: radius,
        shadowOffset: { width: offsetX, height: offsetY },
    };
};

/** Mấy mức bóng đổ dùng lại trong app, khỏi nhớ số */
export const SHADOW = {
    /** Thẻ thường: danh sách môn, ô chức năng */
    card: shadow('#214D8A', 0.08, 8, 0, 2, 2),
    /** Thẻ nổi: "Buổi học tiếp theo", modal */
    raised: shadow('#214D8A', 0.14, 12, 0, 5, 5),
    /** Nút hành động nổi, nút quét QR */
    floating: shadow('#214D8A', 0.25, 16, 0, 6, 8),
    /** Thanh header dính trên cùng */
    header: shadow('#000', 0.06, 6, 0, 2, 3),
};