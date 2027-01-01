import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

const Layout = (): React.JSX.Element => (
  <div className="flex min-h-screen flex-col bg-[#f7f3ec] text-[#2c241b] transition-colors dark:bg-[#191816] dark:text-[#f0e8db]">
    <Navbar />
    <main className="mx-auto w-full max-w-[1280px] flex-1 px-5 pt-[26px] pb-10 sm:px-[60px] sm:pt-[42px]">
      <Outlet />
    </main>
  </div>
);

export default Layout;
