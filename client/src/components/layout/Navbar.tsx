import { useContext } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { Link } from 'react-router-dom';
import gauwsaLogo from '../../assets/gauwsaLogo.png'
import ThemeToggle from '../ThemeToggle';

interface NavbarProps {
  onMenuToggle: () => void;
  menuOpen: boolean;
}

export default function Navbar({ onMenuToggle, menuOpen }: NavbarProps) {
  const { user, clearStudent } = useContext(AuthContext)!;

  return (
    <nav className="sticky top-0 z-50 flex items-center justify-between border-b border-blue-100 bg-white px-3 py-2 sm:px-6 sm:py-3 shadow-md">
      <div className="flex items-center gap-2 sm:gap-3">
        <Link to="/dashboard" className="flex items-center gap-2 rounded-lg px-1 py-1 transition hover:bg-blue-50">
          <span className="flex h-16 w-16 sm:h-24 sm:w-24 items-center justify-center rounded-full bg-white p-0.5 shadow-sm ring-1 ring-blue-100">
            <img
              src={gauwsaLogo}
              alt="GAUWSA logo"
              className="h-full w-full rounded-full object-contain brightness-110 contrast-110 saturate-110 drop-shadow-[0_2px_3px_rgba(30,64,175,0.25)]"
            />
          </span>
          <span className="hidden text-2xl font-extrabold tracking-wide text-blue-800 sm:inline lg:text-3xl">GAUWSA</span>
        </Link>

        <button
          type="button"
          onClick={onMenuToggle}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="group ml-1 flex items-center gap-2 rounded-xl border border-blue-500/30 bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 px-4 py-2.5 text-sm font-extrabold tracking-widest text-white shadow-lg shadow-blue-500/25 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0"
        >
          <span className="flex flex-col gap-1" aria-hidden="true">
            <span className={`block h-0.5 rounded bg-white transition-all ${menuOpen ? 'w-5 translate-y-[3px] rotate-45' : 'w-5'}`} />
            <span className={`block h-0.5 rounded bg-white transition-all ${menuOpen ? 'opacity-0' : 'w-3'}`} />
            <span className={`block h-0.5 rounded bg-white transition-all ${menuOpen ? 'w-5 -translate-y-[3px] -rotate-45' : 'w-5'}`} />
          </span>
          MENU
        </button>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <ThemeToggle />
        <span className="text-xs sm:text-base text-blue-700 font-semibold truncate max-w-[90px] sm:max-w-none">
          @{user?.username}
        </span>
        <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold tracking-wide text-slate-700">
          {user?.role || 'STUDENT'}
        </span>
        <button
          type="button"
          onClick={clearStudent}
          className="text-sm bg-blue-50 text-blue-700 px-3 py-2 rounded-lg hover:bg-blue-100 transition font-semibold"
        >
          Change Name
        </button>
      </div>
    </nav>
  );
}