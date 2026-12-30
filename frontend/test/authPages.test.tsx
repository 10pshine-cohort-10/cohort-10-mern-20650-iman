import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '../src/context/ThemeContext';
import { AuthContext } from '../src/context/authContextDef';
import LoginPage from '../src/pages/LoginPage';
import SignupPage from '../src/pages/SignupPage';
import { ApiError } from '../src/types/api';

const renderWithProviders = (
  ui: React.ReactElement,
  overrides: Partial<React.ComponentProps<typeof AuthContext.Provider>['value']> = {},
  initialEntry = '/login',
) => {
  const value = {
    user: null,
    loading: false,
    login: jest.fn(),
    signup: jest.fn(),
    logout: jest.fn(),
    refreshUser: jest.fn(),
    ...overrides,
  };

  return {
    ...render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <ThemeProvider>
          <AuthContext.Provider value={value}>
            <Routes>
              <Route path="/login" element={ui} />
              <Route path="/signup" element={ui} />
              <Route path="/" element={<div>Dashboard</div>} />
            </Routes>
          </AuthContext.Provider>
        </ThemeProvider>
      </MemoryRouter>,
    ),
    authValue: value,
  };
};

describe('LoginPage & SignupPage', () => {
  it('shows validation errors on empty login submit', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />, {}, '/login');

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter the password for your account.')).toBeInTheDocument();
  });

  it('calls login and navigates on valid login submit, and displays 401 ApiError alert', async () => {
    const user = userEvent.setup();
    const loginMock = jest
      .fn()
      .mockRejectedValueOnce(new ApiError('INVALID_CREDENTIALS', 'Wrong credentials', 401))
      .mockResolvedValueOnce({ id: 'u1', name: 'Iman', email: 'iman@example.com' });

    renderWithProviders(<LoginPage />, { login: loginMock }, '/login');

    await user.type(screen.getByLabelText(/email/i), 'iman@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrongpass');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Incorrect email or password')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
    });
  });

  it('validates signup fields and submits valid signup form', async () => {
    const user = userEvent.setup();
    const signupMock = jest.fn().mockResolvedValueOnce({
      id: 'u2',
      name: 'Iman Khan',
      email: 'iman@example.com',
    });

    renderWithProviders(<SignupPage />, { signup: signupMock }, '/signup');

    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText('Name is required.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/name/i), 'Iman Khan');
    await user.type(screen.getByLabelText(/email/i), 'iman@example.com');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(signupMock).toHaveBeenCalledWith({
        name: 'Iman Khan',
        email: 'iman@example.com',
        password: 'password123',
      });
    });
  });
});
