import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/utils/cn';
import {
  addMonths,
  compareYearMonth,
  formatYearMonth,
  isSameDay,
  weekdayShortNames,
} from '@/utils/date';

import { Button } from './Button';

/** 6 hafta x 7 kun, dushanbadan boshlab */
function buildMonthGrid({ year, month }) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - offset + i));
}

/**
 * Bir oylik kalendar (sana va sana oralig'i tanlagichlari uchun umumiy).
 * `isSelected(day)` / `isInRange(day)` — belgilash; `isDisabled(day)` — o'chiq kunlar.
 */
export function CalendarMonth({
  view,
  onViewChange,
  onPick,
  today,
  isSelected,
  isInRange = () => false,
  isDisabled = () => false,
  maxMonth,
}) {
  const { i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const weekdays = weekdayShortNames(lng);

  return (
    <>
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
            onClick={() => onViewChange(addMonths(view, -1))}
          >
            <ChevronLeft size={16} />
          </Button>
          <Button
            variant="flat"
            size="m"
            iconOnly
            aria-label="›"
            disabled={Boolean(maxMonth) && compareYearMonth(view, maxMonth) >= 0}
            onClick={() => onViewChange(addMonths(view, 1))}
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
          const selected = isSelected(day);
          const disabled = isDisabled(day);
          return (
            <button
              key={day.toISOString()}
              type="button"
              disabled={disabled}
              onClick={() => onPick(day)}
              className={cn(
                'relative flex h-[30px] items-center justify-center rounded text-[13px] tabular-nums transition-colors hover:bg-hover',
                index % 7 >= 5 ? 'text-danger' : 'text-primary',
                day.getMonth() !== view.month && 'opacity-60',
                isInRange(day) && 'rounded-none bg-selection',
                selected && 'bg-brand font-semibold text-white hover:bg-brand-hover',
                disabled && 'pointer-events-none opacity-40',
              )}
            >
              {day.getDate()}
              {isSameDay(day, today) && (
                <span
                  className="absolute bottom-0.5 size-1 rounded-full bg-current"
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
