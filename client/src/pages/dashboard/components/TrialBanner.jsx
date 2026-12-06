import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/Button';

/** Sinov muddati haqida ogohlantirish va "Tarif tanlash" tugmasi. */
export function TrialBanner({ daysLeft, tariffsPath }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  if (daysLeft === null || daysLeft === undefined) return null;

  return (
    <div
      role="status"
      className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-info-light px-4 py-2"
    >
      <span className="text-[13px] leading-[18px] text-primary">
        {t('dashboard.trial', { count: daysLeft })}
      </span>
      <Button variant="outlined-action" size="m" onClick={() => navigate(tariffsPath)}>
        {t('dashboard.chooseTariff')}
      </Button>
    </div>
  );
}
