import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../api/api';
import { useTheme } from './ThemeContext';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const { setTheme } = useTheme();
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(async () => {
    try {
      const currentUser = await authApi.getCurrentUser();
      if (currentUser) {
        setUser(currentUser);
        setRole(currentUser.role);
        if (currentUser.preferences?.theme) {
          setTheme(currentUser.preferences.theme);
        }
      } else {
        setUser(null);
        setRole(null);
      }
    } catch (error) {
      console.error('Auth initialization error:', error);
      setUser(null);
      setRole(null);
    } finally {
      setLoading(false);
    }
  }, [setTheme]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
      setRole(null);
    };
    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => window.removeEventListener('auth:session-expired', handleSessionExpired);
  }, []);

  const login = async (email, password, loginRole) => {
    const result = await authApi.login(email, password, loginRole);
    const currentUser = await authApi.getCurrentUser();
    if (currentUser) {
      setUser(currentUser);
      setRole(currentUser.role);
      if (currentUser.preferences?.theme) {
        setTheme(currentUser.preferences.theme);
      }
    }
    return result;
  };

  const logout = async () => {
    try {
      await authApi.logout(role || 'employee');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setUser(null);
      setRole(null);
    }
  };

  const forgotPassword = async (email, forgotRole) => {
    return await authApi.forgotPassword(email, forgotRole);
  };

  const verifyOtp = async (email, otp, otpRole) => {
    return await authApi.verifyOtp(email, otp, otpRole);
  };

  const resetPassword = async (email, resetToken, newPassword, resetRole) => {
    return await authApi.resetPassword(email, resetToken, newPassword, resetRole);
  };

  const resetPasswordFirstLogin = async (email, currentPassword, newPassword, resetRole) => {
    const result = await authApi.resetPasswordFirstLogin(
      email,
      currentPassword,
      newPassword,
      resetRole
    );
    await checkAuth();
    return result;
  };

  const signupAdmin = async (companyName, name, email, password, setupSecret) => {
    return await authApi.signupAdmin(companyName, name, email, password, setupSecret);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        loading,
        login,
        logout,
        forgotPassword,
        verifyOtp,
        resetPassword,
        resetPasswordFirstLogin,
        signupAdmin,
        checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
