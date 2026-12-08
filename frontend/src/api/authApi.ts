import client from './client';
import type { ApiSuccessResponse } from '../types/api';
import type { AuthUserData, LoginPayload, SignupPayload, User } from '../types/auth';

export const signupApi = async (payload: SignupPayload): Promise<User> => {
  const response = await client.post<ApiSuccessResponse<AuthUserData>>(
    '/api/auth/signup',
    payload,
  );
  return response.data.data.user;
};

export const loginApi = async (payload: LoginPayload): Promise<User> => {
  const response = await client.post<ApiSuccessResponse<AuthUserData>>(
    '/api/auth/login',
    payload,
  );
  return response.data.data.user;
};

export const logoutApi = async (): Promise<void> => {
  await client.post('/api/auth/logout');
};

export const getMeApi = async (): Promise<User> => {
  const response = await client.get<ApiSuccessResponse<AuthUserData>>('/api/users/me');
  return response.data.data.user;
};
