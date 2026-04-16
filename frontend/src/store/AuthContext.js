import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistUser(user) {
  localStorage.setItem('user', JSON.stringify(user));
}

function clearAuthSession() {
  localStorage.removeItem('user');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readStoredUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    authApi.me()
      .then((res) => {
        if (!mounted) return;
        const nextUser = res?.data || null;
        if (nextUser) persistUser(nextUser);
        else clearAuthSession();
        setUser(nextUser);
      })
      .catch(() => {
        if (!mounted) return;
        clearAuthSession();
        setUser(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const handleForcedLogout = () => {
      clearAuthSession();
      setUser(null);
      setLoading(false);
    };

    window.addEventListener('app:auth-required', handleForcedLogout);
    return () => {
      mounted = false;
      window.removeEventListener('app:auth-required', handleForcedLogout);
    };
  }, []);

  const login = async (username, password) => {
    setLoading(true);
    try {
      const res = await authApi.login(username, password);
      const nextUser = res?.data?.user;
      if (!nextUser) throw new Error('Сервер вернул неполные данные авторизации');
      persistUser(nextUser);
      setUser(nextUser);
      return nextUser;
    } catch (error) {
      clearAuthSession();
      setUser(null);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network errors during logout
    }
    clearAuthSession();
    setUser(null);
    setLoading(false);
  };

  const value = useMemo(() => ({ user, login, logout, loading }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
