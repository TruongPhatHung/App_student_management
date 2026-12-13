// app/lecturer/_layout.tsx
import { useAuth } from '@/contexts/AuthContext';
import { Redirect, Stack } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

export default function LecturerLayout() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#4A90E2" />
      </View>
    );
  }

  if (!user || user.role !== 'lecturer') {
    return <Redirect href="/login" />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="dashboard" options={{ title: 'Trang chủ Giảng viên' }} />
      <Stack.Screen name="lecturer-class" options={{ title: 'Lớp giảng dạy' }} />
      <Stack.Screen name="class-detail" options={{ title: 'Chi tiết lớp' }} />
      <Stack.Screen name="lecturer-attendance" options={{ title: 'Điểm danh' }} />
      <Stack.Screen name="LE_AttendanceStatsScreen" options={{ title: 'Duyệt điểm danh' }} />
      <Stack.Screen name="LE_GradeEntryScreen" options={{ title: 'Nhập điểm — SLMS' }} />
      <Stack.Screen name="lecturer-schedule" options={{ title: 'Lịch giảng dạy' }} />
      <Stack.Screen name="LecturerProfileScreen" options={{ title: 'Thông tin cá nhân' }} />
      <Stack.Screen name="LE_ChangePasswordScreen" options={{ title: 'Đổi mật khẩu' }} />
      <Stack.Screen name="LE_TeachingRequestScreen" options={{ title: 'Lịch nghỉ phép' }} />
    </Stack>
  );
}