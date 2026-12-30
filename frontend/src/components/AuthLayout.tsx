import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import noteBrandDark from '../assets/figma/note-brand-dark.svg';
import noteBrandLight from '../assets/figma/note-brand-light.svg';
import { useTheme } from '../hooks/useTheme';
import ThemeToggle from './ThemeToggle';

const AuthLayout = ({ children }: { children: ReactNode }): React.JSX.Element => {
  const { theme } = useTheme();

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f3ec] text-[#2c241b] transition-colors dark:bg-[#191816] dark:text-[#f0e8db]">
      <header className="border-b border-[#e6dcd0] bg-[#fffcf7] dark:border-[#373229] dark:bg-[#1d1b18]">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 sm:px-[60px]">
          <Link to="/" className="flex items-center gap-[9px]">
            <span className="flex items-center justify-center rounded-[8px] bg-[#d9b680] p-[5px] dark:bg-[#d6b886]">
              <img
                src={theme === 'dark' ? noteBrandDark : noteBrandLight}
                alt=""
                width={17}
                height={17}
                className="block h-[17px] w-[17px]"
              />
            </span>
            <span className="text-[17px] font-semibold leading-[24px]">Notes</span>
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-1 justify-center px-5 py-12 sm:items-center sm:px-4">
        <div className="flex w-full max-w-[426px] flex-col gap-5 sm:rounded-[18px] sm:border sm:border-[#d9ccbb] sm:bg-[#fffdf9] sm:px-[34px] sm:py-8 sm:shadow-[0px_12px_38px_0px_rgba(9,8,6,0.09)] sm:dark:border-[#413a30] sm:dark:bg-[#22201d]">
          {children}
        </div>
      </main>
    </div>
  );
};

export default AuthLayout;
