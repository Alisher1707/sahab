import { useCallback, useEffect, useMemo, useState } from 'react';

import { storage } from '@/utils/storage';

import { ThemeContext } from './themeContext';

const THEME_KEY = 'theme';
const THEME_COLORS = { dark: '#070b16', light: '#e7edf7' };

function readInitialTheme() {
  const saved = storage.get(THEME_KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'dark';
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(readInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLORS[theme]);
    storage.set(THEME_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, toggleTheme]);

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
