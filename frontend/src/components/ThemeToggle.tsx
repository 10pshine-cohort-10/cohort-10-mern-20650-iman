import moonIcon from '../assets/figma/moon-icon.svg';
import sunIcon from '../assets/figma/sun-icon.svg';
import { useTheme } from '../hooks/useTheme';

interface ThemeToggleProps {
  className?: string;
}

const ThemeToggle = ({ className = '' }: ThemeToggleProps): React.JSX.Element => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={[
        'inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[8px] border border-[#d9ccbb] bg-[#fffcf7] transition-colors hover:bg-[#f1ebe1] dark:border-[#413a30] dark:bg-[#1d1b18] dark:hover:bg-[#2a2620]',
        className,
      ].join(' ')}
    >
      <img
        src={isDark ? sunIcon : moonIcon}
        alt=""
        width={18}
        height={18}
        className="block h-[18px] w-[18px]"
      />
    </button>
  );
};

export default ThemeToggle;
