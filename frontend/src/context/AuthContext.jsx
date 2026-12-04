import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../services/resources';
import api, { getErrorMessage, setCsrfToken } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    authApi.me()
      .then((response) => {
        if (!active) return;
        setCsrfToken(response.data.data.csrfToken);
        setUser(response.data.data.user);
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('auth:logout', onLogout);
    return () => window.removeEventListener('auth:logout', onLogout);
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    async login(payload) {
      const response = await authApi.login(payload);
      setCsrfToken(response.data.data.csrfToken);
      setUser(response.data.data.user);
      return response.data.data.user;
    },
    async register(payload) {
      const response = await authApi.register(payload);
      setCsrfToken(response.data.data.csrfToken);
      setUser(response.data.data.user);
      return response.data.data.user;
    },
    async logout() {
      try {
        await authApi.logout();
      } finally {
        setCsrfToken('');
        setUser(null);
      }
    },
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

export { api, getErrorMessage };
