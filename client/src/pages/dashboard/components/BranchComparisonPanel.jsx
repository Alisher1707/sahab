import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { cn } from '@/utils/cn';
import { formatDayMonth, previousMonthRange } from '@/utils/date';
import { formatNumber, formatPercent, percentChange } from '@/utils/number';

/** O'zgarish: summa foizi va ostida soni foizi. Qarzda kamayish — yaxshi. */
function Change({ current, previous, lowerIsBetter }) {
  const { i18n } = useTranslation();
  const amount = percentChange(current.amount, previous.amount);
  const count = percentChange(current.count, previous.count);
  const tone = (value) => {
    if (value === null || value === 0) return 'text-secondary';
    const good = lowerIsBetter ? value < 0 : value > 0;
    return good ? 'text-positive' : 'text-danger';
  };
  const format = (value) => formatPercent(value, i18n.resolvedLanguage, { signed: true });

  return (
    <div className="flex flex-col items-start gap-0.5">
      <span className={tone(amount)}>{format(amount)}</span>
      <span className={cn('px-1.5 text-[11px]', count === null ? 'text-hint' : tone(count))}>
        {format(count)}
      </span>
    </div>
  );
}

function ValueCell({ value, countLabel, strong }) {
  return (
    <div className="flex flex-col">
      <span
        className={cn(
          'whitespace-nowrap tabular-nums',
          strong
            ? 'text-[13px] leading-[18px] font-semibold'
            : 'text-[15px] leading-5 text-secondary',
        )}
      >
        {formatNumber(value.amount)}
      </span>
      <span className="text-[11px] leading-4 whitespace-nowrap text-hint tabular-nums">
        {countLabel}
      </span>
    </div>
  );
}

function HeadLabel({ title, hint }) {
  return (
    <div className="flex flex-col">
      <span className="text-[15px] leading-5 whitespace-nowrap text-secondary">{title}</span>
      <span className="text-[11px] leading-4 whitespace-nowrap text-hint">{hint}</span>
    </div>
  );
}

/**
 * Joriy davr va o'tgan oyning mos davri solishtirmasi.
 * - Bitta filial: ustunlar — Joriy / O'tgan oy / O'zgarish, qator — filial.
 * - Barcha filiallar (`total` bor): ustunlar — Umumiy + har bir filial, qatorlar — Joriy / O'tgan oy / O'zgarish.
 * `kind`: 'income' (tushum) | 'debt' (qarzdorlik — kamaysa yaxshi).
 */
export function BranchComparisonPanel({ kind, range, onRangeChange, rows = [], total }) {
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  const base = `dashboard.${kind}`;
  const previous = previousMonthRange(range);
  const lowerIsBetter = kind === 'debt';
  const countLabel = (count) => t(`${base}.count`, { count });

  const periods = {
    current: {
      title: t(`${base}.current`),
      hint: `${formatDayMonth(range.from)}–${formatDayMonth(range.to)}`,
    },
    previous: {
      title: t(`${base}.previous`),
      hint: `${formatDayMonth(previous.from)}–${formatDayMonth(previous.to)}`,
    },
    change: { title: t(`${base}.change`), hint: t(`${base}.changeHint`) },
  };

  const singleTable = (
    <table className="w-full table-fixed text-start">
      <thead>
        <tr className="border-b border-line">
          <th className="py-2 pe-4" />
          {Object.values(periods).map((period) => (
            <th key={period.title} className="px-4 py-2 text-start font-normal">
              <HeadLabel {...period} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.branchId}>
            <td className="py-2.5 pe-4 align-top">
              <span className="text-[15px] leading-5 break-words text-secondary">
                {row.branchName}
              </span>
            </td>
            <td className="px-4 py-2.5 align-top">
              <ValueCell value={row.current} countLabel={countLabel(row.current.count)} strong />
            </td>
            <td className="px-4 py-2.5 align-top">
              <ValueCell value={row.previous} countLabel={countLabel(row.previous.count)} />
            </td>
            <td className="px-4 py-2.5 align-top">
              <Change current={row.current} previous={row.previous} lowerIsBetter={lowerIsBetter} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  const columns = total ? [{ key: 'total', name: t('branch.total'), ...total }, ...rows] : [];
  const stickyCell = 'sticky start-0 z-10';

  const allTable = (
    <table className="w-full min-w-max text-start">
      <thead>
        <tr className="border-b border-line">
          <th className={cn(stickyCell, 'py-2 pe-4')} />
          {columns.map((column) => (
            <th key={column.key ?? column.branchId} className="px-4 py-2 text-center">
              <span className="text-[11px] leading-4 font-semibold whitespace-nowrap text-secondary">
                {column.name ?? column.branchName}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {['current', 'previous', 'change'].map((period) => (
          <tr key={period} className="border-b border-line last:border-b-0">
            <td className={cn(stickyCell, 'py-2.5 pe-4')}>
              <HeadLabel {...periods[period]} />
            </td>
            {columns.map((column) => (
              <td key={column.key ?? column.branchId} className="px-4 py-2.5 align-top">
                {period === 'change' ? (
                  <Change
                    current={column.current}
                    previous={column.previous}
                    lowerIsBetter={lowerIsBetter}
                  />
                ) : (
                  <ValueCell
                    value={column[period]}
                    countLabel={countLabel(column[period].count)}
                    strong={period === 'current'}
                  />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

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
          <div className="thin-scrollbar overflow-x-auto">{total ? allTable : singleTable}</div>
          <span className="mt-2 block text-[11px] leading-4 text-hint">{t(`${base}.note`)}</span>
        </div>
      )}
    </section>
  );
}
