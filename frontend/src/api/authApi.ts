import client from './client';
import type { ApiSuccessResponse } from '../types/api';
import type { AuthUserData, LoginPayload, SignupPayload, User } from '../types/auth';

const AUTH_COOKIE_LOCK = 'notes_auth_cookie';

// Serialize cookie-mutating auth requests across all open tabs so an in-flight
// logout response from one tab cannot overwrite a newer login cookie from another.
const withAuthCookieLock = async <T>(task: () => Promise<T>): Promise<T> => {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(AUTH_COOKIE_LOCK, () => task());
  }
  return task();
};

export const signupApi = (payload: SignupPayload): Promise<User> =>
  withAuthCookieLock(() =>
    client
      .post<ApiSuccessResponse<AuthUserData>>('/api/auth/signup', payload)
      .then((response) => response.data.data.user),
  );

export const loginApi = (payload: LoginPayload): Promise<User> =>
  withAuthCookieLock(() =>
    client
      .post<ApiSuccessResponse<AuthUserData>>('/api/auth/login', payload)
      .then((response) => response.data.data.user),
  );

export const logoutApi = (shownUserId: string | null): Promise<void> =>
  withAuthCookieLock(() =>
    client
      .post('/api/auth/logout', null, {
        headers: shownUserId ? { 'X-Session-User': shownUserId } : {},
      })
      .then(() => undefined),
  );

export const getMeApi = (): Promise<User> =>
  client
    .get<ApiSuccessResponse<AuthUserData>>('/api/users/me')
    .then((response) => response.data.data.user);
