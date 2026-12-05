import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../services/authApi';
import { tokenStore } from '../services/apiClient';
import type { LoginPayload, RegisterPayload, User, UserRole } from '../types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (role: UserRole) => boolean;
  activateRole: (role: Exclude<UserRole, 'admin'>) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    const access = tokenStore.getAccess();
    const refresh = tokenStore.getRefresh();
    if (!access && !refresh) {
      setLoading(false);
      return;
    }

    try {
      const profile = await authApi.getMe();
      setUser(profile);
    } catch {
      if (refresh) {
        try {
          const rotated = await authApi.refresh(refresh);
          tokenStore.setTokens(rotated.access_token, rotated.refresh_token);
          setUser(rotated.user);
        } catch {
          tokenStore.clear();
          setUser(null);
        }
      } else {
        tokenStore.clear();
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const login = async (payload: LoginPayload): Promise<User> => {
    const res = await authApi.login(payload);
    tokenStore.setTokens(res.access_token, res.refresh_token);
    setUser(res.user);
    return res.user;
  };

  const register = async (payload: RegisterPayload): Promise<User> => {
    const res = await authApi.register(payload);
    tokenStore.setTokens(res.access_token, res.refresh_token);
    setUser(res.user);
    return res.user;
  };

  const logout = async (): Promise<void> => {
    const refresh = tokenStore.getRefresh();
    if (refresh) {
      try {
        await authApi.logout(refresh);
      } catch {
        // Ignore network errors while clearing local session
      }
    }
    tokenStore.clear();
    setUser(null);
  };

  const refreshUser = async (): Promise<void> => {
    const profile = await authApi.getMe();
    setUser(profile);
  };

  const hasRole = (role: UserRole): boolean => Boolean(user?.roles.includes(role));

  const activateRole = async (role: Exclude<UserRole, 'admin'>): Promise<User> => {
    const updated = await authApi.activateRole(role);
    setUser(updated);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, refreshUser, hasRole, activateRole }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
