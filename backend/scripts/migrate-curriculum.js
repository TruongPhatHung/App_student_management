// scripts/migrate-curriculum.js
//
// Chạy MỘT LẦN, sau khi thay models/Curriculum.js:
//
//   node scripts/migrate-curriculum.js           (xem trước, không đổi gì)
//   node scripts/migrate-curriculum.js --apply   (thực hiện)
//
// Làm ba việc:
//   1. Gỡ index unique trên programCode — chính nó chặn không cho thêm
//      môn thứ hai vào cùng một chương trình.
//   2. Tạo index unique mới trên (programCode, courseId).
//   3. Bỏ hai trường status và completedDate khỏi mọi bản ghi.
//
// Dữ liệu môn học KHÔNG bị xoá. Nếu bước 2 báo trùng, script dừng lại và
// in ra các cặp trùng để bạn tự quyết giữ dòng nào.

require('dotenv').config();
const mongoose = require('mongoose');

const APPLY = process.argv.includes('--apply');

const log = (...a) => console.log(APPLY ? '[ÁP DỤNG]' : '[XEM TRƯỚC]', ...a);

(async () => {
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
        console.error('Thiếu MONGO_URI trong .env');
        process.exit(1);
    }

    await mongoose.connect(uri);
    const col = mongoose.connection.db.collection('curricula');

    // ---- 1. Gỡ index unique cũ ----
    const indexes = await col.indexes();
    const badIndex = indexes.find(
        (i) => i.unique && i.key && Object.keys(i.key).join(',') === 'programCode'
    );

    if (badIndex) {
        log(`Gỡ index unique "${badIndex.name}" trên programCode`);
        if (APPLY) await col.dropIndex(badIndex.name);
    } else {
        log('Không thấy index unique trên programCode — có thể đã gỡ rồi');
    }

    // ---- 2. Kiểm tra trùng trước khi tạo index mới ----
    const dupes = await col
        .aggregate([
            { $group: { _id: { p: '$programCode', c: '$courseId' }, n: { $sum: 1 } } },
            { $match: { n: { $gt: 1 } } },
        ])
        .toArray();

    if (dupes.length > 0) {
        console.error(`\nCó ${dupes.length} cặp (chương trình, môn) bị trùng:`);
        for (const d of dupes.slice(0, 20)) {
            console.error(`  ${d._id.p} + môn ${d._id.c}  (${d.n} dòng)`);
        }
        console.error('\nXoá bớt dòng thừa rồi chạy lại. Chưa tạo index mới.');
        await mongoose.disconnect();
        process.exit(1);
    }

    log('Tạo index unique (programCode, courseId)');
    if (APPLY) {
        await col.createIndex({ programCode: 1, courseId: 1 }, { unique: true });
    }

    // ---- 3. Bỏ status / completedDate ----
    const withStatus = await col.countDocuments({
        $or: [{ status: { $exists: true } }, { completedDate: { $exists: true } }],
    });

    log(`Bỏ status/completedDate ở ${withStatus} bản ghi`);
    if (APPLY && withStatus > 0) {
        const r = await col.updateMany(
            {},
            { $unset: { status: '', completedDate: '' } }
        );
        log(`Đã cập nhật ${r.modifiedCount} bản ghi`);
    }

    // ---- 4. Chuẩn hoá programCode về chữ hoa ----
    const lower = await col.countDocuments({
        programCode: { $regex: '[a-z]' },
    });
    if (lower > 0) {
        log(`Chuyển ${lower} programCode về chữ hoa`);
        if (APPLY) {
            await col.updateMany({}, [
                { $set: { programCode: { $toUpper: '$programCode' } } },
            ]);
        }
    }

    console.log(
        APPLY
            ? '\nXong. Khởi động lại server.'
            : '\nĐây mới là xem trước. Chạy lại kèm --apply để thực hiện.'
    );

    await mongoose.disconnect();
})().catch((e) => {
    console.error(e);
    process.exit(1);
});