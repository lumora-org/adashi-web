'use client';

import * as React from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { ToastProvider } from '@/components/ui';
import { api, clearSession, getToken, setSession, subscribeAuth } from '@/lib/api/client';
import type { ApiResponse, User } from '@/types';

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
    },
  });
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>{children}</AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

type AuthContextValue = {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<ApiResponse<{ user: User; accessToken: string }>>;
  register: (payload: Record<string, unknown>) => Promise<ApiResponse<unknown>>;
  logout: () => Promise<void>;
  refresh: () => void;
};

const AuthContext = React.createContext<AuthContextValue | null>(null);

function AuthProvider({ children }: { children: React.ReactNode }) {
  const token = React.useSyncExternalStore(subscribeAuth, getToken, () => null);

  const query = useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: async () => {
      const response = await api.get<User>('/auth/me');
      if (!response.success) return null;
      return response.data;
    },
    enabled: Boolean(token),
  });

  const login = React.useCallback(async (email: string, password: string) => {
    const response = await api.post<{ user: User; accessToken: string }>('/auth/login', { email, password });
    if (response.success && response.data?.accessToken) {
      setSession(response.data.accessToken);
    }
    return response;
  }, []);

  const register = React.useCallback(async (payload: Record<string, unknown>) => {
    return api.post('/auth/register', payload);
  }, []);

  const logout = React.useCallback(async () => {
    await api.logout();
    clearSession();
  }, []);

  const refresh = React.useCallback(() => { query.refetch(); }, [query]);

  const value = React.useMemo<AuthContextValue>(() => ({
    user: query.data ?? null,
    isLoading: Boolean(token) && query.isLoading,
    isAuthenticated: Boolean(token) && Boolean(query.data),
    login, register, logout, refresh,
  }), [query.data, query.isLoading, token, login, register, logout, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside Providers');
  return context;
}
