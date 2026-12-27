import client from './client';
import type { ApiSuccessResponse } from '../types/api';
import type { AuthSession, AuthUserData, LoginPayload, SignupPayload } from '../types/auth';

const AUTH_COOKIE_LOCK = 'notes_auth_cookie';

const toSession = ({ user, sessionId }: AuthUserData): AuthSession => ({
  user,
  sessionId: sessionId ?? null,
});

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
    return toSession(response.data.data);
  });

export const loginApi = (payload: LoginPayload): Promise<AuthSession> =>
  withAuthCookieLock(async () => {
    const response = await client.post<ApiSuccessResponse<AuthUserData>>(
      '/api/auth/login',
      payload,
    );
    return toSession(response.data.data);
  });

// The server refuses if the cookie now belongs to another account or another sign-in;
// "none" stands for a sign-in from before session IDs existed
export const logoutApi = (
  shownUserId: string | null,
  shownSessionId: string | null,
): Promise<void> =>
  withAuthCookieLock(async () => {
    await client.post('/api/auth/logout', null, {
      headers: shownUserId
        ? { 'X-Session-User': shownUserId, 'X-Session-Id': shownSessionId ?? 'none' }
        : {},
    });
  });

export const getMeApi = (): Promise<AuthSession> =>
  client
    .get<ApiSuccessResponse<AuthUserData>>('/api/users/me')
    .then((response) => toSession(response.data.data));
