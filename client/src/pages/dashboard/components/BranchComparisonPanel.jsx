import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { cn } from '@/utils/cn';
import { formatDayMonth, previousMonthRange } from '@/utils/date';
import { formatNumber, percentChange } from '@/utils/number';

function Change({ current, previous, lowerIsBetter }) {
  const amount = percentChange(current.amount, previous.amount);
  const count = percentChange(current.count, previous.count);
  const tone = (value) => {
    if (value === null || value === 0) return 'text-secondary';
    const good = lowerIsBetter ? value < 0 : value > 0;
    return good ? 'text-positive' : 'text-danger';
  };
  const format = (value) =>
    value === null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(1).replace('.0', '')}%`;

  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className={tone(amount)}>{format(amount)}</span>
      <span className={cn('px-1.5 text-[11px]', count === null ? 'text-hint' : tone(count))}>
        {format(count)}
      </span>
    </div>
  );
}

/**
 * Filiallar kesimida joriy davr va o'tgan oyning mos davri solishtirmasi.
 * `kind`: 'income' (tushum) | 'debt' (qarzdorlik — kamaysa yaxshi).
 */
export function BranchComparisonPanel({ kind, range, onRangeChange, rows }) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const base = `dashboard.${kind}`;
  const previous = previousMonthRange(range);

  const columns = [
    {
      title: t(`${base}.current`),
      hint: `${formatDayMonth(range.from)}–${formatDayMonth(range.to)}`,
    },
    {
      title: t(`${base}.previous`),
      hint: `${formatDayMonth(previous.from)}–${formatDayMonth(previous.to)}`,
    },
    { title: t(`${base}.change`), hint: t(`${base}.changeHint`) },
  ];

  return (
    <section className="space-y-4 rounded-[20px] glass-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-[15px] leading-[18px] font-[650] tracking-[-0.01em] text-primary">
          {t(`${base}.title`)}
        </h2>
        <div className="ms-auto flex items-center gap-2">
          <DateRangePicker value={range} onChange={onRangeChange} />
          <Button
            variant="flat"
            size="s"
            iconOnly
            aria-expanded={!collapsed}
            aria-label={collapsed ? t('dashboard.expand') : t('dashboard.collapse')}
            onClick={() => setCollapsed((value) => !value)}
          >
            <ChevronDown
              size={16}
              className={cn('transition-transform duration-200', collapsed && '-rotate-90')}
            />
          </Button>
        </div>
      </div>

      {!collapsed && (
        <div>
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-start">
              <thead>
                <tr className="border-b border-line">
                  <th className="py-2 pe-4" />
                  {columns.map((column) => (
                    <th key={column.title} className="px-4 py-2 text-start font-normal">
                      <div className="flex flex-col">
                        <span className="text-[15px] leading-5 whitespace-nowrap text-secondary">
                          {column.title}
                        </span>
                        <span className="text-[11px] leading-4 whitespace-nowrap text-hint">
                          {column.hint}
                        </span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows?.map((row) => (
                  <tr key={row.branchId}>
                    <td className="py-2.5 pe-4 align-top">
                      <span className="text-[15px] leading-5 break-words text-secondary">
                        {row.branchName}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <div className="flex flex-col">
                        <span className="text-[13px] leading-[18px] font-semibold whitespace-nowrap tabular-nums">
                          {formatNumber(row.current.amount)}
                        </span>
                        <span className="text-[11px] leading-4 whitespace-nowrap text-hint tabular-nums">
                          {t(`${base}.count`, { count: row.current.count })}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <div className="flex flex-col">
                        <span className="text-[15px] leading-5 whitespace-nowrap text-secondary tabular-nums">
                          {formatNumber(row.previous.amount)}
                        </span>
                        <span className="text-[11px] leading-4 whitespace-nowrap text-hint tabular-nums">
                          {t(`${base}.count`, { count: row.previous.count })}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 align-top">
                      <Change
                        current={row.current}
                        previous={row.previous}
                        lowerIsBetter={kind === 'debt'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <span className="mt-2 block text-[11px] leading-4 text-hint">{t(`${base}.note`)}</span>
        </div>
      )}
    </section>
  );
}
