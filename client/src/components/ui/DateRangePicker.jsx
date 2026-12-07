import { Calendar } from 'lucide-react';
import { useState } from 'react';

import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { formatDateDash, isSameDay, startOfDay, toYearMonth } from '@/utils/date';

import { CalendarMonth } from './CalendarMonth';
import { Popover } from './Popover';

/**
 * Sana oralig'i tanlagich: "01-12-2026 — 06-12-2026".
 * Birinchi bosish — boshlanish, ikkinchisi — tugash. `max` dan keyingi kunlar o'chiq
 * (`unbounded` — cheklovsiz). `size`: 's' (28px) | 'm' (34px, sahifa sarlavhasida).
 * Boshlanish tugashdan keyin bo'lsa, maydon qizil chegarali (prod'dagi kabi).
 */
export function DateRangePicker({
  value,
  onChange,
  max: maxProp,
  unbounded = false,
  size = 's',
  className,
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(toYearMonth(value.to));
  const [draftFrom, setDraftFrom] = useState(null);

  const today = useToday();
  const maxDay = startOfDay(maxProp ?? today);
  const invalid = value.from > value.to;

  const handleOpenChange = (next) => {
    setOpen(next);
    if (next) {
      setView(toYearMonth(value.to));
      setDraftFrom(null);
    }
  };

  const handlePick = (day) => {
    if (!draftFrom) {
      setDraftFrom(day);
      return;
    }
    const [from, to] = day < draftFrom ? [day, draftFrom] : [draftFrom, day];
    onChange({ from, to });
    setDraftFrom(null);
    setOpen(false);
  };

  const rangeFrom = draftFrom ?? value.from;
  const rangeTo = draftFrom ? null : value.to;

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
      placement="bottom-end"
      className="w-[224px] p-2"
      wrapperClassName={cn('w-[240px] shrink-0', className)}
      trigger={
        <button
          type="button"
          onClick={() => handleOpenChange(!open)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(
            'flex w-full items-center justify-between border border-ctl-line bg-ctl ps-2 pe-1 text-[13px] text-primary transition-colors',
            size === 'm' ? 'h-[34px] rounded-xl' : 'h-7 rounded-[10px]',
            'hover:border-line-hover',
            open && 'border-line-active',
            invalid && 'border-danger hover:border-danger',
          )}
        >
          <span className="truncate">
            {formatDateDash(value.from)} — {formatDateDash(value.to)}
          </span>
          <span className="flex size-6 items-center justify-center text-secondary">
            <Calendar size={16} aria-hidden="true" />
          </span>
        </button>
      }
    >
      <CalendarMonth
        view={view}
        onViewChange={setView}
        onPick={handlePick}
        today={maxDay}
        maxMonth={unbounded ? undefined : toYearMonth(maxDay)}
        isSelected={(day) => isSameDay(day, rangeFrom) || isSameDay(day, rangeTo)}
        isInRange={(day) => Boolean(rangeTo) && day > rangeFrom && day < rangeTo}
        isDisabled={(day) => !unbounded && day > maxDay}
      />
    </Popover>
  );
}
