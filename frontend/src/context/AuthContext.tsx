import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { getMeApi, loginApi, logoutApi, signupApi } from '../api/authApi';
import { AuthContext } from './authContextDef';
import type { LoginPayload, SignupPayload, User } from '../types/auth';

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps): React.JSX.Element => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  // Bumped by login, signup and logout so an older getMe response cannot overwrite them
  const sessionVersion = useRef(0);

  const setSession = useCallback((nextUser: User | null): void => {
    sessionVersion.current += 1;
    setUser(nextUser);
    setLoading(false);
  }, []);

  const refreshUser = useCallback(async (): Promise<void> => {
    const version = sessionVersion.current;
    try {
      const currentUser = await getMeApi();
      if (version === sessionVersion.current) setUser(currentUser);
    } catch {
      if (version === sessionVersion.current) setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const version = sessionVersion.current;

    const loadCurrentUser = async (): Promise<void> => {
      try {
        const currentUser = await getMeApi();
        if (active && version === sessionVersion.current) {
          setUser(currentUser);
        }
      } catch {
        if (active && version === sessionVersion.current) {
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
      setSession(loggedInUser);
      return loggedInUser;
    } catch (error: unknown) {
      throw error instanceof Error ? error : new Error('Login failed');
    }
  }, [setSession]);

  const signup = useCallback(async (payload: SignupPayload): Promise<User> => {
    try {
      const createdUser = await signupApi(payload);
      setSession(createdUser);
      return createdUser;
    } catch (error: unknown) {
      throw error instanceof Error ? error : new Error('Signup failed');
    }
  }, [setSession]);

  // Only clear the session once the server has cleared the cookie; callers handle failures
  const logout = useCallback(async (): Promise<void> => {
    await logoutApi();
    setSession(null);
  }, [setSession]);

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
