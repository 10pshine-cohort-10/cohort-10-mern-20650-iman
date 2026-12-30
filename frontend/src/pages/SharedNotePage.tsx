import { Link, useParams } from 'react-router-dom';
import noteAuthIcon from '../assets/figma/note-auth.svg';
import ThemeToggle from '../components/ThemeToggle';

const SharedNotePage = (): React.JSX.Element => {
  const { token } = useParams<{ token: string }>();

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-[#f7f3ec] px-4 py-12 transition-colors dark:bg-[#171614]">
      <div className="absolute top-6 right-6">
        <ThemeToggle className="h-[38px] w-[38px] rounded-[9px]" />
      </div>
      <div className="w-full max-w-md rounded-[18px] border border-[#d9ccbb] bg-[#fffdf9] p-8 text-center shadow-[0px_12px_38px_0px_rgba(9,8,6,0.09)] dark:border-[#413a30] dark:bg-[#22201d]">
        <span className="mx-auto inline-flex items-center justify-center rounded-[8px] bg-[#d9b680] p-2 dark:bg-[#d6b886]">
          <img src={noteAuthIcon} alt="" width={20} height={20} className="block h-5 w-5" />
        </span>
        <h1 className="font-display mt-4 text-[32px] font-normal text-[#2c241b] dark:text-[#f0e8db]">
          Shared Note
        </h1>
        <p className="mt-2 font-mono text-xs text-[#805626] dark:text-[#d6b886]">Token: {token}</p>
        <p className="mt-2 text-[13px] text-[#5e5144] dark:text-[#c3b9a8]">
          Read-only public note view coming in T18.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="text-[13px] font-semibold text-[#805626] hover:underline dark:text-[#d6b886]"
          >
            ← Go to Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
};

export default SharedNotePage;
