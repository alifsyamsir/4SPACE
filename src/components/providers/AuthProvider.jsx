'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  setAuthTokenProvider,
  setForbiddenHandler,
  setUnauthorizedHandler,
} from '@/lib/api/client';
import { authApi } from '@/lib/api/endpoints';
import { useToast } from '@/components/ui/ToastProvider';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const authRedirectingRef = useRef(false);

  const refreshUser = useCallback(async () => {
    try {
      const res = await authApi.me({ skipAuthRedirect: true });
      setUser(res.data);
      return res.data;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    authApi
      .me({ skipAuthRedirect: true })
      .then((res) => {
        if (active) setUser(res.data);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Konfigurasi interceptor HTTP client terpusat untuk 401 & 403
  useEffect(() => {
    setAuthTokenProvider(() => null);

    setUnauthorizedHandler((err) => {
      setUser(null);
      if (pathname !== '/login' && !authRedirectingRef.current) {
        authRedirectingRef.current = true;
        toast.error(err?.message || 'Sesi masuk Anda telah berakhir. Silakan masuk kembali.');
        router.replace(`/login?redirect=${encodeURIComponent(pathname || '/dashboard')}`);
        setTimeout(() => {
          authRedirectingRef.current = false;
        }, 1000);
      }
    });

    setForbiddenHandler((err) => {
      toast.error(err?.message || 'Anda tidak memiliki izin untuk melakukan tindakan ini.');
    });

    return () => {
      setUnauthorizedHandler(null);
      setForbiddenHandler(null);
    };
  }, [pathname, router, toast]);

  const login = useCallback(async (credentials) => {
    const res = await authApi.login(credentials);
    setUser(res.data);
    setIsLoading(false);
    return res;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await authApi.register(payload);
    setUser(res.data);
    setIsLoading(false);
    return res;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      toast.success('Anda berhasil keluar dari akun.');
      router.replace('/login');
    }
  }, [router, toast]);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      isResepsionis: user?.role === 'resepsionis',
      isTamu: user?.role === 'tamu',
      isStaff: user?.role === 'admin' || user?.role === 'resepsionis',
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
