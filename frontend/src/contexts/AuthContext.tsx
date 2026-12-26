import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/services/endpoints';
import type { Business, BusinessSummary, MemberRole, SessionData, User } from '@/types';

interface AuthContextValue {
  user: User | null;
  business: Business | null;
  role: MemberRole | null;
  businesses: BusinessSummary[];
  loading: boolean;
  isAdmin: boolean;
  setSession: (session: SessionData) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  switchBusiness: (businessId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSessionState] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const refreshSession = useCallback(async () => {
    try {
      const data = await authApi.me();
      setSessionState(data);
    } catch {
      setSessionState(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const setSession = useCallback((next: SessionData) => {
    setSessionState(next);
    setLoading(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setSessionState(null);
      queryClient.clear();
    }
  }, [queryClient]);

  const switchBusiness = useCallback(
    async (businessId: string) => {
      const next = await authApi.switchBusiness(businessId);
      setSessionState(next);
      queryClient.clear();
    },
    [queryClient]
  );

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        business: session?.business ?? null,
        role: session?.role ?? null,
        businesses: session?.businesses ?? [],
        loading,
        isAdmin: session?.role === 'ADMIN',
        setSession,
        refreshSession,
        logout,
        switchBusiness,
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
