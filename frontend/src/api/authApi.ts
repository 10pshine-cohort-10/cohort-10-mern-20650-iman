import client from './client';
import type { ApiSuccessResponse } from '../types/api';
import type { AuthUserData, LoginPayload, SignupPayload, User } from '../types/auth';

export const signupApi = (payload: SignupPayload): Promise<User> =>
  client
    .post<ApiSuccessResponse<AuthUserData>>('/api/auth/signup', payload)
    .then((response) => response.data.data.user);

export const loginApi = (payload: LoginPayload): Promise<User> =>
  client
    .post<ApiSuccessResponse<AuthUserData>>('/api/auth/login', payload)
    .then((response) => response.data.data.user);

export const logoutApi = (shownUserId: string | null): Promise<void> =>
  client
    .post('/api/auth/logout', null, {
      headers: shownUserId ? { 'X-Session-User': shownUserId } : {},
    })
    .then(() => undefined);

export const getMeApi = (): Promise<User> =>
  client
    .get<ApiSuccessResponse<AuthUserData>>('/api/users/me')
    .then((response) => response.data.data.user);
