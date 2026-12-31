import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { getMeApi, loginApi, logoutApi, signupApi } from '../api/authApi';
import { getSessionUser, setSessionUser, setUnauthorizedHandler } from '../api/client';
import { AuthContext } from './authContextDef';
import { ApiError } from '../types/api';
import type { AuthSession, LoginPayload, SignupPayload, User } from '../types/auth';

// stale: a newer lookup or a sign-in/logout happened meanwhile, so nothing was applied
type LookupOutcome = 'adopted' | 'signedOut' | 'failed' | 'stale';

// A sign-in in another tab may replace the cookie after a lookup leaves, so a 401 only
// counts once a second lookup confirms it
const confirmedLookup = async (isLatest: () => boolean): Promise<AuthSession> => {
  try {
    return await getMeApi();
  } catch (error: unknown) {
    if (!(error instanceof ApiError && error.status === 401) || !isLatest()) throw error;
    return getMeApi();
  }
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps): React.JSX.Element => {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  // The last lookup could not reach a verdict, so the cookie may still be valid
  const [sessionCheckFailed, setSessionCheckFailed] = useState<boolean>(false);
  // Bumped by login, signup and logout so an older getMe response cannot overwrite them
  const sessionVersion = useRef(0);
  // Bumped by each identity lookup, so only the newest lookup's answer is applied
  const lookupSeq = useRef(0);
  // Re-checks wait for the startup lookup, which alone decides when loading ends
  const bootstrapping = useRef(true);
  const recheckAfterStartup = useRef(false);
  // Server ID of the sign-in this tab shows, sent by Logout so it cannot end a newer one
  const adoptedSessionId = useRef<string | null>(null);

  const setUser = useCallback((session: AuthSession | null): void => {
    adoptedSessionId.current = session?.sessionId ?? null;
    setSessionUser(session?.user.id ?? null);
    setUserState(session?.user ?? null);
    setSessionCheckFailed(false);
  }, []);
  // Sign-in, signup and logout run one at a time in click order, so a logout always
  // lands after any earlier sign-in and its cookie
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  const setSession = useCallback(
    (session: AuthSession | null): void => {
      sessionVersion.current += 1;
      setUser(session);
      setLoading(false);
    },
    [setUser],
  );

  // Adopts whichever account the cookie belongs to now
  const recheck = useCallback(async (): Promise<LookupOutcome> => {
    if (bootstrapping.current) {
      recheckAfterStartup.current = true;
      return 'stale';
    }
    const version = sessionVersion.current;
    const lookup = ++lookupSeq.current;
    const isLatest = (): boolean =>
      version === sessionVersion.current && lookup === lookupSeq.current;
    try {
      const session = await confirmedLookup(isLatest);
      if (!isLatest()) return 'stale';
      setUser(session);
      return 'adopted';
    } catch (error: unknown) {
      if (!isLatest()) return 'stale';
      // A network blip should not sign the user out; only a rejected session does
      if (!(error instanceof ApiError && error.status === 401)) {
        setSessionCheckFailed(true);
        return 'failed';
      }
      setUser(null);
      return 'signedOut';
    }
  }, [setUser]);

  const refreshUser = useCallback((): Promise<void> => recheck().then(() => undefined), [recheck]);

  useEffect(() => {
    let active = true;
    const version = sessionVersion.current;
    const lookup = ++lookupSeq.current;
    const isLatest = (): boolean =>
      active && version === sessionVersion.current && lookup === lookupSeq.current;

    const loadCurrentUser = async (): Promise<void> => {
      try {
        const session = await confirmedLookup(isLatest);
        if (isLatest()) setUser(session);
      } catch (error: unknown) {
        if (!isLatest()) return;
        if (error instanceof ApiError && error.status === 401) setUser(null);
        else setSessionCheckFailed(true);
      } finally {
        if (active) {
          bootstrapping.current = false;
          // A focus during startup may mean the cookie changed, so settle that check first
          if (recheckAfterStartup.current) {
            recheckAfterStartup.current = false;
            await recheck();
          }
          if (active) setLoading(false);
        }
      }
    };

    void loadCurrentUser();

    return () => {
      active = false;
    };
  }, [setUser, recheck]);

  const inOrder = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const result = pending.current.then(task);
    pending.current = result.catch(() => undefined);
    return result;
  }, []);

  const startSession = useCallback(
    (request: () => Promise<AuthSession>, fallbackMessage: string): Promise<User> =>
      inOrder(async () => {
        try {
          const session = await request();
          setSession(session);
          return session.user;
        } catch (error: unknown) {
          throw error instanceof Error ? error : new Error(fallbackMessage);
        }
      }),
    [inOrder, setSession],
  );

  // Another tab may have signed in as someone else or signed out, so re-check on focus
  // and whenever a protected request is rejected
  useEffect(() => {
    const onRecheck = (): void => {
      void recheck();
    };
    window.addEventListener('focus', onRecheck);
    setUnauthorizedHandler(onRecheck);
    return () => {
      window.removeEventListener('focus', onRecheck);
      setUnauthorizedHandler(null);
    };
  }, [recheck]);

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
  const logout = useCallback((): Promise<void> => {
    // Bound to the account and sign-in this tab shows, so a click cannot sign out a newer
    // sign-in (even to the same account) that this tab has not picked up yet
    const shownUserId = getSessionUser();
    const shownSessionId = adoptedSessionId.current;
    return inOrder(async () => {
      try {
        await logoutApi(shownUserId, shownSessionId);
      } catch (error: unknown) {
        // Another tab signed in as someone else: show that account rather than a sign-out
        // that the next session check would undo
        if (!(error instanceof ApiError && error.code === 'SESSION_CHANGED')) throw error;
        const outcome = await recheck();
        // The cookie is already gone, so this tab is signed out after all
        if (outcome === 'signedOut') return;
        if (outcome === 'failed') {
          throw new ApiError('NETWORK_ERROR', 'Could not check your session.', 0);
        }
        throw error;
      }
      setSession(null);
    });
  }, [inOrder, recheck, setSession]);

  return (
    <AuthContext.Provider
      value={{ user, loading, sessionCheckFailed, login, signup, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
