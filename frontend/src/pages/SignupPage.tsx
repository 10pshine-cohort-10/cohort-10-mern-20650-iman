import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import alertIcon from '../assets/figma/alert-icon.svg';
import btnSpinner from '../assets/figma/btn-spinner.svg';
import eyeIcon from '../assets/figma/eye-icon.svg';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../types/api';

interface LocationState {
  from?: {
    pathname?: string;
    search?: string;
    hash?: string;
  };
}

interface SignupFieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

interface AlertBanner {
  title: string;
  detail: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const getSignupAlert = (err: unknown): AlertBanner => {
  if (err instanceof ApiError) {
    if (err.status === 429) {
      return {
        title: 'Too many signup attempts',
        detail: 'Wait a few minutes before trying again.',
      };
    }
    return {
      title: "Couldn't create account",
      detail: err.message,
    };
  }

  return {
    title: "Can't create account right now",
    detail: 'Something went wrong on our end. Try again in a moment.',
  };
};

const SignupPage = (): React.JSX.Element => {
  const { user, loading, signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<SignupFieldErrors>({});
  const [alert, setAlert] = useState<AlertBanner | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // The page the user was sent away from, passed on by LoginPage's "Sign up" link
  const from = (location.state as LocationState | null)?.from;
  const redirectTo = from?.pathname
    ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}`
    : '/';

  if (!loading && user) {
    return <Navigate to={redirectTo} replace />;
  }

  const validate = (): boolean => {
    const errors: SignupFieldErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      errors.name = 'Name is required.';
    } else if (trimmedName.length < 2) {
      errors.name = 'Name must be at least 2 characters.';
    } else if (trimmedName.length > 50) {
      errors.name = 'Name cannot exceed 50 characters.';
    }

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Create a password for your account.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    } else if (new TextEncoder().encode(password).length > 72) {
      errors.password = 'Password cannot exceed 72 bytes (fewer if it uses emoji or accented letters).';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setAlert({
        title: "Couldn't create account",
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
      await signup({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setAlert(getSignupAlert(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <div className="flex flex-col gap-[5px]">
        <h1 className="font-display text-[36px] font-normal leading-[40px] tracking-[-0.5px] text-[#2c241b] dark:text-[#f0e8db]">
          Create Account
        </h1>
        <p className="text-[14px] leading-[21px] text-[#5e5144] dark:text-[#c3b9a8]">
          A quiet place for everything worth keeping.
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
            htmlFor="signup-name"
            className="text-[13px] font-semibold leading-[18px] text-[#2c241b] dark:text-[#f0e8db]"
          >
            Full Name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setAlert(null);
              if (fieldErrors.name) setFieldErrors((prev) => ({ ...prev, name: undefined }));
            }}
            placeholder="Alex Morgan"
            required
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? 'signup-name-error' : undefined}
            className={[
              'h-[43px] w-full rounded-[8px] border bg-[#fffcf7] px-3 text-[13px] leading-[18px] text-[#2c241b] placeholder-[#8c7d6b] transition focus:outline-none dark:bg-[#191816] dark:text-[#f0e8db] dark:placeholder-[#aa9f8e]',
              fieldErrors.name
                ? 'border-[#b16960] focus:border-[#b16960]'
                : 'border-[#d9ccbb] focus:border-[#805626] dark:border-[#79705f] dark:focus:border-[#d6b886]',
            ].join(' ')}
          />
          {fieldErrors.name && (
            <p
              id="signup-name-error"
              className="text-[12px] font-medium leading-[17px] text-[#8f382f] dark:text-[#f1aca3]">
              {fieldErrors.name}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-[5px]">
          <label
            htmlFor="signup-email"
            className="text-[13px] font-semibold leading-[18px] text-[#2c241b] dark:text-[#f0e8db]"
          >
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setAlert(null);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            placeholder="you@example.com"
            required
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? 'signup-email-error' : undefined}
            className={[
              'h-[43px] w-full rounded-[8px] border bg-[#fffcf7] px-3 text-[13px] leading-[18px] text-[#2c241b] placeholder-[#8c7d6b] transition focus:outline-none dark:bg-[#191816] dark:text-[#f0e8db] dark:placeholder-[#aa9f8e]',
              fieldErrors.email
                ? 'border-[#b16960] focus:border-[#b16960]'
                : 'border-[#d9ccbb] focus:border-[#805626] dark:border-[#79705f] dark:focus:border-[#d6b886]',
            ].join(' ')}
          />
          {fieldErrors.email && (
            <p
              id="signup-email-error"
              className="text-[12px] font-medium leading-[17px] text-[#8f382f] dark:text-[#f1aca3]">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-[5px]">
          <label
            htmlFor="signup-password"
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
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setAlert(null);
                if (fieldErrors.password)
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
              }}
              placeholder="Create a password"
              required
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'signup-password-error' : undefined}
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
          {fieldErrors.password ? (
            <p
              id="signup-password-error"
              className="text-[12px] font-medium leading-[17px] text-[#8f382f] dark:text-[#f1aca3]">
              {fieldErrors.password}
            </p>
          ) : (
            <p className="text-[12px] leading-[17px] text-[#6b5b4b] dark:text-[#aa9f8e]">
              Use at least 6 characters.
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
          <span>{submitting ? 'Creating account...' : 'Create Account'}</span>
        </button>
      </form>

      <p className="flex items-center justify-center gap-[5px] text-[13px] leading-[19px] text-[#5e5144] dark:text-[#c3b9a8]">
        <span>Already have an account?</span>
        <Link
          to="/login"
          state={location.state}
          className="font-semibold text-[#805626] hover:underline dark:text-[#d6b886]"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default SignupPage;
