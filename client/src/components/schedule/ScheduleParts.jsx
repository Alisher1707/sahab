import {
  ChevronLeft,
  ChevronRight,
  History,
  Lock,
  Minus,
  Plus,
  TriangleAlert,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DatePicker } from '@/components/ui/DatePicker';
import { Popover } from '@/components/ui/Popover';
import { Select } from '@/components/ui/Select';
import { defaultAsOf, isoDate, ZOOM } from '@/utils/schedule';
import { activeCount } from '@/utils/scheduleColors';

const TIP_WIDTH = 280;

/** "Ranglar": chegara ranglari izohlari va (ruxsat bo'lsa) har bir rangdagi guruhlar soni */
export function Legend({ items, counts }) {
  const { t } = useTranslation('common');
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      placement="bottom-end"
      className="rounded-2xl border border-line bg-float shadow-none"
      trigger={
        <Button size="s" className="shrink-0" onClick={() => setOpen((v) => !v)}>
          {t('dashboard.schedule.legend.title')}
        </Button>
      }
    >
      <div className="flex min-w-40 flex-col gap-2 p-3">
        {items.map(({ label, color }) => (
          <div key={label} className="flex items-center gap-2">
            <span
              style={{ backgroundColor: color }}
              className="size-2.5 shrink-0 rounded-sm border border-black/10"
            />
            <span className="min-w-0 flex-1 text-[11px] leading-4">{label}</span>
            <span className="ms-auto ps-2 text-[11px] leading-4 font-semibold text-secondary tabular-nums">
              {counts[color.toLowerCase()] ?? 0}
            </span>
          </div>
        ))}
      </div>
    </Popover>
  );
}

/** Masshtab: − 100% + */
export function ZoomControl({ zoom, onChange }) {
  const { t } = useTranslation('common');
  const button =
    'inline-flex h-5 items-center justify-center rounded-md px-1.5 text-[12px] font-medium text-primary transition-colors hover:bg-hover disabled:text-hint disabled:hover:bg-transparent';
  return (
    <div className="flex items-center gap-px rounded-lg border border-line p-px">
      <button
        type="button"
        className={button}
        title={t('dashboard.schedule.zoomOut')}
        aria-label={t('dashboard.schedule.zoomOut')}
        disabled={zoom <= ZOOM.min}
        onClick={() => onChange(zoom - ZOOM.step)}
      >
        <Minus size={12} />
      </button>
      <button
        type="button"
        className={`${button} min-w-10 tabular-nums`}
        title={t('dashboard.schedule.zoomReset')}
        aria-label={t('dashboard.schedule.zoomReset')}
        onClick={() => onChange(ZOOM.base)}
      >
        {zoom}%
      </button>
      <button
        type="button"
        className={button}
        title={t('dashboard.schedule.zoomIn')}
        aria-label={t('dashboard.schedule.zoomIn')}
        disabled={zoom >= ZOOM.max}
        onClick={() => onChange(zoom + ZOOM.step)}
      >
        <Plus size={12} />
      </button>
    </div>
  );
}

