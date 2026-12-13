// utils/files.ts
//
// Chọn file và tải file về — chạy được cả web lẫn điện thoại.
//
// Cần cài:
//   npx expo install expo-document-picker expo-file-system expo-sharing
//
// ⚠️ Dòng import expo-file-system bên dưới viết cho Expo SDK 54 trở lên.
// Mở package.json xem "expo": "~54..." hay thấp hơn:
//   - SDK 54+  : giữ nguyên 'expo-file-system/legacy'
//   - SDK 53-  : đổi thành 'expo-file-system'

import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface PickedFile {
    name: string;
    size: number;
    base64: string;
}

/** Blob -> chuỗi base64 (không kèm tiền tố data:) */
const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const s = String(reader.result || '');
            resolve(s.substring(s.indexOf(',') + 1));
        };
        reader.onerror = () => reject(new Error('Không đọc được file'));
        reader.readAsDataURL(blob);
    });

/**
 * Mở hộp chọn file Excel, trả về nội dung base64.
 * Trả về null nếu người dùng bấm huỷ.
 */
export async function pickExcelFile(): Promise<PickedFile | null> {
    const result = await DocumentPicker.getDocumentAsync({
        type: Platform.OS === 'web' ? ['.xlsx', XLSX_MIME] : [XLSX_MIME, 'application/octet-stream'],
        copyToCacheDirectory: true,
        multiple: false,
    });

    if (result.canceled || !result.assets?.length) return null;
    const asset = result.assets[0];

    if (!/\.xlsx$/i.test(asset.name || '')) {
        throw new Error(
            'Chỉ nhận file .xlsx. File .xls cũ hãy mở bằng Excel rồi chọn "Lưu thành" .xlsx.'
        );
    }

    // Web có sẵn đối tượng File; điện thoại thì đọc qua URI.
    // fetch(uri).blob() + FileReader chạy được ở cả hai, khỏi phụ thuộc
    // API riêng của expo-file-system vốn đổi qua từng phiên bản SDK.
    const blob: Blob = (asset as any).file ?? (await (await fetch(asset.uri)).blob());
    const base64 = await blobToBase64(blob);

    return { name: asset.name, size: asset.size ?? blob.size ?? 0, base64 };
}

/**
 * Tải một file cần đăng nhập về máy.
 *   Web      : trình duyệt tải thẳng về thư mục Downloads.
 *   Điện thoại: lưu tạm rồi mở bảng chia sẻ — lưu vào Files, gửi Zalo, email...
 */
export async function downloadWithAuth(
    url: string,
    token: string | null,
    fileName: string,
    mimeType = XLSX_MIME
): Promise<void> {
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

    if (Platform.OS === 'web') {
        const res = await fetch(url, { headers });
        if (!res.ok) throw new Error(await readError(res));

        const blob = await res.blob();
        const href = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = href;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(href), 1000);
        return;
    }

    const target = `${FileSystem.cacheDirectory}${fileName}`;
    const result = await FileSystem.downloadAsync(url, target, { headers });

    if (result.status !== 200) {
        // Máy chủ trả JSON lỗi — đã bị ghi vào file tạm, đọc ra để báo
        const text = await FileSystem.readAsStringAsync(target).catch(() => '');
        let message = `Máy chủ trả lỗi ${result.status}`;
        try {
            message = JSON.parse(text).message || message;
        } catch { }
        throw new Error(message);
    }

    if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Máy này không hỗ trợ chia sẻ file');
    }
    await Sharing.shareAsync(result.uri, { mimeType, dialogTitle: fileName });
}

/**
 * Lưu một file đã có sẵn nội dung base64 (vd PDF vừa tạo trên máy).
 * Điện thoại: mở bảng chia sẻ. Web: tải về.
 */
export async function saveBase64File(
    base64: string,
    fileName: string,
    mimeType: string
): Promise<void> {
    if (Platform.OS === 'web') {
        const a = document.createElement('a');
        a.href = `data:${mimeType};base64,${base64}`;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
    }

    const target = `${FileSystem.cacheDirectory}${fileName}`;
    await FileSystem.writeAsStringAsync(target, base64, {
        encoding: FileSystem.EncodingType.Base64,
    });
    await Sharing.shareAsync(target, { mimeType, dialogTitle: fileName });
}

async function readError(res: Response): Promise<string> {
    try {
        const body = await res.json();
        return body?.message || `Máy chủ trả lỗi ${res.status}`;
    } catch {
        return `Máy chủ trả lỗi ${res.status}`;
    }
}

/** 12345 -> '12 KB' */
export const formatSize = (bytes: number): string => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};