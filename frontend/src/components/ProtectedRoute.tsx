import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const ProtectedRoute = (): React.JSX.Element => {
  const { user, loading, sessionCheckFailed, refreshUser } = useAuth();
  const location = useLocation();
  const [retrying, setRetrying] = useState(false);

  const retry = async (): Promise<void> => {
    setRetrying(true);
    try {
      await refreshUser();
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-white text-gray-600 dark:bg-gray-950 dark:text-gray-300"
        role="status"
        aria-live="polite"
      >
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <p className="text-sm font-medium">Checking session...</p>
        </div>
      </div>
    );
  }

  if (!user && sessionCheckFailed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-gray-600 dark:bg-gray-950 dark:text-gray-300">
        <div className="flex flex-col items-center gap-3">
          <p className="text-sm font-medium" role="alert">
            {retrying ? 'Checking session...' : 'Could not check your session.'}
          </p>
          <button
            type="button"
            disabled={retrying}
            onClick={() => void retry()}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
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
