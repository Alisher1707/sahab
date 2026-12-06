import { use } from 'react';

import { ThemeContext } from '@/app/providers/themeContext';

export function useTheme() {
  const context = use(ThemeContext);
  if (!context) {
    throw new Error('useTheme faqat ThemeProvider ichida ishlatiladi');
  }
  return context;
}
