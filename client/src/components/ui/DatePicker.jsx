import { Calendar } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { isSameDay, toYearMonth } from '@/utils/date';

import { CalendarMonth } from './CalendarMonth';
import { Popover } from './Popover';

const pad = (n) => String(n).padStart(2, '0');
const formatDmy = (date) =>
  date ? `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}` : '';

/** "06122026" → "06/12/2026" (yozish paytida avtomatik ajratish) */
const maskDmy = (raw) => {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter(Boolean).join('/');
};

const parseDmy = (text) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return null;
  const [, d, m, y] = match.map(Number);
  const date = new Date(y, m - 1, d);
  return date.getDate() === d && date.getMonth() === m - 1 ? date : null;
};

/**
 * Bitta sana maydoni (Gravity DatePicker kabi): KK/OO/YYYY ko'rinishida yoziladi
 * yoki kalendar tugmasi orqali tanlanadi. `value` — Date | null.
 */
export function DatePicker({ value, onChange, invalid, className, id, ariaLabel }) {
  const { t } = useTranslation();
  const today = useToday();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(toYearMonth(value ?? today));
  const [draft, setDraft] = useState(null);

  const text = draft ?? formatDmy(value);

  const handleInput = (event) => {
    const masked = maskDmy(event.target.value);
    setDraft(masked);
    if (!masked) onChange(null);
    const parsed = parseDmy(masked);
    if (parsed) onChange(parsed);
  };

  const handleOpenChange = (next) => {
    setOpen(next);
    if (next) setView(toYearMonth(value ?? today));
  };

  return (
    <Popover
      open={open}
      onOpenChange={handleOpenChange}
      placement="bottom-start"
      className="w-[224px] p-2"
      wrapperClassName={cn('w-full', className)}
      trigger={
        <span
          className={cn(
            'flex h-8 w-full items-center rounded-xl border border-ctl-line bg-ctl transition-colors focus-within:border-line-active hover:border-line-hover',
            invalid && 'border-danger',
          )}
        >
          <input
            id={id}
            type="text"
            inputMode="numeric"
            value={text}
            onChange={handleInput}
            onBlur={() => setDraft(null)}
            placeholder={t('datePicker.placeholder')}
            aria-label={ariaLabel}
            aria-invalid={invalid || undefined}
            className="h-full min-w-0 flex-1 bg-transparent ps-3 pe-1 text-[13px] text-primary tabular-nums outline-none placeholder:text-hint"
          />
          <button
            type="button"
            onClick={() => handleOpenChange(!open)}
            aria-label={t('datePicker.open')}
            className="me-0.5 flex size-7 shrink-0 items-center justify-center rounded-[10px] text-secondary transition-colors hover:bg-hover hover:text-primary"
          >
            <Calendar size={16} aria-hidden="true" />
          </button>
        </span>
      }
    >
      <CalendarMonth
        view={view}
        onViewChange={setView}
        today={today}
        isSelected={(day) => isSameDay(day, value)}
        onPick={(day) => {
          onChange(day);
          setDraft(null);
          setOpen(false);
        }}
      />
    </Popover>
  );
}
