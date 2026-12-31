import { createContext } from 'react';
import type { LoginPayload, SignupPayload, User } from '../types/auth';

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  sessionCheckFailed: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  signup: (payload: SignupPayload) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
