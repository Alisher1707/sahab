import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { compareYearMonth, formatYearMonth, monthShortName, toYearMonth } from '@/utils/date';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';

import { Button } from './Button';
import { Popover } from './Popover';

const YEARS_PER_PAGE = 12;

/**
 * Oy tanlagich: "Dekabr 2026" maydoni + 3x4 oylar to'ri.
 * `max` dan keyingi oylar tanlanmaydi. Yil sarlavhasi bosilsa — yillar ro'yxati.
 */
export function MonthPicker({ value, onChange, max: maxProp, className }) {
  const { i18n } = useTranslation();
  const lng = i18n.resolvedLanguage;
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(value.year);
  const [mode, setMode] = useState('months');

  const today = useToday();
  const current = toYearMonth(today);
  const max = maxProp ?? current;

  const handleOpenChange = (next) => {
    setOpen(next);
    if (next) {
      setViewYear(value.year);
      setMode('months');
    }
  };

  const selectMonth = (month) => {
    onChange({ year: viewYear, month });
    setOpen(false);
  };

  const yearsStart = viewYear - (viewYear % YEARS_PER_PAGE);
  const canGoNext =
    mode === 'months' ? viewYear < max.year : yearsStart + YEARS_PER_PAGE <= max.year;

  const step = (direction) =>
    setViewYear((year) => year + direction * (mode === 'months' ? 1 : YEARS_PER_PAGE));

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
      placement="bottom-start"
      className="w-[224px] rounded-xl p-0"
      trigger={
        <button
          type="button"
          onClick={() => handleOpenChange(!open)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(
            'flex h-7 w-[150px] items-center justify-between rounded-[10px] border border-ctl-line bg-ctl ps-2 pe-1 text-[13px] text-primary transition-colors',
            'hover:border-line-hover',
            open && 'border-line-active',
            className,
          )}
        >
          <span className="truncate">{formatYearMonth(value, lng)}</span>
          <span className="flex size-6 items-center justify-center text-secondary">
            <Calendar size={16} aria-hidden="true" />
          </span>
        </button>
      }
    >
      <div className="flex h-9 items-center justify-between px-2 pt-2">
        <Button
          variant="flat"
          size="m"
          className="gap-1 px-3 text-primary"
          onClick={() => setMode((m) => (m === 'months' ? 'years' : 'months'))}
        >
          {mode === 'months' ? viewYear : `${yearsStart} — ${yearsStart + YEARS_PER_PAGE - 1}`}
          <ChevronDown
            size={16}
            className={cn('transition-transform', mode === 'years' && 'rotate-180')}
          />
        </Button>
        <div className="flex">
          <Button variant="flat" size="m" iconOnly aria-label="‹" onClick={() => step(-1)}>
            <ChevronLeft size={16} />
          </Button>
          <Button
            variant="flat"
            size="m"
            iconOnly
            aria-label="›"
            disabled={!canGoNext}
            onClick={() => step(1)}
          >
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-0 px-2 pt-2 pb-2">
        {mode === 'months'
          ? Array.from({ length: 12 }, (_, month) => {
              const ym = { year: viewYear, month };
              const disabled = compareYearMonth(ym, max) > 0;
              const selected = compareYearMonth(ym, value) === 0;
              const isCurrent = compareYearMonth(ym, current) === 0;
              return (
                <CalendarCell
                  key={month}
                  disabled={disabled}
                  selected={selected}
                  current={isCurrent}
                  onClick={() => selectMonth(month)}
                >
                  {monthShortName(month, lng)}
                </CalendarCell>
              );
            })
          : Array.from({ length: YEARS_PER_PAGE }, (_, i) => {
              const year = yearsStart + i;
              return (
                <CalendarCell
                  key={year}
                  disabled={year > max.year}
                  selected={year === viewYear}
                  current={year === current.year}
                  onClick={() => {
                    setViewYear(year);
                    setMode('months');
                  }}
                >
                  {year}
                </CalendarCell>
              );
            })}
      </div>
    </Popover>
  );
}

function CalendarCell({ selected, current, disabled, onClick, children }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        'relative flex h-[47px] items-center justify-center rounded text-[13px] font-semibold text-primary transition-colors',
        'hover:bg-hover disabled:pointer-events-none disabled:text-hint',
        selected && 'bg-selection shadow-[0_0_0_2px_rgba(96,128,156,0.8)]',
      )}
    >
      {children}
      {current && (
        <span className="absolute bottom-2 size-1 rounded-full bg-current" aria-hidden="true" />
      )}
    </button>
  );
}
