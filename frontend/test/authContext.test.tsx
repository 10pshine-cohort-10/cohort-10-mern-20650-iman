import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as authApi from '../src/api/authApi';
import ProtectedRoute from '../src/components/ProtectedRoute';
import { AuthProvider } from '../src/context/AuthContext';
import { useAuth } from '../src/hooks/useAuth';

jest.mock('../src/api/authApi');

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;

const AuthConsumer = (): React.JSX.Element => {
  const { user, login, signup, logout, refreshUser } = useAuth();
  return (
    <div>
      <span data-testid="user-name">{user ? user.name : 'guest'}</span>
      <button
        type="button"
        onClick={() => void login({ email: 'iman@example.com', password: 'password123' })}
      >
        DoLogin
      </button>
      <button
        type="button"
        onClick={() =>
          void signup({ name: 'Iman New', email: 'new@example.com', password: 'password123' })
        }
      >
        DoSignup
      </button>
      <button type="button" onClick={() => void refreshUser()}>
        DoRefresh
      </button>
      <button type="button" onClick={() => void logout()}>
        DoLogout
      </button>
    </div>
  );
};

describe('AuthContext & ProtectedRoute', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows checking session spinner while loading and redirects unauthenticated users to /login', async () => {
    mockedAuthApi.getMeApi.mockRejectedValueOnce(new Error('Unauthorized'));

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<div>Dashboard Content</div>} />
            </Route>
            <Route path="/login" element={<div>Login Screen</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Checking session...')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Login Screen')).toBeInTheDocument();
    });
  });

  it('renders protected outlet when user session is active', async () => {
    mockedAuthApi.getMeApi.mockResolvedValueOnce({
      id: 'u1',
      name: 'Iman',
      email: 'iman@example.com',
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<div>Dashboard Content</div>} />
            </Route>
            <Route path="/login" element={<div>Login Screen</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Dashboard Content')).toBeInTheDocument();
    });
  });

  it('updates user state on login and clears it on logout', async () => {
    const user = userEvent.setup();
    mockedAuthApi.getMeApi.mockRejectedValueOnce(new Error('No session'));
    mockedAuthApi.loginApi.mockResolvedValueOnce({
      id: 'u1',
      name: 'Iman',
      email: 'iman@example.com',
    });
    mockedAuthApi.logoutApi.mockResolvedValueOnce(undefined);

    render(
      <AuthProvider>
        <AuthConsumer />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('guest');
    });

    await user.click(screen.getByRole('button', { name: 'DoLogin' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('Iman');
    });

    await user.click(screen.getByRole('button', { name: 'DoLogout' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('guest');
    });

    mockedAuthApi.signupApi.mockResolvedValueOnce({
      id: 'u2',
      name: 'Iman New',
      email: 'new@example.com',
    });
    await user.click(screen.getByRole('button', { name: 'DoSignup' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('Iman New');
    });

    mockedAuthApi.getMeApi.mockResolvedValueOnce({
      id: 'u2',
      name: 'Iman Refreshed',
      email: 'new@example.com',
    });
    await user.click(screen.getByRole('button', { name: 'DoRefresh' }));
    await waitFor(() => {
      expect(screen.getByTestId('user-name')).toHaveTextContent('Iman Refreshed');
    });
  });
});
