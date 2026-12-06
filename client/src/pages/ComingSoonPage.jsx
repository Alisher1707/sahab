import { Hammer } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** Hali qurilmagan bo'limlar uchun vaqtinchalik sahifa (menyu ishlashda davom etadi). */
export default function ComingSoonPage() {
  const { t } = useTranslation();

  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-selection text-text-brand">
        <Hammer size={22} aria-hidden="true" />
      </span>
      <h1 className="m-0 text-[17px] font-semibold text-primary">{t('comingSoon.title')}</h1>
      <span className="max-w-sm text-[13px] text-secondary">{t('comingSoon.subtitle')}</span>
    </div>
  );
}
