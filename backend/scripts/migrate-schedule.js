// scripts/migrate-schedule.js
//
// CHẠY THỬ (không ghi gì vào DB):
//   node scripts/migrate-schedule.js
//
// CHẠY THẬT:
//   node scripts/migrate-schedule.js --apply
//
// ⚠️ SAO LƯU TRƯỚC KHI CHẠY THẬT:
//   mongodump --uri="<MONGODB_URI>" --out=backup-$(date +%F)

const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const Schedule = require('../models/Schedule');
const User = require('../models/User');
const { SESSION_RANGE } = require('../constants/periods');

const APPLY = process.argv.includes('--apply');

// Bỏ dấu, gộp khoảng trắng, viết thường — để so tên linh hoạt hơn
function normalize(name) {
  return String(name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Đã kết nối MongoDB');
  console.log(APPLY ? '🔴 CHẾ ĐỘ GHI THẬT\n' : '🔵 CHẾ ĐỘ CHẠY THỬ (không ghi gì)\n');

  // 1. Lấy toàn bộ giảng viên, lập bảng tra theo tên đã chuẩn hóa
  const lecturers = await User.find({ role: 'lecturer' })
    .select('_id fullName lecturerId')
    .lean();

  const byName = new Map();
  const duplicateNames = new Set();

  lecturers.forEach(l => {
    const key = normalize(l.fullName);
    if (byName.has(key)) duplicateNames.add(key);
    byName.set(key, l);
  });

  console.log(`👤 Tìm thấy ${lecturers.length} tài khoản giảng viên`);
  if (duplicateNames.size > 0) {
    console.log(`⚠️  Có ${duplicateNames.size} tên bị trùng — các bản ghi này sẽ bỏ qua, cần gán tay:`);
    duplicateNames.forEach(n => console.log(`   - ${n}`));
  }
  console.log('');

  // 2. Duyệt toàn bộ Schedule
  const schedules = await Schedule.find({}).lean();
  console.log(`📅 Tổng số lịch học: ${schedules.length}\n`);

  const stats = {
    matched: 0,
    unmatched: 0,
    skippedDuplicate: 0,
    alreadyHasId: 0,
    periodsFilled: 0,
  };

  const unmatchedNames = new Map();
  const updates = [];

  for (const s of schedules) {
    const set = {};

    // --- Gán lecturerId ---
    if (s.lecturerId) {
      stats.alreadyHasId++;
    } else {
      const key = normalize(s.lecturer);

      if (!key) {
        stats.unmatched++;
        unmatchedNames.set('(trống)', (unmatchedNames.get('(trống)') || 0) + 1);
      } else if (duplicateNames.has(key)) {
        stats.skippedDuplicate++;
      } else {
        const found = byName.get(key);
        if (found) {
          set.lecturerId = found._id;
          stats.matched++;
        } else {
          stats.unmatched++;
          unmatchedNames.set(s.lecturer, (unmatchedNames.get(s.lecturer) || 0) + 1);
        }
      }
    }

    // --- Gán tiết học từ ca học ---
    if (!s.startPeriod || !s.endPeriod) {
      const range = SESSION_RANGE[s.session] || SESSION_RANGE.morning;
      set.startPeriod = range.start;
      set.endPeriod = range.end;
      stats.periodsFilled++;
    }

    if (Object.keys(set).length > 0) {
      updates.push({ _id: s._id, set });
    }
  }

  // 3. Báo cáo
  console.log('─'.repeat(50));
  console.log('KẾT QUẢ ĐỐI CHIẾU');
  console.log('─'.repeat(50));
  console.log(`✅ Ghép được giảng viên:        ${stats.matched}`);
  console.log(`⏭️  Đã có lecturerId từ trước:  ${stats.alreadyHasId}`);
  console.log(`⚠️  Bỏ qua vì tên trùng:        ${stats.skippedDuplicate}`);
  console.log(`❌ Không tìm thấy giảng viên:   ${stats.unmatched}`);
  console.log(`🕐 Điền tiết học:               ${stats.periodsFilled}`);
  console.log('');

  if (unmatchedNames.size > 0) {
    console.log('Các tên KHÔNG khớp tài khoản nào (cần tạo tài khoản hoặc sửa tay):');
    [...unmatchedNames.entries()]
      .sort((a, b) => b[1] - a[1])
      .forEach(([name, count]) => console.log(`   "${name}" — ${count} lịch`));
    console.log('');
  }

  // 4. Ghi
  if (!APPLY) {
    console.log(`🔵 Chạy thử xong. Sẽ cập nhật ${updates.length} bản ghi.`);
    console.log('   Chạy lại với --apply để ghi thật.');
    await mongoose.disconnect();
    return;
  }

  console.log(`🔴 Đang cập nhật ${updates.length} bản ghi...`);

  const bulk = updates.map(u => ({
    updateOne: { filter: { _id: u._id }, update: { $set: u.set } }
  }));

  if (bulk.length > 0) {
    const result = await Schedule.bulkWrite(bulk);
    console.log(`✅ Đã cập nhật ${result.modifiedCount} bản ghi`);
  } else {
    console.log('ℹ️  Không có gì để cập nhật');
  }

  const remaining = await Schedule.countDocuments({ lecturerId: null });
  if (remaining > 0) {
    console.log(`\n⚠️  Còn ${remaining} lịch chưa có lecturerId.`);
    console.log('   Những lịch này sẽ KHÔNG hiện trong trang lịch dạy của giảng viên.');
    console.log('   Hãy tạo tài khoản cho các tên ở trên rồi chạy lại script.');
  }

  await mongoose.disconnect();
  console.log('\n🏁 Xong');
}

run().catch(err => {
  console.error('❌ Lỗi:', err);
  process.exit(1);
});