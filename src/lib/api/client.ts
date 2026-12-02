import type { ApiResponse } from '@/types';
import { ApiError, request as mockRequest } from '@/lib/mock/engine';

const MODE = process.env.NEXT_PUBLIC_API_MODE ?? 'mock';
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';
const TOKEN_KEY = 'adashi_access_token';
const COOKIE_KEY = 'adashi_session';

export const isMockMode = MODE !== 'live';

const authListeners = new Set<() => void>();

export function subscribeAuth(listener: () => void) {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

function emitAuthChange() {
  authListeners.forEach((listener) => listener());
}

export function getToken() {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setSession(token: string) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_KEY, token);
  document.cookie = `${COOKIE_KEY}=${encodeURIComponent(token)}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  emitAuthChange();
}

export function clearSession() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
  document.cookie = `${COOKIE_KEY}=; path=/; max-age=0; SameSite=Lax`;
  emitAuthChange();
}

function userIdFromToken(token: string | null) {
  if (!token) return null;
  return token.startsWith('mock.') ? token.slice(5) : null;
}

function envelope<T>(data: T, message?: string, meta?: Record<string, unknown>): ApiResponse<T> {
  return { success: true, message, data, meta: meta ?? null };
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function request<T>(method: string, path: string, body?: Record<string, unknown>): Promise<ApiResponse<T>> {
  const token = getToken();
  if (isMockMode) {
    await wait(120);
    try {
      const result = mockRequest(method, path, body ?? {}, userIdFromToken(token));
      return envelope<T>(result.data as T, result.message, result.meta);
    } catch (error) {
      if (error instanceof ApiError) {
        const apiError = error as ApiError;
        return { success: false, message: apiError.message, data: null as T, error: { code: apiError.code }, errorCode: apiError.code };
      }
      throw error;
    }
  }
  const response = await fetch(`${API_URL}${path}`, {
    method,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      success: false,
      message: payload.message ?? 'Something went wrong. Please try again.',
      data: null as T,
      error: payload.error ?? { code: payload.errorCode ?? 'REQUEST_FAILED' },
      errorCode: payload.errorCode ?? payload.error?.code,
    };
  }
  return payload as ApiResponse<T>;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: Record<string, unknown>) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: Record<string, unknown>) => request<T>('PATCH', path, body),
  logout: async () => {
    try { await request('POST', '/auth/logout'); } finally { clearSession(); }
  },
};

export function errorMessage(response: ApiResponse<unknown>, fallback = 'Unable to complete this request.') {
  return response.success ? '' : (response.message ?? fallback);
}
