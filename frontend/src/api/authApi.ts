import client from './client';
import { ApiError, type ApiSuccessResponse } from '../types/api';
import type { AuthSession, AuthUserData, LoginPayload, SignupPayload } from '../types/auth';

const AUTH_COOKIE_LOCK = 'notes_auth_cookie';
const AUTH_EPOCH_KEY = 'notes_auth_epoch';

const toSession = ({ user, sessionId }: AuthUserData): AuthSession => ({
  user,
  sessionId: sessionId ?? null,
});

export const getAuthEpoch = (): string | null => {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_EPOCH_KEY) : null;
  } catch {
    return null;
  }
};

const bumpAuthEpoch = (): void => {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AUTH_EPOCH_KEY, `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
};

// Serialize cookie-mutating auth requests across all open tabs so an in-flight
// logout response from one tab cannot overwrite a newer login cookie from another.
const withAuthCookieLock = async <T>(task: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(AUTH_COOKIE_LOCK, () => task());
  }
  return task();
};

export const signupApi = (payload: SignupPayload): Promise<AuthSession> =>
  withAuthCookieLock(async () => {
    const response = await client.post<ApiSuccessResponse<AuthUserData>>(
      '/api/auth/signup',
      payload,
    );
    bumpAuthEpoch();
    return toSession(response.data.data);
  });

export const loginApi = (payload: LoginPayload): Promise<AuthSession> =>
  withAuthCookieLock(async () => {
    const response = await client.post<ApiSuccessResponse<AuthUserData>>(
      '/api/auth/login',
      payload,
    );
    bumpAuthEpoch();
    return toSession(response.data.data);
  });

export const logoutApi = (
  shownUserId: string | null,
  shownSessionId: string | null,
  // undefined: not captured; null: captured before any sign-in stored an epoch
  expectedEpoch?: string | null,
): Promise<void> =>
  withAuthCookieLock(async () => {
    if (expectedEpoch !== undefined && getAuthEpoch() !== expectedEpoch) {
      throw new ApiError('SESSION_CHANGED', 'Signed in again in another tab.', 409);
    }
    await client.post('/api/auth/logout', null, {
      headers: {
        ...(shownUserId && { 'X-Session-User': shownUserId }),
        ...(shownSessionId && { 'X-Session-Id': shownSessionId }),
      },
    });
    bumpAuthEpoch();
  });

export const getMeApi = (): Promise<AuthSession> =>
  client
    .get<ApiSuccessResponse<AuthUserData>>('/api/users/me')
    .then((response) => toSession(response.data.data));
