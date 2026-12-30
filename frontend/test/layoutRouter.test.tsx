import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { Editor } from '@tiptap/react';
import App from '../src/App';
import EditorToolbar from '../src/components/EditorToolbar';
import Layout from '../src/components/Layout';
import Navbar from '../src/components/Navbar';
import { AuthContext } from '../src/context/authContextDef';
import { ThemeProvider } from '../src/context/ThemeContext';
import { useAuth } from '../src/hooks/useAuth';
import { useTheme } from '../src/hooks/useTheme';
import * as authApi from '../src/api/authApi';

jest.mock('../src/api/authApi');
const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;

describe('Navbar, Layout, ThemeContext, Hooks & App', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('Navbar renders links, toggles theme, opens mobile menu, and logs out', async () => {
    const user = userEvent.setup();
    const logoutMock = jest.fn().mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <AuthContext.Provider
            value={{
              user: { id: 'u1', name: 'Iman', email: 'iman@example.com' },
              loading: false,
              login: jest.fn(),
              signup: jest.fn(),
              logout: logoutMock,
              refreshUser: jest.fn(),
            }}
          >
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<div>Outlet Body</div>} />
              </Route>
              <Route path="/login" element={<div>Login Page</div>} />
            </Routes>
          </AuthContext.Provider>
        </ThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Outlet Body')).toBeInTheDocument();
    expect(screen.getByText('Iman')).toBeInTheDocument();

    const themeButtons = screen.getAllByRole('button', { name: /switch to dark theme/i });
    await user.click(themeButtons[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('notes_app_theme')).toBe('dark');

    const menuToggle = screen.getByRole('button', { name: /open menu/i });
    await user.click(menuToggle);
    expect(screen.getAllByRole('button', { name: /close menu/i }).length).toBeGreaterThanOrEqual(1);

    const logoutButtons = screen.getAllByRole('button', { name: /logout/i });
    await user.click(logoutButtons[0]);
    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalled();
      expect(screen.getByText('Login Page')).toBeInTheDocument();
    });
  });

  it('Navbar renders guest links when user is null', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthContext.Provider
            value={{
              user: null,
              loading: false,
              login: jest.fn(),
              signup: jest.fn(),
              logout: jest.fn(),
              refreshUser: jest.fn(),
            }}
          >
            <Navbar />
          </AuthContext.Provider>
        </ThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /notes/i })).toBeInTheDocument();
  });

  it('EditorToolbar returns null when editor is null and triggers formatting commands', async () => {
    const user = userEvent.setup();
    const { container } = render(<EditorToolbar editor={null} />);
    expect(container.firstChild).toBeNull();

    const runSpy = jest.fn(() => true);
    const chainObj = {
      toggleBold: () => ({ run: runSpy }),
      toggleItalic: () => ({ run: runSpy }),
      toggleUnderline: () => ({ run: runSpy }),
      toggleHeading: () => ({ run: runSpy }),
      toggleBulletList: () => ({ run: runSpy }),
      toggleOrderedList: () => ({ run: runSpy }),
      toggleCode: () => ({ run: runSpy }),
      toggleCodeBlock: () => ({ run: runSpy }),
      undo: () => ({ run: runSpy }),
      redo: () => ({ run: runSpy }),
    };

    const canSpy = jest.fn(() => true);
    const fakeEditor = {
      isActive: () => false,
      can: () => ({
        chain: () => ({
          focus: () => ({
            undo: () => ({ run: canSpy }),
            redo: () => ({ run: canSpy }),
          }),
        }),
      }),
      chain: () => ({ focus: () => chainObj }),
    } as unknown as Editor;

    render(<EditorToolbar editor={fakeEditor} />);
    await user.click(screen.getByTitle('Bold'));
    await user.click(screen.getByTitle('Italic'));
    await user.click(screen.getByTitle('Underline'));
    await user.click(screen.getByTitle('Heading 1'));
    await user.click(screen.getByTitle('Heading 2'));
    await user.click(screen.getByTitle('Bullet list'));
    await user.click(screen.getByTitle('Ordered list'));
    await user.click(screen.getByTitle('Inline code'));
    await user.click(screen.getByTitle('Code block'));
    await user.click(screen.getByTitle('Undo'));
    await user.click(screen.getByTitle('Redo'));
    expect(runSpy).toHaveBeenCalledTimes(11);
  });

  it('useAuth and useTheme throw outside providers', () => {
    const BadAuth = () => {
      useAuth();
      return null;
    };
    const BadTheme = () => {
      useTheme();
      return null;
    };

    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<BadAuth />)).toThrow('useAuth must be used within an AuthProvider');
    expect(() => render(<BadTheme />)).toThrow('useTheme must be used within a ThemeProvider');
    spy.mockRestore();
  });

  it('App renders router inside ThemeProvider and AuthProvider', async () => {
    mockedAuthApi.getMeApi.mockRejectedValueOnce(new Error('No session'));
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /sign in to notes/i })).toBeInTheDocument();
    });
  });
});
