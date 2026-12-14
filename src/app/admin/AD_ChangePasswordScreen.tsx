// app/admin/change-password.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import AppHeader from '../../components/AppHeader';
import Head from 'expo-router/head';
import { confirmAction, goBackOr, notify } from '../../utils/confirm';
import { useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { API_URL } from '../../config/api';
import { useAuth } from '../../contexts/AuthContext';

const ChangePasswordScreen = () => {
  const { user } = useAuth();
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
   const [userName, setUserName] = useState('');
      const [currentDate, setCurrentDate] = useState('');

  const handleChangePassword = async () => {
    if (loading) return;

    if (!oldPassword || !newPassword || !confirmPassword) {
      return await notify('Thiếu thông tin', 'Điền đủ mật khẩu cũ, mật khẩu mới và xác nhận.');
    }
    if (newPassword.length < 6) {
      return await notify('Mật khẩu quá ngắn', 'Mật khẩu mới cần ít nhất 6 ký tự.');
    }
    if (newPassword !== confirmPassword) {
      return await notify('Xác nhận không khớp', 'Hai ô mật khẩu mới phải giống nhau.');
    }
    if (oldPassword === newPassword) {
      return await notify('Trùng mật khẩu cũ', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
    }

    setLoading(true);
    try {
      const token = await AsyncStorage.getItem('token');

      const response = await fetch(`${API_URL}/auth/change-password`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ oldPassword, newPassword }),
      });

      const text = await response.text();
      let data: any = null;
      try { data = JSON.parse(text); } catch { /* server không trả JSON */ }

      if (response.status === 401 || response.status === 403) {
        return await notify('Sai mật khẩu', data?.message || 'Mật khẩu hiện tại không đúng.');
      }

      if (data?.success) {
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');

        await notify('Đã đổi mật khẩu', 'Đăng nhập lại bằng mật khẩu mới.');

        await AsyncStorage.removeItem('token');

        router.replace('/login');
      } else {
        if (!data) console.error('🔴 change-password không trả JSON:', text.substring(0, 300));
        await notify('Không đổi được', data?.message || `Máy chủ trả về mã ${response.status}.`);
      }
    } catch (error) {
      console.error('Change password error:', error);
      await notify('Lỗi kết nối', 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    router.back();
  };

  return (
    <SafeAreaView style={styles.container}>
      <Head>
        <title>Đổi mật khẩu</title>
      </Head>
      <AppHeader
        title={userName.toUpperCase()}
        subtitle={currentDate}
        backFallback="/admin/dashboard"
        actions={[
          { icon: 'notifications-outline', onPress: () => { }, badge: 3 },
        ]}
      />

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.title}>Đổi mật khẩu</Text>
          <Text style={styles.subtitle}>
            Vui lòng nhập mật khẩu hiện tại và mật khẩu mới
          </Text>

          {/* Mật khẩu cũ */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mật khẩu hiện tại</Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                secureTextEntry={!showOldPassword}
                placeholder="Nhập mật khẩu hiện tại"
                value={oldPassword}
                onChangeText={setOldPassword}
                placeholderTextColor="#999"
              />
              <TouchableOpacity
                onPress={() => setShowOldPassword(!showOldPassword)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showOldPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color="#666"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Mật khẩu mới */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mật khẩu mới</Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                secureTextEntry={!showNewPassword}
                placeholder="Nhập mật khẩu mới (ít nhất 5 ký tự)"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholderTextColor="#999"
              />
              <TouchableOpacity
                onPress={() => setShowNewPassword(!showNewPassword)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showNewPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color="#666"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Xác nhận mật khẩu */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Xác nhận mật khẩu mới</Text>
            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                secureTextEntry={!showConfirmPassword}
                placeholder="Nhập lại mật khẩu mới"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholderTextColor="#999"
              />
              <TouchableOpacity
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                style={styles.eyeButton}
              >
                <Ionicons
                  name={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color="#666"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Nút đổi mật khẩu */}
          <TouchableOpacity
            style={styles.changeButton}
            onPress={handleChangePassword}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              <>
                <Ionicons name="lock-closed-outline" size={20} color="white" />
                <Text style={styles.changeButtonText}>Đổi mật khẩu</Text>
              </>
            )}
          </TouchableOpacity>

          {/* Thông tin thêm */}
          <View style={styles.infoContainer}>
            <Ionicons name="information-circle-outline" size={18} color="#666" />
            <Text style={styles.infoText}>
              Mật khẩu mới phải có ít nhất 5 ký tự
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#214D8A',
    padding: 16,
    paddingTop: 40,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  card: {
    backgroundColor: 'white',
    margin: 16,
    padding: 20,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 24,
  },
  inputGroup: {
    marginBottom: 18,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
  },
  input: {
    flex: 1,
    padding: 12,
    fontSize: 16,
    color: '#333',
  },
  eyeButton: {
    padding: 10,
  },
  changeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#214D8A',
    padding: 14,
    borderRadius: 8,
    marginTop: 8,
    gap: 8,
  },
  changeButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'white',
  },
  infoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    gap: 6,
  },
  infoText: {
    fontSize: 12,
    color: '#666',
  },
});

export default ChangePasswordScreen;