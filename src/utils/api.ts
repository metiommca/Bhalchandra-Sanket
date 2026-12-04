import type { AuthSession } from '../shared/types.ts';

const TOKEN_KEY = 'medistock_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers ?? {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && !url.startsWith('/api/auth/login') && !url.startsWith('/api/auth/refresh')) {
    const refreshRes = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'include',
    });
    if (refreshRes.ok) {
      const refreshed = (await refreshRes.json().catch(() => null)) as AuthSession | null;
      if (refreshed?.token) {
        setStoredToken(refreshed.token);
        headers.set('Authorization', `Bearer ${refreshed.token}`);
        const retryRes = await fetch(url, {
          ...options,
          headers,
          credentials: 'include',
        });
        const retryData = (await retryRes.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
        } & T;
        if (!retryRes.ok) {
          throw new Error(retryData.error || retryData.message || `Request failed (${retryRes.status})`);
        }
        return retryData;
      }
    }
    setStoredToken(null);
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string } & T;
  if (!res.ok) {
    if (res.status === 401) {
      setStoredToken(null);
    }
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchSession(): Promise<AuthSession | null> {
  const token = getStoredToken();
  if (!token) return null;
  try {
    return await apiRequest<AuthSession>('/api/auth/session');
  } catch {
    return null;
  }
}
