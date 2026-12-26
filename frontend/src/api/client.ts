import axios, { type AxiosError } from 'axios';
import { ApiError, type ApiErrorResponse } from '../types/api';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  // A stuck request fails instead of hanging, so queued auth actions like logout still run
  timeout: 20_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let onUnauthorized: (() => void) | null = null;
let sessionUserId: string | null = null;

export const setSessionUser = (id: string | null): void => {
  sessionUserId = id;
};

export const getSessionUser = (): string | null => sessionUserId;

// Finding out who the cookie belongs to must not assert the account shown before
const SESSION_LOOKUP = '/api/users/me';
const isSignIn = (url = ''): boolean => url === '/api/auth/login' || url === '/api/auth/signup';
// Logout sends the account shown when it was clicked, set by logoutApi
const LOGOUT = '/api/auth/logout';
const reportsOwn401 = (url = ''): boolean => url.startsWith('/api/auth/') || url === SESSION_LOOKUP;

// Tells the API which account this tab shows, so a cookie from another account is refused
client.interceptors.request.use((config) => {
  const url = config.url ?? '';
  if (sessionUserId && url !== SESSION_LOOKUP && url !== LOGOUT && !isSignIn(url)) {
    config.headers.set('X-Session-User', sessionUserId);
  }
  return config;
});

export const setUnauthorizedHandler = (handler: (() => void) | null): void => {
  onUnauthorized = handler;
};

/** Convert every HTTP error into our typed ApiError */
client.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status ?? 0;
    const body = error.response?.data;

    // Auth routes and the session lookup report their own 401s, e.g. a wrong password
    if (status === 401 && !reportsOwn401(error.config?.url)) onUnauthorized?.();

    if (body && !body.success && body.error) {
      return Promise.reject(new ApiError(body.error.code, body.error.message, status));
    }

    if (error.code === 'ECONNABORTED') {
      return Promise.reject(
        new ApiError('TIMEOUT', 'The server took too long to respond. Please try again.', status),
      );
    }

    // Network or non-JSON error
    return Promise.reject(new ApiError('NETWORK_ERROR', error.message ?? 'Network error', status));
  },
);

export default client;
