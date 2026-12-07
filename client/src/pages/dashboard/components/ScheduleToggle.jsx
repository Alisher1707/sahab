import { CalendarDays, ChevronDown } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ScheduleGrid } from '@/components/schedule/ScheduleGrid';
import { storage } from '@/utils/storage';

const OPEN_KEY = 'dashboard_schedule_open';
const EASE = 'cubic-bezier(0.4, 0, 0.2, 1)';

/** Panel kontent maydonini (sidebar'dan o'ngdagi <main>) to'liq qoplaydi */
function useMainRect(anchorRef, active) {
  const [rect, setRect] = useState(null);
  useLayoutEffect(() => {
    if (!active) return undefined;
    const update = () => {
      const main = anchorRef.current?.closest('main');
      if (!main) return;
      const box = main.getBoundingClientRect();
      setRect({ top: box.top, left: box.left, width: box.width, height: box.height });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [anchorRef, active]);
  return rect;
}

/**
 * Dashboard'dagi "Dars jadvali" tugmasi va yuqoridan ochiladigan panel (prod: Ctrl + D, Esc).
 * Ochiq/yopiq holat saqlanadi; panel birinchi ochilganda yuklanadi.
 */
export function ScheduleToggle() {
  const { t } = useTranslation();
  const anchorRef = useRef(null);
  const [open, setOpen] = useState(() => storage.get(OPEN_KEY) === '1');
  const [mounted, setMounted] = useState(open);
  const rect = useMainRect(anchorRef, open || mounted);

  const toggle = useCallback(() => {
    setMounted(true);
    setOpen((value) => !value);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    storage.set(OPEN_KEY, open ? '1' : '0');
  }, [open]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        toggle();
      }
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [toggle]);

  const label = t('dashboard.schedule');

  return (
    <span ref={anchorRef} className="mx-auto flex min-w-[60px] shrink-0 justify-center">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label={label}
        title={t('dashboard.scheduleShortcut')}
        tabIndex={open ? -1 : undefined}
        className={
          open
            ? 'pointer-events-none flex h-7 items-center gap-1 rounded-full border border-transparent bg-brand ps-[3px] pe-2 opacity-0 transition-all duration-200 md:h-[34px] md:ps-1 md:pe-2.5'
            : 'group flex h-7 items-center gap-1 rounded-full border border-line bg-[var(--sh-base-bg)] ps-[3px] pe-2 transition-all duration-200 hover:-translate-y-px md:h-[34px] md:ps-1 md:pe-2.5'
        }
      >
        <span className="flex size-5 items-center justify-center rounded-full bg-selection text-text-brand transition-colors duration-200 md:size-6">
          <CalendarDays size={16} aria-hidden="true" />
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="text-secondary transition-transform duration-300"
          style={{ transform: open ? 'rotate(180deg)' : 'none' }}
        />
      </button>

      {/* Fonga bosilsa yopiladi */}
      <div
        aria-hidden="true"
        onClick={close}
        className="fixed inset-0 z-30"
        style={{ pointerEvents: open ? 'auto' : 'none' }}
      />
      <div
        aria-hidden={!open}
        className="sh-schedule-panel fixed z-40 overflow-hidden"
        style={{
          ...(rect ?? { inset: 0 }),
          pointerEvents: open ? 'auto' : 'none',
          clipPath: open ? 'inset(0)' : 'inset(0 0 100% 0)',
          transition: `clip-path 460ms ${EASE}`,
        }}
      >
        <div className="h-full overflow-hidden p-4 [contain:layout]">
          {mounted && <ScheduleGrid onClose={toggle} />}
        </div>
      </div>
    </span>
  );
}
