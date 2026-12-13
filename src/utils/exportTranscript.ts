// utils/exportTranscript.ts
//
// Xuất bảng điểm cá nhân ra PDF.
//   Điện thoại: tạo file PDF rồi mở bảng chia sẻ (lưu vào Files, gửi Zalo...)
//   Web       : mở trang in của trình duyệt — chọn "Lưu dưới dạng PDF"
//
// Cần cài:  npx expo install expo-print expo-sharing expo-file-system
// (import expo-file-system: xem ghi chú đầu utils/files.ts về SDK 54)

import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { buildTranscriptHtml, type TranscriptData, type TranscriptExtra } from './transcriptHtml';

export async function exportTranscriptPdf(
    data: TranscriptData,
    extra: TranscriptExtra = {}
): Promise<void> {
    const html = buildTranscriptHtml(data, extra);

    if (Platform.OS === 'web') {
        // expo-print trên web chỉ in được trang đang mở, không nhận HTML.
        // Mở cửa sổ mới chứa bảng điểm rồi gọi in.
        //
        // Phải gọi window.open NGAY trong lượt bấm nút, trước mọi await —
        // trình duyệt chặn cửa sổ bật lên nếu không do người dùng bấm.
        const w = window.open('', '_blank');
        if (!w) {
            throw new Error('Trình duyệt đã chặn cửa sổ bật lên. Cho phép pop-up cho trang này rồi thử lại.');
        }
        w.document.open();
        w.document.write(html);
        w.document.close();
        // Đợi trang vẽ xong mới in, không thì bản in trống. Có trình duyệt
        // bắn onload với trang ghi bằng document.write, có trình duyệt không —
        // nên thử cả hai đường, cờ `printed` đảm bảo chỉ in một lần.
        let printed = false;
        const doPrint = () => {
            if (printed) return;
            printed = true;
            try {
                w.focus();
                w.print();
            } catch { }
        };
        w.onload = doPrint;
        setTimeout(doPrint, 600);
        return;
    }

    const { uri } = await Print.printToFileAsync({ html, base64: false });

    // Đổi tên file tạm (dạng Print-ABC123.pdf) thành tên dễ nhận
    const target = `${FileSystem.cacheDirectory}bang-diem-${data.profile.studentCode || 'sv'}.pdf`;
    await FileSystem.deleteAsync(target, { idempotent: true });
    await FileSystem.moveAsync({ from: uri, to: target });

    if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Máy này không hỗ trợ chia sẻ file');
    }
    await Sharing.shareAsync(target, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: 'Bảng điểm',
    });
}