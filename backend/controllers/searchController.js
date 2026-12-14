// controllers/searchController.js — Dữ liệu cho ô tìm kiếm của sinh viên
//
// Trả về MỘT lần toàn bộ những gì sinh viên được phép tìm: môn đang học,
// buổi học sắp tới, lịch thi, điểm, chương trình khung, giảng viên, học phí,
// thông báo. Vài trăm mục, vài chục KB.
//
// Việc tìm chạy ngay trên máy (utils/search.ts): gõ tới đâu ra kết quả tới
// đó, không gửi một request cho mỗi phím bấm, mất mạng giữa chừng vẫn tìm
// được. Dữ liệu chỉ gồm thông tin của CHÍNH sinh viên đó — không có điểm hay
// tên sinh viên khác.

const Schedule = require('../models/Schedule');
const Grade = require('../models/Grade');
const User = require('../models/User');
const { courseAverage, toLetter } = require('../utils/gradeScale');

const optional = (path) => {
    try {
        return require(path);
    } catch (e) {
        if (e.code === 'MODULE_NOT_FOUND') return null;
        throw e;
    }
};
const Curriculum = optional('../models/Curriculum');
const Notification = optional('../models/Notification');
const TuitionInvoice = optional('../models/TuitionInvoice');

const DAY_NAMES = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const TYPE_LABEL = { theory: 'Lý thuyết', practice: 'Thực hành', exam: 'Thi' };

const vn = (v, d = 1) => (v === null || v === undefined ? '—' : Number(v).toFixed(d).replace('.', ','));
const money = (n) => `${String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}đ`;

/** Ngày dạng 'YYYY-MM-DD' theo giờ Việt Nam, dù DB lưu chuỗi hay Date */
const dayKey = (v) => {
    if (!v) return '';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return '';
    return new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
};
const todayVN = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const dmy = (day) => day.split('-').reverse().join('/');
const weekday = (day) => DAY_NAMES[new Date(`${day}T00:00:00Z`).getUTCDay()];

/** Chạy một nguồn; lỗi thì bỏ nguồn đó, các nguồn khác vẫn trả về */
const safe = async (label, fn) => {
    try {
        return await fn();
    } catch (error) {
        console.error(`[Tìm kiếm] Bỏ qua nguồn "${label}":`, error.message);
        return [];
    }
};

