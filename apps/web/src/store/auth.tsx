import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { api, ApiClientError, setAccessToken } from '../lib/api';
import type { User } from '../lib/types';

interface AuthState {
  user: User | null;
  permissions: string[];
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  isRole: (...roles: User['role'][]) => boolean;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

interface AuthResponse {
  user: User;
  accessToken: string;
  permissions?: string[];
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.post<AuthResponse>('/auth/refresh');
        if (!active) return;
        setAccessToken(res.data.accessToken);
        setUser(res.data.user);
      } catch {
        setAccessToken(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post<AuthResponse>('/auth/login', { email, password });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    setPermissions(res.data.permissions ?? []);
    return res.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* ignore */
    }
    setAccessToken(null);
    setUser(null);
    setPermissions([]);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get<{ user: User }>('/auth/me');
      setUser(res.data.user);
    } catch {
      /* ignore */
    }
  }, []);

  const isRole = useCallback(
    (...roles: User['role'][]) => Boolean(user && roles.includes(user.role)),
    [user],
  );

  const value = useMemo<AuthState>(
    () => ({ user, permissions, loading, login, logout, refresh, isRole }),
    [user, permissions, loading, login, logout, refresh, isRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function isApiError(err: unknown): err is ApiClientError {
  return err instanceof ApiClientError;
}

export function authLanding(role: User['role']): string {
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return '/admin';
  if (role === 'SCHOOL_ADMIN') return '/school';
  return '/vendor';
}
