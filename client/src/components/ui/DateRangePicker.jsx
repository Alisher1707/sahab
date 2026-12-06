import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import {
  addMonths,
  compareYearMonth,
  formatDateDash,
  formatYearMonth,
  isSameDay,
  startOfDay,
  toYearMonth,
  weekdayShortNames,
} from '@/utils/date';

import { Button } from './Button';
import { Popover } from './Popover';

/** 6 hafta x 7 kun, dushanbadan boshlab */
function buildMonthGrid({ year, month }) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - offset + i));
}

/**
 * Sana oralig'i tanlagich: "01-12-2026 — 06-12-2026".
 * Birinchi bosish — boshlanish, ikkinchisi — tugash. `max` dan keyingi kunlar o'chiq.
 */
export function DateRangePicker({ value, onChange, max: maxProp, className }) {
  const { i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(toYearMonth(value.to));
  const [draftFrom, setDraftFrom] = useState(null);

  const today = useToday();
  const maxDay = startOfDay(maxProp ?? today);
  const maxMonth = toYearMonth(maxDay);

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
  const weekdays = weekdayShortNames(lng);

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
            'flex h-7 w-full items-center justify-between rounded-[10px] border border-ctl-line bg-ctl ps-2 pe-1 text-[13px] text-primary tabular-nums transition-colors',
            'hover:border-line-hover',
            open && 'border-line-active',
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
      <div className="flex h-7 items-center justify-between">
        <span className="ps-2 text-[13px] font-[550] text-primary">
          {formatYearMonth(view, lng)}
        </span>
        <div className="flex">
          <Button
            variant="flat"
            size="m"
            iconOnly
            aria-label="‹"
            onClick={() => setView((v) => addMonths(v, -1))}
          >
            <ChevronLeft size={16} />
          </Button>
          <Button
            variant="flat"
            size="m"
            iconOnly
            aria-label="›"
            disabled={compareYearMonth(view, maxMonth) >= 0}
            onClick={() => setView((v) => addMonths(v, 1))}
          >
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>

      <div className="mt-1 grid grid-cols-7 text-center">
        {weekdays.map((day, index) => (
          <span
            key={day}
            className={cn(
              'flex h-[30px] items-center justify-center text-[13px] font-semibold',
              index >= 5 ? 'text-danger' : 'text-primary',
            )}
          >
            {day}
          </span>
        ))}

        {buildMonthGrid(view).map((day, index) => {
          const outside = day.getMonth() !== view.month;
          const disabled = day > maxDay;
          const isStart = isSameDay(day, rangeFrom);
          const isEnd = isSameDay(day, rangeTo);
          const inRange = rangeTo && day > rangeFrom && day < rangeTo;
          const weekend = index % 7 >= 5;

          return (
            <button
              key={day.toISOString()}
              type="button"
              disabled={disabled}
              onClick={() => handlePick(day)}
              className={cn(
                'relative flex h-[30px] items-center justify-center rounded text-[13px] tabular-nums transition-colors hover:bg-hover',
                weekend ? 'text-danger' : 'text-primary',
                outside && 'opacity-60',
                inRange && 'rounded-none bg-selection',
                (isStart || isEnd) && 'bg-brand font-semibold text-white hover:bg-brand-hover',
                disabled && 'pointer-events-none opacity-40',
              )}
            >
              {day.getDate()}
              {isSameDay(day, maxDay) && (
                <span
                  className="absolute bottom-0.5 size-1 rounded-full bg-current"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </Popover>
  );
}
