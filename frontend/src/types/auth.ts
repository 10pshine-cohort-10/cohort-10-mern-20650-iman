export interface User {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface SignupPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthUserData {
  user: User;
}
