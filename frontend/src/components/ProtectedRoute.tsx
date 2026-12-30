import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import sessionSpinner from '../assets/figma/session-spinner.svg';
import { useAuth } from '../hooks/useAuth';

const ProtectedRoute = (): React.JSX.Element => {
  const { user, loading, sessionCheckFailed, refreshUser } = useAuth();
  const location = useLocation();
  const [retrying, setRetrying] = useState(false);

  const retry = (): Promise<void> => {
    setRetrying(true);
    return refreshUser().finally(() => setRetrying(false));
  };

  if (loading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-[#f7f3ec] text-[#2c241b] dark:bg-[#191816] dark:text-[#f0e8db]"
        role="status"
        aria-live="polite"
      >
        <div className="flex flex-col items-center gap-[13px]">
          <div className="flex items-center justify-center rounded-[24px] bg-[#f1e4d3] p-[11px] dark:bg-[#352b20]">
            <img
              src={sessionSpinner}
              alt=""
              width={24}
              height={24}
              className="block h-6 w-6 animate-spin"
            />
          </div>
          <p className="text-[15px] font-semibold leading-[21px]">Checking session...</p>
        </div>
      </div>
    );
  }

  if (!user && sessionCheckFailed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f3ec] text-[#2c241b] dark:bg-[#191816] dark:text-[#f0e8db]">
        <div className="flex flex-col items-center gap-[13px]">
          <p className="text-[15px] font-semibold leading-[21px]" role="alert">
            {retrying ? 'Checking session...' : 'Could not check your session.'}
          </p>
          <button
            type="button"
            disabled={retrying}
            onClick={() => void retry()}
            className="cursor-pointer rounded-[8px] bg-[#d9b680] px-4 py-2 text-[13px] font-semibold text-[#2b2015] transition hover:bg-[#cca66c] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#d6b886] dark:text-[#241b11] dark:hover:bg-[#c8a875]"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // Remount on account change so pages drop the previous account's notes
  return <Outlet key={user.id} />;
};

export default ProtectedRoute;
