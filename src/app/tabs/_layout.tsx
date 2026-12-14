// app/tabs/_layout.tsx
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#007AFF',
      }}
    >
      <Tabs.Screen
        name="HomeScreen"
        options={{
          title: 'Trang chủ',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="home-outline"
              size={size}
              color={color as string ?? '#007AFF'}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="ScheduleScreen"
        options={{
          title: 'Lịch học',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar-outline" size={size} color={color as string} />
          ),
        }}
      />

      <Tabs.Screen
        name="AttendanceScreen"
        options={{
          title: 'Điểm danh',
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="checkmark-circle-outline"
              size={size}
              color={color as string ?? '#007AFF'}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="ProfileScreen"
        options={{
          title: 'Cá nhân',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color as string} />
          ),
        }}
      />


      {/* href: null, ==> ẩn tab NewsScreen khỏi tabBar */}
      <Tabs.Screen
        name="NewsScreen"
       options={{ tabBarItemStyle: { display: 'none' } }}
      />

      <Tabs.Screen
        name="screens-for-profile/StudentInfoScreen"
        options={{ tabBarItemStyle: { display: 'none' } }}
      />

      <Tabs.Screen
        name="screens-for-profile/ChangePasswordScreen"
       options={{ tabBarItemStyle: { display: 'none' } }}
      />

      <Tabs.Screen
        name="screens-for-profile/FeedbackScreen"
       options={{ tabBarItemStyle: { display: 'none' } }}
      />

      <Tabs.Screen
        name="screens-for-profile/TermsScreen"
       options={{ tabBarItemStyle: { display: 'none' } }}
      />

      {/* 🚀 Code đã được gộp chuẩn: Giữ cả AllFeatures, Curriculum và TrainingPoint */}
      <Tabs.Screen
        name="AllFeaturesScreen"
        options={{ tabBarItemStyle: { display: 'none' } }}
      />

      <Tabs.Screen
        name="CurriculumStudentScreen"
       options={{ tabBarItemStyle: { display: 'none' } }}
      />

      <Tabs.Screen
        name="TrainingPointScreen"
        options={{ tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="GradeScreen"
        options={{ tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="TuitionScreen"
       options={{ tabBarItemStyle: { display: 'none' } }}
      />

      <Tabs.Screen
        name="AchievementScreen"
        options={{ tabBarItemStyle: { display: 'none' } }}
      />

        <Tabs.Screen
        name="SuggestionsScreen"
        options={{ tabBarItemStyle: { display: 'none' } }}
      />

        <Tabs.Screen
        name="SearchScreen"
       options={{ tabBarItemStyle: { display: 'none' } }}
      />
        <Tabs.Screen
        name="NotificationScreen"
        options={{ tabBarItemStyle: { display: 'none' } }}
      />
        <Tabs.Screen
        name="ChangePasswordScreen"
       options={{ tabBarItemStyle: { display: 'none' } }}
      />
    </Tabs>



  );
}