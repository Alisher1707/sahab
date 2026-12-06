import { CalendarDays, ChevronDown } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/utils/cn';

/**
 * Dars jadvali panelini ochish/yopish tugmasi (Ctrl + D).
 * Panelning o'zi keyingi bosqichda quriladi.
 */
export function ScheduleToggle({ open, onToggle }) {
  const { t } = useTranslation();

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        onToggle();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onToggle]);

  return (
    <span className="mx-auto flex min-w-[60px] shrink-0 justify-center">
      <button
        type="button"
        onClick={onToggle}
        aria-label={t('dashboard.schedule')}
        aria-pressed={open}
        title={t('dashboard.scheduleShortcut')}
        className="group flex h-7 items-center gap-1 rounded-full border border-ctl-line bg-ctl ps-[3px] pe-2 text-secondary transition-all duration-200 hover:-translate-y-px hover:text-primary md:h-[34px] md:ps-1 md:pe-2.5"
      >
        <span className="flex size-5 items-center justify-center rounded-full text-text-brand md:size-6">
          <CalendarDays size={16} aria-hidden="true" />
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={cn('transition-transform duration-300', open && 'rotate-180')}
        />
      </button>
    </span>
  );
}
