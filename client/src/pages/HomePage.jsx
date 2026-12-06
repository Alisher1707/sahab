import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/Button';
import { ROUTES } from '@/config/routes';
import { authService } from '@/services/auth.service';

/** Vaqtinchalik sahifa: login ishlayotganini ko'rsatadi. Dashboard qurilganda o'chiriladi. */
export default function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const handleLogout = () => {
    authService.logout();
    navigate(ROUTES.auth.login, { replace: true });
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-display text-[32px] leading-[1.15] font-bold tracking-[-0.01em] text-primary">
          {t('home.title')}
        </h1>
        <span className="text-[15px] leading-5 text-secondary">{t('home.subtitle')}</span>
      </div>
      <Button startIcon={<LogOut size={16} aria-hidden="true" />} onClick={handleLogout}>
        {t('home.logout')}
      </Button>
    </main>
  );
}
