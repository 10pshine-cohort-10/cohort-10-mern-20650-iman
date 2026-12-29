import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getMeApi } from '../api/authApi';
import { getNotesApi, getTrashNotesApi } from '../api/notesApi';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../types/api';
import type { User } from '../types/auth';
import { formatRelativeDate } from '../utils/sanitize';

interface ProfileStats {
  activeCount: number;
  trashCount: number;
}

const ProfilePage = (): React.JSX.Element => {
  const { user: authUser, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<User | null>(authUser);
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;

    const loadProfile = async (): Promise<void> => {
      const [me, activeNotes, trashedNotes] = await Promise.allSettled([
        getMeApi(),
        getNotesApi(),
        getTrashNotesApi(),
      ]);
      if (!active) return;
      if (me.status === 'fulfilled') setProfile(me.value.user);
      if (activeNotes.status === 'fulfilled' && trashedNotes.status === 'fulfilled') {
        setStats({
          activeCount: activeNotes.value.length,
          trashCount: trashedNotes.value.length,
        });
      }
      const failed = [me, activeNotes, trashedNotes].find(
        (result): result is PromiseRejectedResult => result.status === 'rejected',
      );
      if (failed) {
        setError(
          failed.reason instanceof ApiError
            ? failed.reason.message
            : 'Failed to load profile details.',
        );
      }
      setLoading(false);
    };

    void loadProfile();

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async (): Promise<void> => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (err: unknown) {
      setError(err instanceof ApiError ? err.message : 'Failed to log out.');
    } finally {
      setLoggingOut(false);
    }
  };

  const displayUser = profile ?? authUser;
  const joinedText = displayUser?.createdAt ? formatRelativeDate(displayUser.createdAt) : '—';
  const totalNotes = stats ? stats.activeCount + stats.trashCount : null;

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
            User Profile
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Your account information and notes summary.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-lg border border-gray-300 px-3.5 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          ← Dashboard
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
        >
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-xs dark:border-gray-800 dark:bg-gray-900">
        {loading && !displayUser ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-6 w-40 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
            <div className="h-4 w-64 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xl font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {displayUser?.name.charAt(0).toUpperCase() || '?'}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold text-gray-900 dark:text-gray-100">
                  {displayUser?.name || 'Unknown User'}
                </h2>
                <p className="truncate text-sm text-gray-500 dark:text-gray-400">
                  {displayUser?.email || ''}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-3 dark:border-gray-800">
              <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-950/60">
                <dt className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Joined
                </dt>
                <dd className="mt-1 text-base font-semibold text-gray-900 dark:text-gray-100">
                  {joinedText}
                </dd>
              </div>

              <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-950/60">
                <dt className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Active Notes
                </dt>
                <dd className="mt-1 text-base font-semibold text-gray-900 dark:text-gray-100">
                  {stats ? stats.activeCount : '—'}
                </dd>
              </div>

              <div className="rounded-xl bg-gray-50 p-4 dark:bg-gray-950/60">
                <dt className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Total Notes
                </dt>
                <dd className="mt-1 text-base font-semibold text-gray-900 dark:text-gray-100">
                  {totalNotes !== null ? totalNotes : '—'}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-end border-t border-gray-100 pt-5 dark:border-gray-800">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="cursor-pointer rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {loggingOut ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default ProfilePage;
