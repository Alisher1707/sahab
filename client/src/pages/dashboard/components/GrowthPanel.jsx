import { useTranslation } from 'react-i18next';

import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { formatDateDash } from '@/utils/date';
import { formatNumber, percentChange } from '@/utils/number';

import { GrowthChart } from './GrowthChart';

const formatPercent = (value) =>
  value === null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(1).replace('.0', '')}%`;

/** "Faol talabalarning o'sishi": katta raqam, o'zgarish foizi va 6 oylik grafik. */
export function GrowthPanel({ range, onRangeChange, data }) {
  const { t } = useTranslation();
  const change = data ? percentChange(data.end, data.start) : null;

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
              {formatNumber(data?.end ?? 0)}
            </span>
            <span
              className={
                change === null ? 'text-secondary' : change >= 0 ? 'text-positive' : 'text-danger'
              }
            >
              {formatPercent(change)}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[13px] text-secondary">
            <span className="tabular-nums">
              {formatNumber(data?.start ?? 0)} → {formatNumber(data?.end ?? 0)}
            </span>
            <span className="text-hint">·</span>
            <span className="font-medium tabular-nums">
              {t('dashboard.growth.students', { count: data?.students ?? 0 })}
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
