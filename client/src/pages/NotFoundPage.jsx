import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ROUTES } from '@/config/routes';

export default function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="font-display text-6xl font-bold text-primary">404</span>
      <h1 className="m-0 text-[17px] font-semibold text-primary">{t('notFound.title')}</h1>
      <Link
        to={ROUTES.home}
        className="text-[13px] font-medium text-text-brand hover:text-text-brand-heavy"
      >
        {t('notFound.backHome')}
      </Link>
    </main>
  );
}
