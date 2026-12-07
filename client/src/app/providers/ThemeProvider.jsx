import { useCallback, useEffect, useMemo, useState } from 'react';

import { storage } from '@/utils/storage';

import { ThemeContext } from './themeContext';

const THEME_KEY = 'theme';
const THEME_COLORS = { dark: '#070b16', light: '#e7edf7' };
const PREFERENCES = ['light', 'dark', 'system'];
const DARK_QUERY = '(prefers-color-scheme: dark)';

function readInitialPreference() {
  const saved = storage.get(THEME_KEY);
  return PREFERENCES.includes(saved) ? saved : 'dark';
}

const systemTheme = () => (window.matchMedia?.(DARK_QUERY).matches === false ? 'light' : 'dark');

/**
 * Mavzu: foydalanuvchi tanlovi (`preference`: light | dark | system) va
 * amaldagi mavzu (`theme`: light | dark). "Tizim" tanlansa — OS sozlamasiga ergashadi.
 */
export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(readInitialPreference);
  const [system, setSystem] = useState(systemTheme);
  const theme = preference === 'system' ? system : preference;

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const query = window.matchMedia(DARK_QUERY);
    const handleChange = () => setSystem(query.matches ? 'dark' : 'light');
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', THEME_COLORS[theme]);
  }, [theme]);

  useEffect(() => {
    storage.set(THEME_KEY, preference);
  }, [preference]);

  const setTheme = useCallback((value) => {
    if (PREFERENCES.includes(value)) setPreference(value);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(theme === 'dark' ? 'light' : 'dark');
  }, [theme]);

  const value = useMemo(
    () => ({ theme, preference, setTheme, toggleTheme }),
    [theme, preference, setTheme, toggleTheme],
  );

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
