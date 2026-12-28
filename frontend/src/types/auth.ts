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
  sessionId?: string;
}

// The signed-in account plus the server's ID for this sign-in (null for older cookies)
export interface AuthSession {
  user: User;
  sessionId: string | null;
}
