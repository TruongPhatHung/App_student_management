// src/contexts/AuthContext.tsx
import { API_URL } from '@/config/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
export type UserRole = 'student' | 'lecturer' | 'admin';
import { AppState } from 'react-native';
import { router } from 'expo-router';


// Cập nhật interface User với đầy đủ các trường từ CSDL
interface User {
  id?: string;
  username?: string;
  fullName?: string;
  studentId?: string;
  lecturerId?: string;
  email?: string;
  phone?: string;
  role: UserRole;
  avatar?: string;
  // Thông tin học vấn
  faculty?: string;
  facultyId?: string;
  departmentId?: string;
  class?: string;
  course?: string;
  // Thông tin cá nhân
  dateOfBirth?: string;
  placeOfBirth?: string;
  address?: string;
  status?: string;
  gender?: string;
  // Academic Info
  academicInfo?: {
    enrollmentDate?: string;
    trainingLevel?: string;
    trainingType?: string;
    courseYear?: string;
    base?: string;
    profileCode?: string;
  };
  // Personal Info
  personalInfo?: {
    ethnicity?: string;
    religion?: string;
    nationality?: string;
    region?: string;
    cccd?: string;
    cccdIssueDate?: string;
    cccdIssuePlace?: string;
    object?: string;
    policyType?: string;
    unionJoinDate?: string;
    partyJoinDate?: string;
    permanentResidence?: string;
    bankName?: string;
    bankBranch?: string;
    accountHolder?: string;
    accountNumber?: string;
  };
  // Family Info
  familyInfo?: {
    father?: {
      name?: string;
      birthYear?: string;
      occupation?: string;
      nationality?: string;
      ethnicity?: string;
      religion?: string;
      workplace?: string;
      position?: string;
      phone?: string;
      permanentResidence?: string;
      currentResidence?: string;
    };
    mother?: {
      name?: string;
      birthYear?: string;
      occupation?: string;
      nationality?: string;
      ethnicity?: string;
      religion?: string;
      workplace?: string;
      position?: string;
      phone?: string;
      permanentResidence?: string;
      currentResidence?: string;
    };
  };
  [key: string]: any;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  updateUser: (userData: Partial<User>) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

 

/** Đọc thời điểm hết hạn (ms) từ token JWT. null nếu không đọc được. */
const tokenExpiry = (token: string | null): number | null => {
  try {
    const part = token?.split('.')[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    return typeof json.exp === 'number' ? json.exp * 1000 : null;
  } catch {
    return null;
  }
};

/**
 * Cung cấp thông tin xác thực và trạng thái đăng nhập
 * cho toàn bộ ứng dụng.
 *
 * @param {{ children: React.ReactNode }} props Thuộc tính của component.
 * @returns {JSX.Element}
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  /**
   * Hàm lấy thông tin user đầy đủ từ API - ĐÃ SỬA CHUẨN HÓA
   * Lấy đầy đủ thông tin hồ sơ người dùng từ API.
   *
   * @param {string} userId Mã người dùng.
   * @returns {Promise<User | null>}
   */
  const fetchFullUserProfile = async (userId: string): Promise<User | null> => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        console.warn('No token available for profile fetch');
        return null;
      }

