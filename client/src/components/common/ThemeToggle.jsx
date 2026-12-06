import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { useTheme } from '@/hooks/useTheme';

export function ThemeToggle() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? t('header.themeToLight') : t('header.themeToDark');

  return (
    <Button iconOnly aria-label={label} title={label} onClick={toggleTheme}>
      {isDark ? (
        <Sun size={16} className="text-text-brand" />
      ) : (
        <Moon size={16} className="text-primary" />
      )}
    </Button>
  );
}
