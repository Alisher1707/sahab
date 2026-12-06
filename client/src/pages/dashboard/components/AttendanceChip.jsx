import { CircleCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { formatPercent } from '@/utils/number';

import { HeadChip } from './HeadChip';

function Pair({ label, first, second, firstClass, secondClass }) {
  const { i18n } = useTranslation();
  const dash = (value) => formatPercent(value, i18n.resolvedLanguage);

  return (
    <span className="flex items-baseline gap-1 whitespace-nowrap">
      <span className="text-[11px] leading-4 text-secondary">{label}</span>
      <span className={`text-[15px] leading-5 font-semibold tabular-nums ${firstClass}`}>
        {dash(first)}
      </span>
      <span className="mx-0.5 text-[15px] leading-5 text-hint">/</span>
      <span className={`text-[15px] leading-5 font-semibold tabular-nums ${secondClass}`}>
        {dash(second)}
      </span>
    </span>
  );
}

/** Bugungi davomat foizlarda: qilindi / qolgan; kelganlar / kelmaganlar. Ma'lumot yo'q — "—". */
export function AttendanceChip({ to, attendance }) {
  const { t } = useTranslation();

  return (
    <HeadChip to={to} className="gap-x-2">
      <span className="flex items-center gap-1.5">
        <CircleCheck size={16} className="shrink-0 text-positive" aria-hidden="true" />
        <span className="font-semibold whitespace-nowrap">{t('dashboard.attendance.title')}</span>
      </span>
      <span className="flex items-center gap-x-2">
        <Pair
          label={t('dashboard.attendance.done')}
          first={attendance?.done}
          second={attendance?.pending}
          firstClass="text-primary"
          secondClass="text-warning"
        />
        <span className="text-[15px] leading-5 text-hint">·</span>
        <Pair
          label={t('dashboard.attendance.came')}
          first={attendance?.came}
          second={attendance?.missed}
          firstClass="text-positive"
          secondClass="text-danger"
        />
      </span>
    </HeadChip>
  );
}
