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
      <Stack.Screen name="my-classes" options={{ title: 'Lớp giảng dạy' }} />
      <Stack.Screen name="class-detail" options={{ title: 'Chi tiết lớp' }} />
      <Stack.Screen name="attendance" options={{ title: 'Điểm danh' }} />
      <Stack.Screen name="grade-entry" options={{ title: 'Nhập điểm' }} />
      <Stack.Screen name="schedule" options={{ title: 'Lịch giảng dạy' }} />
      <Stack.Screen name="LecturerProfileScreen" options={{ title: 'Thông tin cá nhân' }} />
      <Stack.Screen name="LE_ChangePasswordScreen" options={{ title: 'Đổi mật khẩu' }} />
    </Stack>
  );
}