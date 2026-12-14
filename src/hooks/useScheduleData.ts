// hooks/useScheduleData.ts
//
// Tải và giữ toàn bộ dữ liệu tham chiếu của màn quản lý lịch học.
// Tách ra khỏi màn hình để phần giao diện chỉ còn việc hiển thị.

import { useCallback, useEffect, useState } from 'react';
import { API_URL } from '../config/api';
import { useAuth } from '../contexts/AuthContext';
import type { Department, ScheduleData, Student } from '../types/schedule';

const EMPTY_DATA: ScheduleData = {
    schedules: [],
    courses: [],
    lecturers: [],
    faculties: [],
    departments: [],
    filteredDepartments: [],
    classOptions: [],
    students: [],
};

/**
 * Đọc body MỘT lần rồi parse. Gọi res.json() thẳng sẽ nuốt mất
 * thông báo lỗi khi server trả HTML (trang lỗi của Express).
 */
export async function requestJSON(url: string, options: RequestInit, apiName: string) {
    const res = await fetch(url, options);

    if (res.status === 401 || res.status === 403) {
        throw new Error('UNAUTHORIZED');
    }

    const text = await res.text();
    try {
        return JSON.parse(text);
    } catch {
        console.error(
            `API [${apiName}] trả về không phải JSON (mã ${res.status}):`,
            text.substring(0, 300)
        );
        throw new Error(`API ${apiName} lỗi mã ${res.status}. Xem log backend để biết chi tiết.`);
    }
}

export function useScheduleData() {
    const { token } = useAuth();

    const [data, setData] = useState<ScheduleData>(EMPTY_DATA);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    const fetchAll = useCallback(async () => {
        if (!token) return;
        setLoading(true);
        setLoadError(null);

        const headers = {
            Authorization: `Bearer ${token}`,
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
            Expires: '0',
        };

        const t = Date.now();

        const endpoints = [
            { name: 'Lịch học', url: `${API_URL}/schedules?t=${t}` },
            { name: 'Sinh viên', url: `${API_URL}/students/all?t=${t}` },
            { name: 'Giảng viên', url: `${API_URL}/auth/lecturers` },
            { name: 'Môn học', url: `${API_URL}/courses` },
            { name: 'Khoa', url: `${API_URL}/faculties` },
            { name: 'Ngành', url: `${API_URL}/departments` },
        ];

        // Một API hỏng không được làm chết cả màn hình
        const results = await Promise.allSettled(
            endpoints.map((e) => requestJSON(e.url, { headers }, e.name))
        );

        const failed: string[] = [];
        let unauthorized = false;

        const valueOf = (i: number) => {
            const r = results[i];
            if (r.status === 'fulfilled') return r.value;
            if (r.reason?.message === 'UNAUTHORIZED') unauthorized = true;
            else failed.push(endpoints[i].name);
            return null;
        };

        const schedules = valueOf(0);
        const students = valueOf(1);
        const lecturersJson = valueOf(2);
        const courses = valueOf(3);
        const faculties = valueOf(4);
        const depts = valueOf(5);

        const studentList: Student[] = students?.success ? students.students : [];
        const deptList: Department[] = depts?.data || depts?.departments || [];

        const classSet = new Set<string>();
        studentList.forEach((s) => {
            if (s.class) classSet.add(s.class);
        });

        setData({
            schedules: schedules?.success ? schedules.data : [],
            courses: courses?.success ? courses.data : [],
            lecturers: lecturersJson?.success
                ? (lecturersJson.lecturers || []).filter((l: any) => l.status !== 'inactive')
                : [],
            faculties: faculties?.data || faculties?.faculties || [],
            departments: deptList,
            filteredDepartments: deptList,
            classOptions: Array.from(classSet).sort(),
            students: studentList,
        });

        setLoading(false);
        setRefreshing(false);

        if (unauthorized) {
            setLoadError('Phiên đăng nhập đã hết hạn. Đăng nhập lại để tiếp tục.');
        } else if (failed.length > 0) {
            setLoadError(`Không tải được: ${failed.join(', ')}. Kéo xuống để thử lại.`);
        }
    }, [token]);

    // Chờ token về rồi mới gọi. Không setLoading(false) ở đây —
    // tắt spinner lúc chưa có token sẽ hiện nhầm trạng thái rỗng.
    useEffect(() => {
        if (!token) return;
        fetchAll();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchAll();
    }, [fetchAll]);

    /** Lọc ngành và danh sách lớp theo khoa/ngành đang chọn */
    const applyFilterScope = useCallback(
        (facultyId: string, departmentId: string) => {
            const filteredDepartments = facultyId
                ? data.departments.filter((d) => d.facultyId === facultyId)
                : data.departments;

            let valid = data.students;
            if (facultyId) valid = valid.filter((s) => s.facultyId === facultyId);
            if (departmentId) valid = valid.filter((s) => s.departmentId === departmentId);

            const classSet = new Set<string>();
            valid.forEach((s) => {
                if (s.class) classSet.add(s.class);
            });
            const classOptions = Array.from(classSet).sort();

            setData((prev) => ({ ...prev, filteredDepartments, classOptions }));

            return { filteredDepartments, classOptions };
        },
        [data.departments, data.students]
    );

    return {
        data,
        loading,
        refreshing,
        loadError,
        token,
        fetchAll,
        onRefresh,
        applyFilterScope,
    };
}