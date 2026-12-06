import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useElementWidth } from '@/hooks/useElementWidth';
import { cn } from '@/utils/cn';
import { formatNumber, formatPercent, percentChange } from '@/utils/number';

import { FinanceChart } from './FinanceChart';
import { FINANCE_SERIES, financeMonthLabel } from './financeSeries';

const RANGES = [6, 12];

/** Ikki variantli segment tugma: "6 oy | 12 oy" */
function RangeSwitch({ value, onChange }) {
  const { t } = useTranslation();

  return (
    <div
      role="radiogroup"
      aria-label={t('dashboard.finance.title')}
      className="flex h-6 rounded-lg bg-[var(--sh-seg-track)] p-0"
    >
      {RANGES.map((months) => (
        <button
          key={months}
          type="button"
          role="radio"
          aria-checked={value === months}
          onClick={() => onChange(months)}
          className={cn(
            'rounded-lg px-2 text-[13px] leading-6 transition-colors',
            value === months
              ? 'bg-[var(--sh-seg-on)] font-medium text-primary'
              : 'text-secondary hover:text-primary',
          )}
        >
          {t('dashboard.finance.months', { count: months })}
        </button>
      ))}
    </div>
  );
}

/**
 * "Tushum, xarajat va sof foyda — oy kesimida".
 * Ma'lumoti bo'lmasa umuman ko'rsatilmaydi (prod'dagi kabi).
 */
export function FinancePanel({ data, range, onRangeChange }) {
  const months = data?.months ?? [];
  if (!months.length) return null;
  return <FinancePanelBody months={months} range={range} onRangeChange={onRangeChange} />;
}

function FinancePanelBody({ months, range, onRangeChange }) {
  const { t, i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const [chartRef, chartWidth] = useElementWidth();
  const [hovered, setHovered] = useState(null);
  const [hidden, setHidden] = useState({});

  const activeIndex = hovered ?? months.length - 1;
  const active = months[activeIndex];
  const before = months[activeIndex - 1];

  return (
    <section className="space-y-4 rounded-[20px] glass-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="m-0 text-[17px] leading-6 font-semibold text-primary">
          {t('dashboard.finance.title')}
        </h2>
        <RangeSwitch value={range} onChange={onRangeChange} />
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {FINANCE_SERIES.map((series) => {
          const change = before ? percentChange(active[series.key], before[series.key]) : null;
          // Xarajat kamaysa — yaxshi (yashil)
          const good = series.key === 'expenses' ? change < 0 : change > 0;
          return (
            <button
              key={series.key}
              type="button"
              aria-pressed={!hidden[series.key]}
              onClick={() => setHidden((h) => ({ ...h, [series.key]: !h[series.key] }))}
              className={cn(
                'group rounded-xl border border-line px-3.5 py-3 text-start transition-all duration-200 hover:border-line-hover hover:bg-hover',
                hidden[series.key] && 'opacity-45',
              )}
            >
              <span className="flex items-center gap-2">
                <span
                  className={cn(
                    'inline-block size-2.5 transition-transform duration-200 group-hover:scale-125',
                    series.dot,
                  )}
                  style={{ backgroundColor: series.color }}
                />
                <span className="text-[11px] leading-4 text-secondary">
                  {t(`dashboard.finance.${series.key}`)}
                </span>
                <span className="ms-auto text-[11px] leading-4 text-hint">
                  {financeMonthLabel(active, lng)}
                </span>
              </span>
              <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-[20px] leading-7 font-semibold text-primary tabular-nums">
                  {formatNumber(active[series.key])}
                </span>
                <span
                  className={cn(
                    'text-[12px]',
                    change === null || change === 0
                      ? 'text-hint'
                      : good
                        ? 'text-positive'
                        : 'text-danger',
                  )}
                >
                  {formatPercent(change, lng, { signed: true })}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div ref={chartRef} className="overflow-x-auto" onPointerLeave={() => setHovered(null)}>
        <FinanceChart
          width={chartWidth}
          months={months}
          hidden={hidden}
          activeIndex={activeIndex}
          onHover={setHovered}
        />
      </div>

      <span className="block text-[11px] leading-4 text-hint">{t('dashboard.finance.note')}</span>
    </section>
  );
}
