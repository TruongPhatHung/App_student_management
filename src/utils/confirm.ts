// utils/confirm.ts
//
// Alert của React Native chỉ hiện được 1 nút trên web (window.alert),
// nên mọi hộp thoại nhiều nút đều im lặng khi chạy trình duyệt.
// File này gom lại 3 hàm dùng chung cho cả web và mobile.

import { router } from 'expo-router';
import { Alert, Platform } from 'react-native';

/**
 * Hộp thoại xác nhận Có / Không.
 * Trả về true nếu người dùng đồng ý.
 *
 *   const ok = await confirmAction('Xóa giảng viên', 'Bạn có chắc?', 'Xóa');
 *   if (!ok) return;
 */
export function confirmAction(
    title: string,
    message: string,
    confirmText = 'Xác nhận',
    cancelText = 'Hủy'
): Promise<boolean> {
    if (Platform.OS === 'web') {
        // window.confirm có 2 nút và trả về boolean, khác window.alert
        return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    }

    return new Promise((resolve) => {
        Alert.alert(
            title,
            message,
            [
                { text: cancelText, style: 'cancel', onPress: () => resolve(false) },
                { text: confirmText, style: 'destructive', onPress: () => resolve(true) },
            ],
            // Bấm ra ngoài / nút back Android = hủy, không để Promise treo mãi
            { cancelable: true, onDismiss: () => resolve(false) }
        );
    });
}

/**
 * Thông báo 1 nút. Chờ người dùng bấm OK rồi mới chạy tiếp.
 *
 *   await notify('Thành công', 'Đã tạo tài khoản');
 *   goBackOr('/admin/lecturer-management');
 */
export function notify(title: string, message = ''): Promise<void> {
    if (Platform.OS === 'web') {
        window.alert(message ? `${title}\n\n${message}` : title);
        return Promise.resolve();
    }

    return new Promise((resolve) => {
        Alert.alert(
            title,
            message,
            [{ text: 'OK', onPress: () => resolve() }],
            { cancelable: true, onDismiss: () => resolve() }
        );
    });
}

/**
 * Quay lại màn hình trước. Nếu không có gì để lùi
 * (mở thẳng URL trên web, hoặc F5 tại trang đó) thì về màn hình dự phòng.
 *
 *   goBackOr('/admin/lecturer-management');
 */
export function goBackOr(fallback: string) {
    if (router.canGoBack()) {
        router.back();
    } else {
        router.replace(fallback as any);
    }
}