// ============================================================
// GET /api/search/corpus
// ============================================================
exports.corpus = async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        const me = await User.findById(userId).select('class departmentId facultyId role').lean();
        if (!me) return res.status(404).json({ success: false, message: 'Không tìm thấy hồ sơ' });

        const docs = [];
        const add = (d) => docs.push(d);
        const today = todayVN();

        // ---------- Lịch học: môn, buổi sắp tới, lịch thi, giảng viên ----------
        await safe('lịch học', async () => {
            const or = [{ studentId: userId }, { studentIds: userId }];
            if (me.class) or.push({ targetClass: me.class, targetGroup: { $in: ['all', null] } });
            const schedules = await Schedule.find({ $or: or })
                .select('courseId lecturerId room specificDate startPeriod endPeriod type semester')
                .populate('courseId', 'courseCode courseName credits')
                .populate('lecturerId', 'fullName email degree')
                .lean();

            const courses = new Map();
            const lecturers = new Map();
            const upcoming = [];

            for (const s of schedules) {
                const c = s.courseId;
                if (!c || typeof c !== 'object') continue;
                const day = dayKey(s.specificDate);
                const lec = s.lecturerId && typeof s.lecturerId === 'object' ? s.lecturerId : null;

                const key = String(c._id);
                if (!courses.has(key)) {
                    courses.set(key, { c, rooms: new Set(), lecturers: new Set(), semesters: new Set(), last: '' });
                }
                const agg = courses.get(key);
                if (s.room) agg.rooms.add(s.room);
                if (lec?.fullName) agg.lecturers.add(lec.fullName);
                if (s.semester) agg.semesters.add(s.semester);
                if (day > agg.last) agg.last = day;

                if (lec?._id) {
                    const lk = String(lec._id);
                    if (!lecturers.has(lk)) lecturers.set(lk, { lec, courses: new Set() });
                    lecturers.get(lk).courses.add(c.courseName);
                }

                if (day && day >= today) upcoming.push({ s, c, day, lec });
            }

            for (const { c, rooms, lecturers: lecs, semesters, last } of courses.values()) {
                add({
                    id: `course:${c._id}`,
                    type: 'course',
                    title: c.courseName,
                    subtitle: [c.courseCode, c.credits ? `${c.credits} TC` : '', [...lecs][0] || ''].filter(Boolean).join(' · '),
                    keywords: [c.courseCode, ...lecs, ...rooms, ...semesters],
                    link: '/tabs/ScheduleScreen',
                    date: last,
                });
            }

            for (const { lec, courses: taught } of lecturers.values()) {
                add({
                    id: `lecturer:${lec._id}`,
                    type: 'lecturer',
                    title: `${lec.degree ? `${lec.degree} ` : ''}${lec.fullName}`,
                    subtitle: [...taught].slice(0, 3).join(', '),
                    keywords: ['giảng viên', 'thầy', 'cô', lec.email || '', ...taught],
                    link: '/tabs/ScheduleScreen',
                });
            }

            // 40 buổi gần nhất từ hôm nay — đủ cho "thứ năm học gì", "phòng A101"
            upcoming
                .sort((a, b) => a.day.localeCompare(b.day) || (a.s.startPeriod || 0) - (b.s.startPeriod || 0))
                .slice(0, 40)
                .forEach(({ s, c, day, lec }) => {
                    const isExam = s.type === 'exam';
                    add({
                        id: `session:${s._id}`,
                        type: isExam ? 'exam' : 'session',
                        title: isExam ? `Thi ${c.courseName}` : c.courseName,
                        subtitle: `${weekday(day)} ${dmy(day)} · tiết ${s.startPeriod}–${s.endPeriod}${s.room ? ` · phòng ${s.room}` : ''}`,
                        keywords: [
                            c.courseCode,
                            s.room || '',
                            weekday(day),
                            dmy(day),
                            day === today ? 'hôm nay' : '',
                            TYPE_LABEL[s.type] || '',
                            isExam ? 'lịch thi kiểm tra' : 'lịch học',
                            lec?.fullName || '',
                        ],
                        link: '/tabs/ScheduleScreen',
                        date: day,
                    });
                });
        });

        // ---------- Điểm ----------
        const passed = new Map(); // mã môn -> điểm, để đánh dấu khung
        await safe('điểm', async () => {
            const grades = await Grade.find({ student: userId })
                .populate('course', 'courseCode courseName credits')
                .lean();
            for (const g of grades) {
                if (!g.course) continue;
                const score = courseAverage(g.midtermScore, g.finalScore);
                const code = String(g.course.courseCode || '').toUpperCase();
                if (score !== null && (!passed.has(code) || score > passed.get(code))) passed.set(code, score);
                add({
                    id: `grade:${g._id}`,
                    type: 'grade',
                    title: g.course.courseName,
                    subtitle:
                        score === null
                            ? `Chưa có điểm · ${g.semester || ''}`
                            : `${vn(score)} điểm (${toLetter(score)}) · ${g.semester || ''}`,
                    keywords: [code, 'điểm', g.semester || '', score === null ? '' : toLetter(score), score !== null && score < 4 ? 'trượt rớt học lại' : ''],
                    link: '/tabs/GradeScreen',
                    score,
                });
            }
        });

        // ---------- Chương trình khung ----------
        if (Curriculum && (me.departmentId || me.facultyId)) {
            await safe('chương trình khung', async () => {
                const rows = await Curriculum.find(me.departmentId ? { departmentId: me.departmentId } : { facultyId: me.facultyId })
                    .select('courseCode courseName credits semester academicYear')
                    .lean();
                const seen = new Set();
                for (const c of rows) {
                    const code = String(c.courseCode || '').toUpperCase();
                    if (seen.has(code)) continue;
                    seen.add(code);
                    const y = String(c.academicYear || '').split('-')[0];
                    const score = passed.get(code);
                    const status = score === undefined ? 'Chưa học' : score >= 4 ? 'Đã qua' : 'Chưa đạt';
                    add({
                        id: `curriculum:${code}`,
                        type: 'curriculum',
                        title: c.courseName,
                        subtitle: `${code} · ${c.credits} TC · ${c.semester} ${y} · ${status}`,
                        keywords: [code, 'chương trình khung', status],
                        link: '/tabs/CurriculumStudentScreen',
                    });
                }
            });
        }

        // ---------- Học phí ----------
        if (TuitionInvoice) {
            await safe('học phí', async () => {
                const invs = await TuitionInvoice.find({ studentId: userId, status: { $ne: 'cancelled' } })
                    .select('code semester total paidAmount dueDate status')
                    .lean();
                for (const i of invs) {
                    const left = Math.max(0, (i.total || 0) - (i.paidAmount || 0));
                    add({
                        id: `invoice:${i._id}`,
                        type: 'invoice',
                        title: `Học phí ${i.semester}`,
                        subtitle: left > 0 ? `Còn nợ ${money(left)} · hạn ${dmy(String(i.dueDate || ''))}` : `Đã đóng đủ ${money(i.total)}`,
                        keywords: [i.code, 'học phí tiền nợ đóng thanh toán', i.semester],
                        link: '/tabs/TuitionScreen',
                    });
                }
            });
        }

        // ---------- Thông báo (100 cái gần nhất) ----------
        if (Notification) {
            await safe('thông báo', async () => {
                const ns = await Notification.find({ userId })
                    .sort({ _id: -1 })
                    .limit(100)
                    .select('title body link createdAt category')
                    .lean();
                for (const n of ns) {
                    add({
                        id: `notification:${n._id}`,
                        type: 'notification',
                        title: n.title,
                        subtitle: String(n.body || '').slice(0, 140),
                        keywords: ['thông báo', n.category],
                        link: n.link || '/tabs/NotificationScreen',
                        date: n.createdAt ? new Date(n.createdAt).toISOString().slice(0, 10) : '',
                    });
                }
            });
        }

        res.json({ success: true, data: docs, generatedAt: new Date().toISOString() });
    } catch (error) {
        console.error('Lỗi tạo dữ liệu tìm kiếm:', error);
        res.status(500).json({ success: false, message: 'Không tải được dữ liệu tìm kiếm' });
    }
};
