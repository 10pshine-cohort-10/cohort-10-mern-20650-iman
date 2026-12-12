import { Navigate, Outlet, useLocation } from 'react-router-dom';
import sessionSpinner from '../assets/figma/session-spinner.svg';
import { useAuth } from '../hooks/useAuth';

const ProtectedRoute = (): React.JSX.Element => {
  const { user, loading } = useAuth();
  const location = useLocation();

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

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
