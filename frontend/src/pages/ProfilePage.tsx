import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getMeApi } from '../api/authApi';
import { getNotesApi, getTrashNotesApi } from '../api/notesApi';
import alertIcon from '../assets/figma/alert-icon.svg';
import logoutIcon from '../assets/figma/logout-icon.svg';
import profileNavIcon from '../assets/figma/profile-nav.svg';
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

    void Promise.allSettled([getMeApi(), getNotesApi(), getTrashNotesApi()]).then(
      ([me, activeNotes, trashedNotes]) => {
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
      },
    );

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
    <section className="mx-auto flex max-w-2xl flex-col gap-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-[7px]">
            <img
              src={profileNavIcon}
              alt=""
              width={15}
              height={15}
              className="block h-[15px] w-[15px] invert dark:invert-0"
            />
            <span className="text-[11px] font-semibold leading-[16px] tracking-[1.1px] text-[#805626] dark:text-[#d6b886]">
              ACCOUNT
            </span>
          </div>
          <h1 className="font-display text-[43px] font-normal leading-[49px] tracking-[-0.7px] text-[#2c241b] sm:text-[52px] sm:leading-[58px] dark:text-[#f0e8db]">
            User Profile
          </h1>
          <p className="text-[14px] leading-[22px] text-[#5e5144] dark:text-[#c3b9a8]">
            Your account information and notes summary.
          </p>
        </div>

        <Link
          to="/"
          className="rounded-[8px] border border-[#d9ccbb] px-3.5 py-2 text-[13px] font-semibold text-[#5e5144] transition hover:bg-[#f1ebe1] dark:border-[#413a30] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]"
        >
          ← Dashboard
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-[10px] bg-[#fcedea] px-4 py-3 text-[13px] text-[#8f382f] dark:bg-[#352321] dark:text-[#f1aca3]"
        >
          <img src={alertIcon} alt="" width={17} height={17} className="block h-[17px] w-[17px]" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-[18px] border border-[#d9ccbb] bg-[#fffdf9] p-6 sm:p-8 dark:border-[#413a30] dark:bg-[#22201d]">
        {loading && !displayUser ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-6 w-40 animate-pulse rounded bg-[#f1ebe1] dark:bg-[#302a22]" />
            <div className="h-4 w-64 animate-pulse rounded bg-[#f1ebe1] dark:bg-[#302a22]" />
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#f1e4d3] text-[20px] font-semibold text-[#805626] dark:bg-[#352b20] dark:text-[#d6b886]">
                {displayUser?.name.charAt(0).toUpperCase() || '?'}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-[18px] font-semibold text-[#2c241b] dark:text-[#f0e8db]">
                  {displayUser?.name || 'Unknown User'}
                </h2>
                <p className="truncate text-[13px] text-[#5e5144] dark:text-[#c3b9a8]">
                  {displayUser?.email || ''}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-1 gap-4 border-t border-[#e6dcd0] pt-5 sm:grid-cols-3 dark:border-[#373229]">
              <div className="rounded-[10px] border border-[#e6dcd0] bg-[#fffcf7] p-4 dark:border-[#373229] dark:bg-[#191816]">
                <dt className="text-[11px] font-semibold uppercase tracking-[1px] text-[#6b5b4b] dark:text-[#aa9f8e]">
                  Joined
                </dt>
                <dd className="mt-1 text-[16px] font-semibold text-[#2c241b] dark:text-[#f0e8db]">
                  {joinedText}
                </dd>
              </div>

              <div className="rounded-[10px] border border-[#e6dcd0] bg-[#fffcf7] p-4 dark:border-[#373229] dark:bg-[#191816]">
                <dt className="text-[11px] font-semibold uppercase tracking-[1px] text-[#6b5b4b] dark:text-[#aa9f8e]">
                  Active Notes
                </dt>
                <dd className="mt-1 text-[16px] font-semibold text-[#2c241b] dark:text-[#f0e8db]">
                  {stats ? stats.activeCount : '—'}
                </dd>
              </div>

              <div className="rounded-[10px] border border-[#e6dcd0] bg-[#fffcf7] p-4 dark:border-[#373229] dark:bg-[#191816]">
                <dt className="text-[11px] font-semibold uppercase tracking-[1px] text-[#6b5b4b] dark:text-[#aa9f8e]">
                  Total Notes
                </dt>
                <dd className="mt-1 text-[16px] font-semibold text-[#2c241b] dark:text-[#f0e8db]">
                  {totalNotes !== null ? totalNotes : '—'}
                </dd>
              </div>
            </dl>

            <div className="flex items-center justify-end border-t border-[#e6dcd0] pt-5 dark:border-[#373229]">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="inline-flex cursor-pointer items-center gap-2 rounded-[8px] border border-[#b16960]/50 bg-[#fcedea] px-4 py-2 text-[13px] font-semibold text-[#8f382f] transition hover:opacity-90 disabled:opacity-60 dark:bg-[#352321] dark:text-[#f1aca3]"
              >
                <img
                  src={logoutIcon}
                  alt=""
                  width={16}
                  height={16}
                  className="block h-4 w-4 invert dark:invert-0"
                />
                <span>{loggingOut ? 'Logging out...' : 'Logout'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};

export default ProfilePage;
