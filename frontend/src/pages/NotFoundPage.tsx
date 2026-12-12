import { Link } from 'react-router-dom';

const NotFoundPage = (): React.JSX.Element => (
  <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f7f3ec] px-4 text-center dark:bg-[#191816]">
    <h1 className="font-display text-[72px] font-normal leading-none text-[#805626] dark:text-[#d6b886]">
      404
    </h1>
    <p className="text-[16px] text-[#5e5144] dark:text-[#c3b9a8]">Page not found</p>
    <Link
      to="/"
      className="mt-2 rounded-[8px] bg-[#d9b680] px-4 py-2.5 text-[13px] font-semibold text-[#2b2015] transition hover:bg-[#cca66c] dark:bg-[#d6b886] dark:text-[#241b11]"
    >
      Go to Dashboard
    </Link>
  </main>
);

export default NotFoundPage;
