import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/utils/cn';

const LOGOS = {
  dark: '/logo/sahab-white.png',
  light: '/logo/sahab-blue.png',
};

/** Sahab logotipi: tungi rejimda oq, kunduzgi rejimda ko'k. */
export function SahabLogo({ className }) {
  const { theme } = useTheme();

  return (
    <img
      src={LOGOS[theme]}
      alt="Sahab"
      className={cn('relative w-auto self-start object-contain', className)}
    />
  );
}
