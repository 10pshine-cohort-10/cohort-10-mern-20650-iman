import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import alertIcon from '../assets/figma/alert-icon.svg';
import authPattern from '../assets/figma/auth-pattern.svg';
import btnSpinner from '../assets/figma/btn-spinner.svg';
import eyeIcon from '../assets/figma/eye-icon.svg';
import noteAuthIcon from '../assets/figma/note-auth.svg';
import ThemeToggle from '../components/ThemeToggle';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../types/api';

interface LocationState {
  from?: {
    pathname?: string;
  };
}

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

interface AlertBanner {
  title: string;
  detail: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getLoginAlert = (err: unknown): AlertBanner => {
  if (err instanceof ApiError) {
    if (err.status === 401 || err.code === 'INVALID_CREDENTIALS') {
      return {
        title: 'Incorrect email or password',
        detail: 'Check your details and try again.',
      };
    }
    if (err.status === 429) {
      return {
        title: 'Too many sign-in attempts',
        detail: 'Wait a few minutes before trying again.',
      };
    }
    return {
      title: "Couldn't sign you in",
      detail: err.message,
    };
  }

  return {
    title: "Can't sign in right now",
    detail: 'Something went wrong on our end. Try again in a moment.',
  };
};

const LoginPage = (): React.JSX.Element => {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [alert, setAlert] = useState<AlertBanner | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const state = location.state as LocationState | null;
  const redirectTo = state?.from?.pathname || '/';

  if (!loading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const validate = (): boolean => {
    const errors: LoginFieldErrors = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Enter the password for your account.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setAlert({
        title: "Couldn't sign you in",
        detail: 'Check the highlighted fields and try again.',
      });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setAlert(null);

    if (!validate()) {
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setAlert(getLoginAlert(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f7f3ec] px-4 py-[42px] transition-colors dark:bg-[#171614]">
      <img
        src={authPattern}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[552px] w-[806px] -translate-x-1/2 -translate-y-1/2 select-none opacity-35 dark:opacity-100"
      />

      <div className="absolute top-6 right-6 z-10">
        <ThemeToggle className="h-[38px] w-[38px] rounded-[9px]" />
      </div>

      <div className="relative z-10 flex w-full max-w-[426px] flex-col gap-5 rounded-[18px] border border-[#d9ccbb] bg-[#fffdf9] px-[34px] py-8 shadow-[0px_12px_38px_0px_rgba(9,8,6,0.09)] transition-colors dark:border-[#413a30] dark:bg-[#22201d]">
        <div className="flex flex-col gap-[5px]">
          <div className="flex items-center gap-[9px] pb-2">
            <span className="flex items-center justify-center rounded-[8px] bg-[#d9b680] p-[7px] dark:bg-[#d6b886]">
              <img src={noteAuthIcon} alt="" width={20} height={20} className="block h-5 w-5" />
            </span>
            <span className="text-[20px] font-semibold leading-[28px] text-[#2c241b] dark:text-[#f0e8db]">
              Notes
            </span>
          </div>
          <h1 className="font-display text-[36px] font-normal leading-[40px] tracking-[-0.5px] text-[#2c241b] dark:text-[#f0e8db]">
            Sign in to Notes
          </h1>
          <p className="text-[14px] leading-[21px] text-[#5e5144] dark:text-[#c3b9a8]">
            Pick up right where you left off.
          </p>
        </div>

        {alert && (
          <div
            role="alert"
            className="flex items-start gap-[9px] rounded-[8px] bg-[#fcedea] px-3 py-2.5 text-[12px] leading-[17px] text-[#8f382f] dark:bg-[#352321] dark:text-[#f1aca3]"
          >
            <img
              src={alertIcon}
              alt=""
              width={17}
              height={17}
              className="mt-0.5 block h-[17px] w-[17px] shrink-0"
            />
            <div className="flex flex-col gap-px">
              <p className="font-semibold">{alert.title}</p>
              <p className="font-normal">{alert.detail}</p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-[13px]">
          <div className="flex flex-col gap-[5px]">
            <label
              htmlFor="login-email"
              className="text-[13px] font-semibold leading-[18px] text-[#2c241b] dark:text-[#f0e8db]"
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }}
              placeholder="you@example.com"
              aria-invalid={Boolean(fieldErrors.email)}
              className={[
                'h-[43px] w-full rounded-[8px] border bg-[#fffcf7] px-3 text-[13px] leading-[18px] text-[#2c241b] placeholder-[#8c7d6b] transition focus:outline-none dark:bg-[#191816] dark:text-[#f0e8db] dark:placeholder-[#aa9f8e]',
                fieldErrors.email
                  ? 'border-[#b16960] focus:border-[#b16960]'
                  : 'border-[#d9ccbb] focus:border-[#805626] dark:border-[#79705f] dark:focus:border-[#d6b886]',
              ].join(' ')}
            />
            {fieldErrors.email && (
              <p className="text-[12px] font-medium leading-[17px] text-[#8f382f] dark:text-[#f1aca3]">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-[5px]">
            <label
              htmlFor="login-password"
              className="text-[13px] font-semibold leading-[18px] text-[#2c241b] dark:text-[#f0e8db]"
            >
              Password
            </label>
            <div
              className={[
                'flex h-[43px] w-full items-center gap-2 rounded-[8px] border bg-[#fffcf7] px-3 transition dark:bg-[#191816]',
                fieldErrors.password
                  ? 'border-[#b16960] focus-within:border-[#b16960]'
                  : 'border-[#d9ccbb] focus-within:border-[#805626] dark:border-[#79705f] dark:focus-within:border-[#d6b886]',
              ].join(' ')}
            >
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password)
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }}
                placeholder="Enter your password"
                aria-invalid={Boolean(fieldErrors.password)}
                className="flex-1 bg-transparent text-[13px] leading-[18px] text-[#2c241b] placeholder-[#8c7d6b] focus:outline-none dark:text-[#f0e8db] dark:placeholder-[#aa9f8e]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="cursor-pointer rounded p-[3px] opacity-80 transition hover:opacity-100"
              >
                <img
                  src={eyeIcon}
                  alt=""
                  width={17}
                  height={17}
                  className="block h-[17px] w-[17px] invert dark:invert-0"
                />
              </button>
            </div>
            {fieldErrors.password && (
              <p className="text-[12px] font-medium leading-[17px] text-[#8f382f] dark:text-[#f1aca3]">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={[
              'mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] px-[13px] py-3 text-[14px] font-semibold leading-[20px] text-[#241b11] transition disabled:cursor-not-allowed',
              submitting
                ? 'bg-[#c7a26b] dark:bg-[#bba077]'
                : 'bg-[#d9b680] hover:bg-[#cca66c] dark:bg-[#d6b886] dark:hover:bg-[#c8a875]',
            ].join(' ')}
          >
            {submitting && (
              <img
                src={btnSpinner}
                alt=""
                width={17}
                height={17}
                className="block h-[17px] w-[17px] animate-spin"
              />
            )}
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <p className="flex items-center justify-center gap-[5px] text-[13px] leading-[19px] text-[#5e5144] dark:text-[#c3b9a8]">
          <span>New to Notes?</span>
          <Link
            to="/signup"
            className="font-semibold text-[#805626] hover:underline dark:text-[#d6b886]"
          >
            Sign up
          </Link>
        </p>
      </div>
    </main>
  );
};

export default LoginPage;
