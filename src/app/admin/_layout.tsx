// app/admin/_layout.tsx
import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="admin-management" options={{ title: 'Admin' }} />
      <Stack.Screen name="dashboard" options={{ title: 'Admin Dashboard' }} />
      <Stack.Screen name="create-student" options={{ title: 'Tạo tài khoản sinh viên' }} />
      <Stack.Screen name="student-management" options={{ title: 'Danh sách tài khoản sinh viên' }} />
      <Stack.Screen name="lecturer-management" options={{ title: 'Quản lý giảng viên' }} />
      <Stack.Screen name="create-lecturer" options={{ title: 'Tạo tài khoản giảng viên' }} />
      <Stack.Screen name="faculties" options={{ title: 'Quản lý Khoa và Ngành' }} />
      <Stack.Screen name="courses" options={{ title: 'Quản lý môn học' }} />
      <Stack.Screen name="exam-bans" options={{ title: 'Duyệt cấm thi' }} />
      <Stack.Screen name="schedule" options={{ title: 'Quản lý lịch học' }} />
      <Stack.Screen name="exam-schedule" options={{ title: 'Quản lý lịch thi sinh viên' }} />
      <Stack.Screen name="lecturer-schedule" options={{ title: 'Phân công giảng dạy' }} />
      <Stack.Screen name="FeedbackManagementScreen" options={{ title: 'Quản lý Góp ý' }} />
      <Stack.Screen name="mng_frameworkprogram" options={{ title: 'Quản lý Chương trình khung' }} />
      <Stack.Screen name="student-achievements" options={{ title: 'Quản lý thành tích' }} />
      <Stack.Screen name="teaching-requests" options={{ title: 'Phê duyệt lịch nghỉ phép' }} />
    </Stack>
  );
}