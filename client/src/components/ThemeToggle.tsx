import { useTheme } from '../context/ThemeContext';

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDarkBlue = theme === 'darkblue';

  return (
    <div
      role="group"
      aria-label="Appearance theme"
      className={`inline-flex items-center gap-1 rounded-xl p-1 border transition-colors ${
        isDarkBlue
          ? 'bg-[#081633] border-blue-800/70 shadow-inner'
          : 'bg-slate-100 border-slate-200/80 shadow-inner'
      }`}
    >
      <button
        type="button"
        onClick={() => setTheme('white')}
        aria-pressed={!isDarkBlue}
        title="White appearance"
        className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold transition-all duration-200 cursor-pointer ${
          !isDarkBlue
            ? 'bg-white text-slate-800 shadow-sm ring-1 ring-slate-200/80'
            : 'text-slate-300 hover:text-white hover:bg-white/5'
        }`}
      >
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 rounded-full bg-white border border-slate-300 shadow-xs shrink-0"
        />
        <span className="hidden sm:inline">White</span>
      </button>

      <button
        type="button"
        onClick={() => setTheme('darkblue')}
        aria-pressed={isDarkBlue}
        title="Dark Blue appearance"
        className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold transition-all duration-200 cursor-pointer ${
          isDarkBlue
            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm ring-1 ring-cyan-400/40'
            : 'text-slate-600 hover:text-blue-800 hover:bg-white/60'
        }`}
      >
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 rounded-full bg-[#0a2463] border border-blue-400/60 shadow-xs shrink-0"
        />
        <span className="hidden sm:inline">Dark Blue</span>
      </button>
    </div>
  );
}