/** Ko'rinayotgan guruhlar bo'yicha qisqa hisob: o'quvchilar/sig'im, sinov, qarzdorlar */
export function Summary({ rooms, visibleDays }) {
  const { t } = useTranslation('common');
  const totals = useMemo(() => {
    const seen = new Set();
    const sum = { groups: 0, students: 0, trial: 0, capacity: 0, debtors: 0, debtorsKnown: false };
    for (const room of rooms)
      for (const day of visibleDays)
        for (const group of room.days[day] ?? []) {
          if (seen.has(group.id)) continue;
          seen.add(group.id);
          sum.groups += 1;
          sum.students += activeCount(group);
          sum.trial += group.trial_students_count ?? 0;
          if (group.debtor_students_count != null) {
            sum.debtorsKnown = true;
            sum.debtors += group.debtor_students_count;
          }
          const capacity = group.custom_capacity ?? room.capacity;
          if (capacity > 0) sum.capacity += capacity;
        }
    return sum;
  }, [rooms, visibleDays]);

  if (!totals.groups) return null;
  const percent =
    totals.capacity > 0 ? Math.round((totals.students / totals.capacity) * 100) : null;
  const tip = [
    `${t('dashboard.schedule.summary.title')}: ${t('dashboard.schedule.summary.groups', { count: totals.groups })}`,
    `${t('dashboard.schedule.summary.activeStudents')}: ${totals.students}${totals.capacity > 0 ? ` / ${totals.capacity}` : ''}${percent !== null ? ` (${t('dashboard.schedule.summary.occupancy', { percent })})` : ''}`,
    totals.trial > 0 && `${t('dashboard.schedule.badge.trialFull')}: ${totals.trial}`,
    totals.debtorsKnown && `${t('dashboard.schedule.summary.debtors')}: ${totals.debtors}`,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div
      title={tip}
      aria-label={tip}
      className="flex h-7 shrink-0 items-center gap-1 rounded-lg border border-line px-1.5 text-xs font-semibold tabular-nums"
    >
      <span className="flex items-center gap-1 rounded-full bg-generic px-1.5 py-0.5 leading-none">
        <Users size={12} className="text-secondary" aria-hidden="true" />
        {totals.students}
        {totals.capacity > 0 && <span className="text-secondary">/{totals.capacity}</span>}
      </span>
      {totals.trial > 0 && (
        <span className="rounded-full bg-[var(--sh-sched-trial-bg)] px-1.5 py-0.5 leading-none text-[var(--sh-sched-trial-ink)]">
          {t('dashboard.schedule.badge.trial')}:{totals.trial}
        </span>
      )}
      {totals.debtorsKnown && (
        <span className="flex items-center gap-1 rounded-full bg-[var(--sh-sched-debt-bg)] px-1.5 py-0.5 leading-none text-text-danger">
          <TriangleAlert size={12} aria-hidden="true" />
          {t('dashboard.schedule.badge.debtor')}:{totals.debtors}
        </span>
      )}
    </div>
  );
}

/** "Ötmişga qaraş" tugmasi (ötmiş rejimi yoqilmaganda) */
export function AsOfButton({ active, slots, onOpen }) {
  const { t } = useTranslation('common');
  if (active) return null;
  const label = t('dashboard.schedule.asOf.open');
  return (
    <Button
      size="s"
      iconOnly
      className="shrink-0"
      title={label}
      aria-label={label}
      onClick={() => onOpen(defaultAsOf(slots))}
    >
      <History size={14} />
    </Button>
  );
}

const formatStamp = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};

