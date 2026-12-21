import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setMemoryToken } from '../services/api';
import type { DatabaseStatus, Organization, User } from '../types';

interface AuthContextValue {
  user: User | null;
  organization: Organization | null;
  database: DatabaseStatus | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    organizationName: string;
  }) => Promise<void>;
  launchDemo: () => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  updateWorkspace: (organizationName: string, userName?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [database, setDatabase] = useState<DatabaseStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      setOrganization(res.data.organization);
      setDatabase(res.data.database || null);
    } catch {
      setUser(null);
      setOrganization(null);
      setMemoryToken(null);
      try {
        const health = await api.get('/health');
        setDatabase(health.data.database || null);
      } catch {
        setDatabase(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    setMemoryToken(res.data.token || null);
    setUser(res.data.user);
    setOrganization(res.data.organization);
    await refreshSession();
  }, [refreshSession]);

  const register = useCallback(
    async (payload: { name: string; email: string; password: string; organizationName: string }) => {
      const res = await api.post('/auth/register', payload);
      setMemoryToken(res.data.token || null);
      setUser(res.data.user);
      setOrganization(res.data.organization);
      await refreshSession();
    },
    [refreshSession]
  );

  const launchDemo = useCallback(async () => {
    const res = await api.post('/auth/demo');
    setMemoryToken(res.data.token || null);
    setUser(res.data.user);
    setOrganization(res.data.organization);
    await refreshSession();
  }, [refreshSession]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setMemoryToken(null);
      setUser(null);
      setOrganization(null);
    }
  }, []);

  const updateWorkspace = useCallback(async (organizationName: string, userName?: string) => {
    const res = await api.put('/auth/workspace', { organizationName, userName });
    setOrganization(res.data.organization);
    setUser(res.data.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        organization,
        database,
        loading,
        login,
        register,
        launchDemo,
        logout,
        refreshSession,
        updateWorkspace,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
