import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type AppTheme = 'white' | 'darkblue';

interface ThemeContextType {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
}

const STORAGE_KEY = 'gauwsa_theme';

function readStoredTheme(): AppTheme {
  if (typeof window === 'undefined') return 'white';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'darkblue' ? 'darkblue' : 'white';
  } catch {
    return 'white';
  }
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<AppTheme>(() => readStoredTheme());

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'darkblue') {
      root.setAttribute('data-theme', 'darkblue');
    } else {
      root.removeAttribute('data-theme');
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const setTheme = (nextTheme: AppTheme) => {
    setThemeState(nextTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextType {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return ctx;
}
