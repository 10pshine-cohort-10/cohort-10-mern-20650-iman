import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import gridIcon from '../assets/figma/grid-icon.svg';
import logoutIcon from '../assets/figma/logout-icon.svg';
import noteBrandDark from '../assets/figma/note-brand-dark.svg';
import noteBrandLight from '../assets/figma/note-brand-light.svg';
import profileNavIcon from '../assets/figma/profile-nav.svg';
import trashNavIcon from '../assets/figma/trash-nav.svg';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { ApiError } from '../types/api';
import ThemeToggle from './ThemeToggle';

interface NavItem {
  label: string;
  to: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/', icon: gridIcon },
  { label: 'Trash', to: '/trash', icon: trashNavIcon },
  { label: 'Profile', to: '/profile', icon: profileNavIcon },
];

const Navbar = (): React.JSX.Element => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const navigate = useNavigate();

  const isDark = theme === 'dark';
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  // While the drawer is open, keyboard focus stays inside it and Escape closes it;
  // on close, focus goes back to the menu button
  useEffect(() => {
    if (!menuOpen) return;
    const menuButton = menuButtonRef.current;
    // The drawer is hidden from the sm breakpoint up, so close it there instead of
    // trapping focus in something the user cannot see
    const desktop = window.matchMedia('(min-width: 40rem)');
    const closeOnDesktop = (): void => {
      if (desktop.matches) setMenuOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    const focusable = (): HTMLElement[] =>
      Array.from(
        drawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [],
      );
    focusable()[0]?.focus();

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      const inside = drawerRef.current?.contains(active) ?? false;
      if (event.shiftKey && (active === first || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !inside)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      desktop.removeEventListener('change', closeOnDesktop);
      document.removeEventListener('keydown', onKeyDown);
      menuButton?.focus();
    };
  }, [menuOpen]);

  const handleLogout = async (): Promise<void> => {
    setMenuOpen(false);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (err: unknown) {
      window.alert(
        err instanceof ApiError && err.code === 'SESSION_CHANGED'
          ? 'Another tab signed in again, and that session is now shown. Sign out again to end it.'
          : 'Could not sign out. Check your connection and try again.',
      );
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
    [
      'rounded-[8px] px-[13px] py-[8px] text-[13px] font-semibold leading-[19px] transition-colors',
      isActive
        ? 'bg-[#f1e4d3] text-[#805626] dark:bg-[#352b20] dark:text-[#d6b886]'
        : 'text-[#5e5144] hover:bg-[#f1ebe1] hover:text-[#2c241b] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620] dark:hover:text-[#f0e8db]',
    ].join(' ');

  return (
    <header className="sticky top-0 z-40 border-b border-[#e6dcd0] bg-[#fffcf7] transition-colors dark:border-[#373229] dark:bg-[#1d1b18]">
      <nav className="mx-auto flex h-16 max-w-[1280px] items-center gap-3 px-5 sm:h-[72px] sm:gap-[25px] sm:px-[60px]">
        <Link to="/" className="flex shrink-0 items-center gap-[9px]">
          <span className="flex items-center justify-center rounded-[8px] bg-[#d9b680] p-[6px] dark:bg-[#d6b886]">
            <img
              src={isDark ? noteBrandDark : noteBrandLight}
              alt=""
              width={19}
              height={19}
              className="block h-[19px] w-[19px]"
            />
          </span>
          <span className="text-[21px] font-semibold leading-[28px] text-[#2c241b] dark:text-[#f0e8db]">
            Notes
          </span>
        </Link>

        <ul className="hidden flex-1 items-center gap-1 sm:flex">
          {user &&
            NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} end={item.to === '/'} className={navLinkClass}>
                  {item.label}
                </NavLink>
              </li>
            ))}
        </ul>

        <div className="hidden items-center gap-3 sm:flex">
          <ThemeToggle />
          {user ? (
            <>
              <Link
                to="/profile"
                className="text-[13px] font-medium leading-[19px] text-[#2c241b] hover:text-[#805626] dark:text-[#f0e8db] dark:hover:text-[#d6b886]"
              >
                {user.name}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="cursor-pointer rounded-[8px] border border-[#d9ccbb] px-3 py-2 text-[13px] font-semibold leading-[19px] text-[#5e5144] transition-colors hover:bg-[#f1ebe1] dark:border-[#413a30] dark:text-[#c3b9a8] dark:hover:bg-[#2a2620]"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="px-2 py-2 text-[13px] font-semibold leading-[19px] text-[#5e5144] transition-colors hover:text-[#2c241b] dark:text-[#c3b9a8] dark:hover:text-[#f0e8db]"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="rounded-[8px] bg-[#d9b680] px-3 py-2 text-[13px] font-semibold leading-[19px] text-[#2b2015] transition-colors hover:opacity-90 dark:bg-[#d6b886] dark:text-[#241b11]"
              >
                Sign up
              </Link>
            </>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2 sm:hidden">
          <ThemeToggle className="min-h-[44px] min-w-[44px]" />
          <button
            ref={menuButtonRef}
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[8px] border border-[#d9ccbb] p-[9px] text-[#2c241b] dark:border-[#413a30] dark:text-[#f0e8db]"
          >
            <svg
              width={18}
              height={18}
              viewBox="0 0 18 18"
              fill="none"
              aria-hidden="true"
              className="block h-[18px] w-[18px]"
            >
              <path
                d="M3 4.5H15M3 9H15M3 13.5H15"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div className="fixed inset-0 z-50 sm:hidden">
          <button
            type="button"
            aria-label="Close navigation drawer"
            tabIndex={-1}
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-[#100f0c]/45"
          />
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute top-0 right-0 flex h-full w-[310px] flex-col gap-[18px] overflow-y-auto border-l border-[#e6dcd0] bg-[#fffcf7] px-5 py-[22px] dark:border-[#373229] dark:bg-[#22201d]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[20px] font-semibold leading-[29px] text-[#2c241b] dark:text-[#f0e8db]">
                Menu
              </span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
                className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[8px] border border-[#d9ccbb] p-[9px] text-[#2c241b] dark:border-[#413a30] dark:text-[#f0e8db]"
              >
                <svg
                  width={18}
                  height={18}
                  viewBox="0 0 18 18"
                  fill="none"
                  aria-hidden="true"
                  className="block h-[18px] w-[18px]"
                >
                  <path
                    d="M4.5 4.5L13.5 13.5M13.5 4.5L4.5 13.5"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>

            <div className="h-px w-full bg-[#e6dcd0] dark:bg-[#373229]" />

            {user && (
              <ul className="flex flex-col gap-1.5">
                {NAV_ITEMS.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMenuOpen(false)}
                      className={({ isActive }) =>
                        [
                          'flex items-center gap-2.5 rounded-[8px] p-3 text-[14px] font-semibold leading-[20px] transition-colors',
                          isActive
                            ? 'bg-[#f1e4d3] text-[#805626] dark:bg-[#352b20] dark:text-[#d6b886]'
                            : 'text-[#2c241b] hover:bg-[#f1ebe1] dark:text-[#f0e8db] dark:hover:bg-[#2a2620]',
                        ].join(' ')
                      }
                    >
                      <img
                        src={item.icon}
                        alt=""
                        width={19}
                        height={19}
                        className="block h-[19px] w-[19px] invert dark:invert-0"
                      />
                      <span>{item.label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            )}

            <div className="h-px w-full bg-[#e6dcd0] dark:bg-[#373229]" />

            <div className="flex flex-col gap-2.5">
              {user ? (
                <>
                  <span className="text-[10px] font-semibold uppercase leading-[14px] tracking-wider text-[#6b5b4b] dark:text-[#aa9f8e]">
                    Signed in as
                  </span>
                  <span className="text-[15px] font-semibold leading-[21px] text-[#2c241b] dark:text-[#f0e8db]">
                    {user.name}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex w-fit cursor-pointer items-center gap-[7px] rounded-[8px] border border-[#d9ccbb] px-3 py-[9px] text-[13px] font-semibold leading-[19px] text-[#5e5144] dark:border-[#413a30] dark:text-[#c3b9a8]"
                  >
                    <img
                      src={logoutIcon}
                      alt=""
                      width={16}
                      height={16}
                      className="block h-[16px] w-[16px] invert dark:invert-0"
                    />
                    <span>Logout</span>
                  </button>
                </>
              ) : (
                <div className="flex flex-col gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-[8px] border border-[#d9ccbb] px-3 py-2 text-center text-[13px] font-semibold text-[#5e5144] dark:border-[#413a30] dark:text-[#c3b9a8]"
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-[8px] bg-[#d9b680] px-3 py-2 text-center text-[13px] font-semibold text-[#2b2015] dark:bg-[#d6b886] dark:text-[#241b11]"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
};

export default Navbar;