/** Ötmiş rejimi paneli: sana/vaqt tanlash, oldingi/keyingi surat, "Bugunga qaytiş" */
export function AsOfBar({ value, meta, onChange, onClose }) {
  const { t } = useTranslation('common');
  const slots = meta?.slots ?? [];
  const [date, rawTime] = value.split('T');
  const requestedHour = meta?.requested?.split('T')[1]?.slice(0, 2);
  const time = rawTime?.slice(0, 5) || (requestedHour ? `${requestedHour}:00` : null);

  const step = (delta) => {
    if (!date || !slots.length) return;
    const index = slots.indexOf(time ?? '');
    const next = (index < 0 ? slots.length - 1 : index) + delta;
    if (next >= 0 && next < slots.length) {
      onChange(`${date}T${slots[next]}`);
      return;
    }
    const day = new Date(`${date}T00:00:00`);
    day.setDate(day.getDate() + delta);
    onChange(`${isoDate(day)}T${delta < 0 ? slots[slots.length - 1] : slots[0]}`);
  };

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-xl border border-[var(--sh-tone-warning-fg)] bg-tone-warning-bg px-3 py-2">
      <History size={16} className="shrink-0 text-text-warning" aria-hidden="true" />
      <Button
        variant="flat"
        size="s"
        iconOnly
        title={t('dashboard.schedule.asOf.prev')}
        aria-label={t('dashboard.schedule.asOf.prev')}
        onClick={() => step(-1)}
      >
        <ChevronLeft size={14} />
      </Button>
      <DatePicker
        value={date ? new Date(`${date}T00:00:00`) : null}
        onChange={(next) => next && onChange(`${isoDate(next)}T${time ?? '12:00'}`)}
        className="w-[130px]"
      />
      <Select
        size="m"
        className="w-[88px]"
        value={time}
        onChange={(next) => next && onChange(`${date ?? ''}T${next}`)}
        options={slots.map((slot) => ({ value: slot, label: slot }))}
      />
      <Button
        variant="flat"
        size="s"
        iconOnly
        title={t('dashboard.schedule.asOf.next')}
        aria-label={t('dashboard.schedule.asOf.next')}
        onClick={() => step(1)}
      >
        <ChevronRight size={14} />
      </Button>
      <span className="flex items-center gap-1 text-secondary">
        <Lock size={12} aria-hidden="true" />
        <span className="text-[11px] leading-4">{t('dashboard.schedule.asOf.readOnly')}</span>
      </span>
      {meta && !meta.available && (
        <span className="text-[11px] leading-4 text-text-warning">
          {meta.available_from
            ? t('dashboard.schedule.asOf.noSnapshotFrom', {
                date: formatStamp(meta.available_from),
              })
            : t('dashboard.schedule.asOf.noSnapshotAtAll')}
        </span>
      )}
      <Button variant="normal" size="s" className="ms-auto shrink-0" onClick={onClose}>
        {t('dashboard.schedule.asOf.exit')}
      </Button>
    </div>
  );
}

/**
 * Jadval ichidagi `data-tip` atributli elementlar uchun tezkor tooltip
 * (prod: 150ms kechikish, ekran chetida o'ngga/chapga yopishadi).
 */
export function HoverTip({ containerRef }) {
  const [tip, setTip] = useState(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let timer;
    let current = null;
    const hide = () => {
      clearTimeout(timer);
      current = null;
      setTip((value) => (value === null ? value : null));
    };
    const handleOver = (event) => {
      const target = event.target.closest?.('[data-tip]');
      if (target === current) return;
      clearTimeout(timer);
      const text = target?.getAttribute('data-tip');
      if (!target || !text) {
        hide();
        return;
      }
      current = target;
      timer = setTimeout(() => {
        const rect = target.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        const half = TIP_WIDTH / 2;
        const align =
          center > window.innerWidth - half - 8 ? 'right' : center < half + 8 ? 'left' : 'center';
        setTip({
          text,
          x: Math.min(Math.max(center, 8), window.innerWidth - 8),
          y: rect.top - 6,
          align,
        });
      }, 150);
    };
    container.addEventListener('mouseover', handleOver);
    container.addEventListener('mouseleave', hide);
    container.addEventListener('scroll', hide, { passive: true });
    return () => {
      clearTimeout(timer);
      container.removeEventListener('mouseover', handleOver);
      container.removeEventListener('mouseleave', hide);
      container.removeEventListener('scroll', hide);
    };
  }, [containerRef]);

  if (!tip) return null;
  const horizontal =
    tip.align === 'right' ? { right: 8 } : tip.align === 'left' ? { left: 8 } : { left: tip.x };
  return createPortal(
    <div
      style={{
        position: 'fixed',
        ...horizontal,
        top: tip.y,
        transform: tip.align === 'center' ? 'translate(-50%, -100%)' : 'translateY(-100%)',
        zIndex: 10050,
        maxWidth: TIP_WIDTH,
      }}
      className="pointer-events-none rounded-lg border border-line bg-float px-2 py-1 shadow-lg"
    >
      <span className="block text-[11px] leading-4 break-words whitespace-pre-wrap">
        {tip.text}
      </span>
    </div>,
    document.body,
  );
}
