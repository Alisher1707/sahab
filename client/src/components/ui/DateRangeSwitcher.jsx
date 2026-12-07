import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from './Button';
import { DateRangePicker } from './DateRangePicker';

const monthStart = (date) => new Date(date.getFullYear(), date.getMonth(), 1);
const monthEnd = (date) => new Date(date.getFullYear(), date.getMonth() + 1, 0);

/** Sanani `delta` oyga siljitish (oy oxiri qisqa bo'lsa — oxirgi kuni) */
const shiftMonths = (date, delta) => {
  const target = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  return new Date(
    target.getFullYear(),
    target.getMonth(),
    Math.min(date.getDate(), monthEnd(target).getDate()),
  );
};

const sameMonth = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

/**
 * Prod `zM`: ‹ [01-12-2026 — 07-12-2026] › — o'qlar oraliqni bir oyga siljitadi.
 * Oraliq bitta oy ichida bo'lsa, qo'shni oyning to'liq oralig'i tanlanadi.
 */
export function DateRangeSwitcher({ value, onChange, size = 'm', className }) {
  const { t } = useTranslation('common');

  const step = (delta) => {
    const { from, to } = value;
    if (sameMonth(from, to)) {
      const month = shiftMonths(monthStart(from), delta);
      onChange({ from: monthStart(month), to: monthEnd(month) });
      return;
    }
    onChange({ from: shiftMonths(from, delta), to: shiftMonths(to, delta) });
  };

  const buttonSize = size === 'm' ? 'head' : 'm';

  return (
    <div className="flex items-center gap-2">
      <Button
        size={buttonSize}
        iconOnly
        onClick={() => step(-1)}
        title={t('dateRange.prevMonth')}
        aria-label={t('dateRange.prevMonth')}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </Button>
      <DateRangePicker
        value={value}
        onChange={onChange}
        size={size}
        unbounded
        className={className ?? 'w-[204px]'}
      />
      <Button
        size={buttonSize}
        iconOnly
        onClick={() => step(1)}
        title={t('dateRange.nextMonth')}
        aria-label={t('dateRange.nextMonth')}
      >
        <ChevronRight size={16} aria-hidden="true" />
      </Button>
    </div>
  );
}
