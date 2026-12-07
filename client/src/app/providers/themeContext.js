import { createContext } from 'react';

/** { theme: 'dark' | 'light', preference: 'dark' | 'light' | 'system', setTheme, toggleTheme } */
export const ThemeContext = createContext(null);
