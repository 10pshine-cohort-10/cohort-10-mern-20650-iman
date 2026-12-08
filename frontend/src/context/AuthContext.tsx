import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { getMeApi, loginApi, logoutApi, signupApi } from '../api/authApi';
import { AuthContext } from './authContextDef';
import type { LoginPayload, SignupPayload, User } from '../types/auth';

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps): React.JSX.Element => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async (): Promise<void> => {
    try {
      const currentUser = await getMeApi();
      setUser(currentUser);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadCurrentUser = async (): Promise<void> => {
      try {
        const currentUser = await getMeApi();
        if (active) {
          setUser(currentUser);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadCurrentUser();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<User> => {
    try {
      const loggedInUser = await loginApi(payload);
      setUser(loggedInUser);
      return loggedInUser;
    } catch (error: unknown) {
      throw error instanceof Error ? error : new Error('Login failed');
    }
  }, []);

  const signup = useCallback(async (payload: SignupPayload): Promise<User> => {
    try {
      const createdUser = await signupApi(payload);
      setUser(createdUser);
      return createdUser;
    } catch (error: unknown) {
      throw error instanceof Error ? error : new Error('Signup failed');
    }
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutApi();
    } catch {
      // Clear local session state even if server logout request fails
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
