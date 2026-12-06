import { useTranslation } from 'react-i18next';

import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { cn } from '@/utils/cn';
import { formatDateDash } from '@/utils/date';
import { formatNumber, formatPercent, percentChange } from '@/utils/number';

import { GrowthChart } from './GrowthChart';

const toneOf = (value) => {
  if (!value) return 'text-secondary';
  return value > 0 ? 'text-positive' : 'text-danger';
};

/**
 * "Faol talabalarning o'sishi": davr oxiridagi son, o'zgarish foizi,
 * boshi → oxiri, farq (+N ta o'quvchi) va 6 oylik grafik.
 */
export function GrowthPanel({ range, onRangeChange, data }) {
  const { t, i18n } = useTranslation();
  const start = data?.start ?? 0;
  const end = data?.end ?? 0;
  const diff = end - start;
  const change = percentChange(end, start);

  return (
    <section className="space-y-4 rounded-[20px] glass-card px-5 py-[18px]">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="m-0 text-[15px] leading-[18px] font-[650] tracking-[-0.01em] text-primary">
            {t('dashboard.growth.title')}
          </h2>
          <span className="text-[12.5px] text-secondary tabular-nums">
            {formatDateDash(range.from)} — {formatDateDash(range.to)}
          </span>
        </div>
        <DateRangePicker value={range} onChange={onRangeChange} />
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[42px] leading-[46px] font-bold tracking-[-0.02em] text-primary tabular-nums">
              {formatNumber(end)}
            </span>
            <span className={change === null ? 'text-secondary' : toneOf(change)}>
              {formatPercent(change, i18n.resolvedLanguage, { signed: true })}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-secondary">
            <span className="tabular-nums">
              {formatNumber(start)} → {formatNumber(end)}
            </span>
            <span className="text-hint">·</span>
            <span className={cn('font-medium tabular-nums', toneOf(diff))}>
              {t('dashboard.growth.students', {
                count: `${diff > 0 ? '+' : ''}${formatNumber(diff)}`,
              })}
            </span>
          </div>
        </div>
        <div className="w-full max-w-[380px] min-w-[220px] flex-1">
          <GrowthChart months={data?.months} />
        </div>
      </div>
    </section>
  );
}
