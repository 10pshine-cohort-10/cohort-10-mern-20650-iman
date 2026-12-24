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
  // Bumped by logout, so a sign-in that finishes after it cannot bring the session back
  const logoutCount = useRef(0);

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

  const startSession = useCallback(
    async (request: () => Promise<User>, fallbackMessage: string): Promise<User> => {
      const logoutsBefore = logoutCount.current;
      try {
        const nextUser = await request();
        if (logoutsBefore !== logoutCount.current) {
          // The server set a new cookie after the user signed out, so clear it again
          await logoutApi();
          throw new Error('You signed out before this finished. Please sign in again.');
        }
        setSession(nextUser);
        return nextUser;
      } catch (error: unknown) {
        throw error instanceof Error ? error : new Error(fallbackMessage);
      }
    },
    [setSession],
  );

  const login = useCallback(
    (payload: LoginPayload): Promise<User> => startSession(() => loginApi(payload), 'Login failed'),
    [startSession],
  );

  const signup = useCallback(
    (payload: SignupPayload): Promise<User> =>
      startSession(() => signupApi(payload), 'Signup failed'),
    [startSession],
  );

  // Only clear the session once the server has cleared the cookie; callers handle failures
  const logout = useCallback(async (): Promise<void> => {
    logoutCount.current += 1;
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
