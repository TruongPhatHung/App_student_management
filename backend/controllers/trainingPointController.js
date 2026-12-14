// controllers/trainingPointController.js
//
// Chấm điểm rèn luyện theo học kỳ. Chỉ admin.

const TrainingPoint = require('../models/TrainingPoint');
const User = require('../models/User');

/** '88' hoặc 88 -> 88. null nếu trống, NaN nếu không phải số. */
function parsePoint(v) {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(String(v).replace(',', '.'));
    return Number.isFinite(n) ? n : NaN;
}

// ============================================
// GET /api/training-points?semester=HK1%202026&targetClass=KTPM2311
// ============================================
exports.getBySemester = async (req, res) => {
    try {
        const { semester, targetClass } = req.query;

        if (!semester) {
            return res.status(400).json({ success: false, message: 'Thiếu học kỳ' });
        }

        const studentFilter = { role: 'student' };
        if (targetClass) studentFilter.class = targetClass;

        const students = await User.find(studentFilter)
            .select('_id fullName studentId class')
            .sort({ studentId: 1 })
            .lean();

        const points = await TrainingPoint.find({
            semester,
            studentId: { $in: students.map((s) => s._id) },
        }).lean();

        const byStudent = new Map(points.map((p) => [String(p.studentId), p]));

        const data = students.map((s) => {
            const p = byStudent.get(String(s._id));
            return {
                studentId: s._id,
                studentCode: s.studentId,
                fullName: s.fullName,
                class: s.class,
                point: p?.point ?? null,
                note: p?.note || '',
                updatedAt: p?.updatedAt || null,
            };
        });

        res.json({ success: true, count: data.length, semester, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================
// POST /api/training-points/bulk
// Body: { semester, rows: [{ studentId, point, note }] }
// ============================================
exports.saveBulk = async (req, res) => {
    try {
        const { semester, rows = [] } = req.body;

        if (!semester) {
            return res.status(400).json({ success: false, message: 'Thiếu học kỳ' });
        }
        if (!Array.isArray(rows) || rows.length === 0) {
            return res.status(400).json({ success: false, message: 'Không có dòng nào để lưu' });
        }
        if (rows.length > 300) {
            return res.status(400).json({
                success: false,
                message: 'Tối đa 300 sinh viên mỗi lần lưu',
            });
        }

        // Chỉ nhận id thật sự là sinh viên
        const ids = rows.map((r) => r.studentId).filter(Boolean);
        const students = await User.find({ _id: { $in: ids }, role: 'student' })
            .select('_id fullName')
            .lean();
        const valid = new Map(students.map((s) => [String(s._id), s]));

        const ops = [];
        const deletions = [];
        const failed = [];

        for (const row of rows) {
            const key = String(row.studentId || '');
            const student = valid.get(key);

            if (!student) {
                failed.push({ studentId: key, reason: 'Không tìm thấy sinh viên' });
                continue;
            }

            const point = parsePoint(row.point);

            // Ô để trống = xoá điểm của kỳ đó, không phải lưu 0
            if (point === null) {
                deletions.push(student._id);
                continue;
            }

            if (Number.isNaN(point) || point < 0 || point > 100) {
                failed.push({
                    studentId: key,
                    reason: `${student.fullName}: điểm rèn luyện phải từ 0 đến 100`,
                });
                continue;
            }

            ops.push({
                updateOne: {
                    filter: { studentId: student._id, semester },
                    update: {
                        $set: {
                            point,
                            note: (row.note || '').trim(),
                            gradedBy: req.user._id,
                        },
                    },
                    upsert: true,
                },
            });
        }

        let savedCount = 0;
        if (ops.length > 0) {
            const result = await TrainingPoint.bulkWrite(ops, { ordered: false });
            savedCount = (result.upsertedCount || 0) + (result.modifiedCount || 0);
        }

        let deletedCount = 0;
        if (deletions.length > 0) {
            const del = await TrainingPoint.deleteMany({
                semester,
                studentId: { $in: deletions },
            });
            deletedCount = del.deletedCount || 0;
        }

        res.json({
            success: true,
            message:
                failed.length > 0
                    ? `Đã lưu ${ops.length} dòng, ${failed.length} dòng bị bỏ qua`
                    : `Đã lưu điểm rèn luyện cho ${ops.length} sinh viên`,
            savedCount,
            deletedCount,
            failed,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ============================================
// GET /api/training-points/student/:studentId
// Lịch sử rèn luyện qua các kỳ — dùng cho màn sinh viên
// ============================================
exports.getHistory = async (req, res) => {
    try {
        const { studentId } = req.params;

        // Sinh viên chỉ xem được của chính mình
        if (req.user.role === 'student' && String(req.user._id) !== String(studentId)) {
            return res.status(403).json({ success: false, message: 'Không có quyền xem' });
        }

        const data = await TrainingPoint.historyOf(studentId);
        res.json({ success: true, count: data.length, data });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