      // Gọi đúng API lấy thông tin sinh viên bên studentRoutes
      const response = await fetch(`${API_URL}/students/${userId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('✅ Profile fetched successfully via /students/:id');

        // Trả về dữ liệu sinh viên (tùy thuộc vào cách Backend của bạn bọc dữ liệu trả về)
        // Thông thường sẽ là data.data, data.student hoặc chính là data
        return data.data || data.student || data.user || data;
      } else if (response.status === 404) {
        console.log('ℹ️ Profile not found for user');
        return null;
      } else {
        console.warn(`Profile fetch failed with status: ${response.status}`);
        return null;
      }
    } catch (error) {
      console.warn('Fetch full profile failed:', error);
      return null;
    }
  };
  const fetchLecturerProfile = async (): Promise<User | null> => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) return null;

      const response = await fetch(`${API_URL}/auth/me`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) return null;
      const data = await response.json();
      return data.user || null;
    } catch (error) {
      console.warn('Fetch lecturer profile failed:', error);
      return null;
    }
  };

  useEffect(() => {
    const loadUser = async () => {
      try {
        setIsLoading(true);
        const savedUser = await AsyncStorage.getItem('user');
        const savedToken = await AsyncStorage.getItem('token');

                const exp = tokenExpiry(savedToken);
        if (savedToken && exp && exp <= Date.now()) {
          // Token cũ đã hết hạn — xoá đi, để người dùng đăng nhập lại
          await AsyncStorage.multiRemove(['token', 'user']);
          return;
        }

        if (savedToken) {
          setToken(savedToken);
        }

        if (savedUser) {
          const parsedUser = JSON.parse(savedUser);
          setUser(parsedUser);

          const userId = parsedUser.id || parsedUser._id;

          if (parsedUser.role === 'student' && userId) {
            const fullProfile = await fetchFullUserProfile(userId);
            if (fullProfile) {
              const merged = { ...parsedUser, ...fullProfile };
              setUser(merged);
              await AsyncStorage.setItem('user', JSON.stringify(merged));
            }
          } else if (parsedUser.role === 'lecturer') {
            const profile = await fetchLecturerProfile();
            if (profile) {
              const merged = { ...parsedUser, ...profile };
              setUser(merged);
              await AsyncStorage.setItem('user', JSON.stringify(merged));
            }
          }
        }
      } catch (error) {
        console.warn('Auth load user failed:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadUser();
  }, []);

    useEffect(() => {
    if (!token) return;

    const expireNow = async () => {
      setUser(null);
      setToken(null);
      await AsyncStorage.multiRemove(['token', 'user']);
      router.replace('/login');
    };

    const exp = tokenExpiry(token);
    if (!exp) return;
    if (exp <= Date.now()) {
      expireNow();
      return;
    }

    // setTimeout tối đa ~24,8 ngày; token dài hơn thì để AppState lo
    const timer = setTimeout(expireNow, Math.min(exp - Date.now(), 2_000_000_000));

    // Điện thoại để app chạy nền qua đêm thì setTimeout không chạy đúng
    // giờ — mở app lên là kiểm tra lại
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && exp <= Date.now()) expireNow();
    });

    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [token]);

  /**
 * Đăng nhập vào hệ thống.
 *
 * Sau khi xác thực thành công, token và thông tin
 * người dùng sẽ được lưu vào AsyncStorage.
 *
 * @param {string} email Email đăng nhập.
 * @param {string} password Mật khẩu.
 * @returns {Promise<User>}
 */
  const login = async (email: string, password: string): Promise<User> => {
    try {
      setIsLoading(true);
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Đăng nhập thất bại');
      }

      let loggedUser: User = data.user;

      // Store token first
      if (data.token) {
        await AsyncStorage.setItem('token', data.token);
        setToken(data.token);
      }

      // Only fetch full profile for non-admin users
      if (loggedUser.role === 'student' && (loggedUser.id || loggedUser._id)) {
        const fullProfile = await fetchFullUserProfile(loggedUser.id || loggedUser._id);
        if (fullProfile) loggedUser = { ...loggedUser, ...fullProfile };
      } else if (loggedUser.role === 'lecturer') {
        const profile = await fetchLecturerProfile();
        if (profile) loggedUser = { ...loggedUser, ...profile };
      }
      await AsyncStorage.setItem('user', JSON.stringify(loggedUser));
      setUser(loggedUser);
      return loggedUser;
    } finally {
      setIsLoading(false);
    }
  };

  /**
 * Đăng xuất khỏi hệ thống.
 *
 * Xóa thông tin người dùng và token khỏi bộ nhớ cục bộ.
 *
 * @returns {Promise<void>}
 */
  const logout = async () => {
    try {
      setIsLoading(true);
      setUser(null);
      setToken(null);
      await AsyncStorage.removeItem('user');
      await AsyncStorage.removeItem('token');
    } finally {
      setIsLoading(false);
    }
  };

  /**
 * Cập nhật thông tin người dùng hiện tại.
 *
 * @param {Partial<User>} userData Dữ liệu cần cập nhật.
 * @returns {void}
 */
  const updateUser = (userData: Partial<User>) => {
    if (user) {
      const updatedUser = { ...user, ...userData };
      setUser(updatedUser);
      AsyncStorage.setItem('user', JSON.stringify(updatedUser)).catch((err) => {
        console.warn('Auth update user save failed:', err);
      });
    }
  };

  /**
 * Hàm refresh để lấy lại thông tin user mới nhất.
 * Đồng bộ lại thông tin người dùng từ server.
 *
 * @returns {Promise<void>}
 */
  const refreshUser = async () => {
    if (!user) return;

    // Skip refresh for admin users
    if (user.role !== 'student') {
      console.log('ℹ️ Không phải sinh viên - bỏ qua refresh hồ sơ');
      return;
    }

    if (user.id || user._id) {
      try {
        setIsLoading(true);
        const userId = user.id || user._id;
        const fullProfile = await fetchFullUserProfile(userId);
        if (fullProfile) {
          setUser(fullProfile);
          await AsyncStorage.setItem('user', JSON.stringify(fullProfile));
        }
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, logout, updateUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook truy cập AuthContext.
 *
 * @returns {AuthContextType}
 * @throws {Error} Nếu sử dụng ngoài AuthProvider.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

/**
 * Lấy token xác thực từ AsyncStorage.
 *
 * @returns {Promise<string | null>}
 */
export const getAuthToken = async () => {
  try {
    return await AsyncStorage.getItem('token');
  } catch (error) {
    console.error('Error getting token:', error);
    return null;
  }
};