import {
  BookOpen,
  CalendarDays,
  ChevronUp,
  Clock,
  Funnel,
  Minimize,
  Move,
  Search,
  Settings,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { FilterBar } from '@/components/filters/FilterBar';
import { FilterPanel } from '@/components/filters/FilterPanel';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextInput } from '@/components/ui/TextInput';
import { ALL_BRANCHES, BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranches, useProfile } from '@/hooks/useAccount';
import { useBranchId } from '@/hooks/useBranchId';
import { useFilterPanel } from '@/hooks/useFilterPanel';
import { useFilterFacets, useFilterSchema } from '@/hooks/useFilters';
import { useFilterState } from '@/hooks/useFilterState';
import { useSchedule, useScheduleSettings } from '@/hooks/useSchedule';
import { useSwitchBranch } from '@/hooks/useSwitchBranch';
import { useTheme } from '@/hooks/useTheme';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';
import { DAY_KEYS, ZOOM } from '@/utils/schedule';
import { activeCount, cardColors, thresholdColor } from '@/utils/scheduleColors';

import { AsOfBar, AsOfButton, HoverTip, Legend, Summary, ZoomControl } from './ScheduleParts';

/** O'lchamlar (prod): 30 daqiqalik ustun, xona va kun ustunlari, kun qatori balandligi */
const SLOT_W = 72;
const ROOM_W = 48;
const DAY_W = 56;
const ROW_H = 68;
const FILTERS_KEY = 'schedule_filters';
const ZOOM_KEY = 'schedule_zoom';
/** Server kun kalitlari (Du, Se ...) va tarjima kalitlari (mon, tue ...) bir xil tartibda */
const DAYS = Object.values(DAY_KEYS);
const DAY_NAMES = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DEFAULT_SLOTS = [
  'time',
  'students_count',
  'group_name',
  'course_name',
  'teacher',
  'debtor_count',
];
const BADGES = {
  debtor: {
    className: 'bg-[var(--sh-sched-debt-bg)] text-[var(--sh-sched-debt-ink)]',
    label: 'dashboard.schedule.badge.debtor',
    title: 'dashboard.schedule.debtorCount',
  },
  trial: {
    className: 'bg-[var(--sh-sched-trial-bg)] text-[var(--sh-sched-trial-ink)]',
    label: 'dashboard.schedule.badge.trial',
    title: 'dashboard.schedule.badge.trialFull',
  },
  frozen: {
    className: 'bg-[var(--sh-sched-frozen-bg)] text-[var(--sh-sched-frozen-ink)]',
    label: 'dashboard.schedule.badge.frozen',
    title: 'dashboard.schedule.badge.frozenFull',
  },
};

const hhmm = (time) => time.slice(0, 5);
const minutes = (time) => {
  const [h, m] = hhmm(time).split(':').map(Number);
  return h * 60 + m;
};
/** Guruh boshlanish vaqtining ustun indeksi */
const slotIndex = (start, slots) => {
  const index = slots.indexOf(hhmm(start));
  if (index >= 0) return index;
  if (!slots.length) return 0;
  return Math.max(0, Math.floor((minutes(start) - minutes(slots[0])) / 30));
};
/** Dars davomiyligi — 30 daqiqalik ustunlar soni */
const slotSpan = (start, end) => Math.max(Math.ceil((minutes(end) - minutes(start)) / 30), 1);

const readSession = (key) => {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};

/** Qidiruvdagi moslikni belgilash */
function highlight(text, needle) {
  if (!text || !needle) return text ?? '';
  const index = text.toLowerCase().indexOf(needle);
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark className="sg-mark">{text.slice(index, index + needle.length)}</mark>
      {text.slice(index + needle.length)}
    </>
  );
}

/** Guruh kunlari: ketma-ket bo'lsa "D-J", aks holda "D/Ç/J" */
function daysLabel(keys, short) {
  const indexes = [...new Set(keys.map((k) => DAYS.indexOf(k)).filter((i) => i >= 0))].sort(
    (a, b) => a - b,
  );
  if (!indexes.length) return '';
  const label = (i) => short[DAYS[i]] ?? '';
  const consecutive =
    indexes.length > 1 && indexes.every((v, i) => i === 0 || v === indexes[i - 1] + 1);
  return consecutive
    ? `${label(indexes[0])}-${label(indexes[indexes.length - 1])}`
    : indexes.map(label).join('/');
}

function CountBadge({ kind, count, compact }) {
  const { t } = useTranslation('common');
  const badge = BADGES[kind];
  return (
    <span
      data-tip={`${t(badge.title)}: ${count}`}
      style={{ fontSize: compact ? 8 : 10 }}
      className={cn('shrink-0 rounded-full px-1 py-0.5 leading-none font-bold', badge.className)}
    >
      {t(badge.label)}:{count}
    </span>
  );
}

/**
 * Dars jadvali (prod ScheduleGrid): xonalar × hafta kunlari × 30 daqiqalik ustunlar.
 * Kun tugmalari, "Hozir", qidiruv, filtr, ötmişga qarash, ranglar, masshtab, to'liq ekran,
 * pastda filial tablari.
 */
export function ScheduleGrid({ onClose }) {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const urlBranchId = useBranchId();
  const { data: profile } = useProfile();
  const { data: branches = [] } = useBranches();
  const { switchBranch } = useSwitchBranch();
  const { theme } = useTheme();
  const dark = theme === 'dark';
  const branchId = urlBranchId === ALL_BRANCHES ? profile?.currentBranchId : urlBranchId;

  const currentDate = useToday();
  const todayIndex = (currentDate.getDay() + 6) % 7;
  const saved = useMemo(() => readSession(FILTERS_KEY), []);
  const [selectedDays, setSelectedDays] = useState(() => saved?.selectedDays ?? []);
  const [nowFilter, setNowFilter] = useState(() => saved?.nowFilter ?? false);
  const [search, setSearch] = useState('');
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoomState] = useState(() => {
    const value = Number(sessionStorage.getItem(ZOOM_KEY));
    return value ? Math.min(ZOOM.max, Math.max(ZOOM.min, value)) : ZOOM.base;
  });
  const setZoom = (value) => {
    const next = Math.min(ZOOM.max, Math.max(ZOOM.min, value));
    setZoomState(next);
    sessionStorage.setItem(ZOOM_KEY, String(next));
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const asOf = searchParams.get('as_of');
  const setAsOf = useCallback(
    (value) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) next.set('as_of', value);
          else next.delete('as_of');
          return next;
        },
        { replace: true },
      ),
    [setSearchParams],
  );

  const filter = useFilterState('sf');
  const panel = useFilterPanel();
  const searchRef = useRef(null);
  const gridRef = useRef(null);
  const hotRef = useRef(null);
  const hotTimer = useRef();
  const { data: schema } = useFilterSchema('groups');
  const { data: facets } = useFilterFacets(
    'groups',
    branchId,
    { f: filter.raw },
    panel.open || filter.count > 0,
  );

  useEffect(() => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ selectedDays, nowFilter }));
  }, [selectedDays, nowFilter]);

  useEffect(() => {
    if (!fullscreen) return undefined;
    const handleKey = (event) => event.key === 'Escape' && setFullscreen(false);
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [fullscreen]);

  const params = useMemo(
    () => ({ now: nowFilter || undefined, f: filter.raw || undefined, as_of: asOf || undefined }),
    [nowFilter, filter.raw, asOf],
  );
  const { data, isLoading } = useSchedule(branchId, params);
  const { data: settings } = useScheduleSettings();

  const needle = search.trim().toLowerCase();
  const filtered = nowFilter || Boolean(needle) || filter.count > 0;
  const allDays = selectedDays.length === 0 && !nowFilter;
  const timeslots = useMemo(() => data?.timeslots ?? [], [data]);
  const rooms = useMemo(() => data?.rooms ?? [], [data]);
  const groupsTotal = useMemo(() => {
    const ids = new Set();
    for (const room of rooms)
      for (const list of Object.values(room.days)) for (const g of list) ids.add(g.id);
    return ids.size;
  }, [rooms]);

  const shortDays = useMemo(
    () =>
      Object.fromEntries(
        DAYS.map((key, i) => [key, t(`dashboard.schedule.dayShort.${DAY_NAMES[i]}`)]),
      ),
    [t],
  );
  /** Qidiruv kun nomiga mos kelsa — o'sha kun to'liq ko'rinadi */
  const matchedDays = useMemo(() => {
    const set = new Set();
    if (!needle) return set;
    DAYS.forEach((key, i) => {
      const names = [
        t(`dashboard.schedule.days.${DAY_NAMES[i]}`).toLowerCase(),
        t(`dashboard.schedule.dayShort.${DAY_NAMES[i]}`).toLowerCase(),
      ];
      if (names.some((name) => name.includes(needle))) set.add(key);
    });
    return set;
  }, [needle, t]);

  const searched = useMemo(() => {
    if (!needle) return rooms;
    const hit = (g) =>
      [g.name, g.course_name, g.teacher_name, g.room_name].some((v) =>
        (v ?? '').toLowerCase().includes(needle),
      );
    return rooms
      .map((room) => {
        if ((room.name ?? '').toLowerCase().includes(needle)) return room;
        const days = {};
        for (const [key, list] of Object.entries(room.days)) {
          const kept = matchedDays.has(key) ? list : list.filter(hit);
          if (kept.length) days[key] = kept;
        }
        return { ...room, days };
      })
      .filter((room) => Object.keys(room.days).length > 0);
  }, [rooms, needle, matchedDays]);

  const visibleDays = useMemo(() => {
    const base = selectedDays.length ? DAYS.filter((d) => selectedDays.includes(d)) : DAYS;
    if (!filtered) return base;
    const used = new Set();
    for (const room of searched)
      for (const [key, list] of Object.entries(room.days)) if (list.length) used.add(key);
    return base.filter((d) => used.has(d));
  }, [selectedDays, filtered, searched]);

  const visibleRooms = useMemo(
    () =>
      filtered
        ? searched.filter((room) => visibleDays.some((d) => (room.days[d]?.length ?? 0) > 0))
        : searched,
    [searched, visibleDays, filtered],
  );

  /** Filtr bo'lsa — faqat darslar bor vaqt oralig'i ko'rsatiladi */
  const visibleSlots = useMemo(() => {
    if (!filtered || !timeslots.length) return timeslots;
    let from = Infinity;
    let to = -Infinity;
    for (const room of visibleRooms)
      for (const day of visibleDays)
        for (const g of room.days[day] ?? []) {
          const start = slotIndex(g.start_time, timeslots);
          from = Math.min(from, start);
          to = Math.max(to, start + slotSpan(g.start_time, g.end_time));
        }
    return from === Infinity ? timeslots : timeslots.slice(from, to);
  }, [timeslots, visibleRooms, visibleDays, filtered]);

  const branchesWithLessons = useMemo(() => {
    const set = new Set();
    for (const room of visibleRooms)
      if (room.branch_id && Object.keys(room.days).length) set.add(room.branch_id);
    return set;
  }, [visibleRooms]);

  const cardSlots = settings?.card_slots?.length === 6 ? settings.card_slots : DEFAULT_SLOTS;
  const thresholds = useMemo(
    () => [...(settings?.color_thresholds ?? [])].sort((a, b) => a.max_percent - b.max_percent),
    [settings],
  );
  const hidden = useMemo(
    () => new Set((settings?.hidden_colors ?? []).map((c) => c.toLowerCase())),
    [settings],
  );
  const legendItems = useMemo(() => {
    const visible = (c) => !hidden.has(c.toLowerCase());
    return [
      ...thresholds.filter((x) => x.note && visible(x.color)),
      ...(settings?.color_labels ?? []).filter((x) => x.note && visible(x.color)),
    ].map((x) => ({ label: x.note, color: x.color }));
  }, [thresholds, settings, hidden]);
  const colorCounts = useMemo(() => {
    const counts = {};
    const seen = new Set();
    for (const room of visibleRooms)
      for (const [day, list] of Object.entries(room.days))
        if (visibleDays.includes(day))
          for (const g of list) {
            if (seen.has(g.id)) continue;
            seen.add(g.id);
            const capacity = g.custom_capacity ?? room.capacity;
            const percent = capacity > 0 ? Math.round((activeCount(g) / capacity) * 100) : null;
            const color = (g.group_color || thresholdColor(thresholds, percent)).toLowerCase();
            counts[color] = (counts[color] ?? 0) + 1;
          }
    return counts;
  }, [visibleRooms, visibleDays, thresholds]);

  /** Kartaga sichqoncha borganda — shu guruhning boshqa kunlardagi kartalari ham yonadi */
  const clearHot = () => {
    clearTimeout(hotTimer.current);
    const grid = gridRef.current;
    if (!grid || hotRef.current === null) return;
    hotRef.current = null;
    grid.removeAttribute('data-sg-dim');
    grid.querySelectorAll('.sg-hot').forEach((el) => el.classList.remove('sg-hot'));
  };
  const handleOver = (event) => {
    const grid = gridRef.current;
    if (!grid) return;
    const id = event.target.closest?.('[data-gid]')?.getAttribute('data-gid') ?? null;
    if (id === hotRef.current) return;
    clearHot();
    if (!id) return;
    hotTimer.current = setTimeout(() => {
      hotRef.current = id;
      grid.setAttribute('data-sg-dim', '');
      grid
        .querySelectorAll(`[data-gid="${CSS.escape(id)}"]`)
        .forEach((el) => el.classList.add('sg-hot'));
    }, 200);
  };

  const toggleDay = (key) => {
    setNowFilter(false);
    setSelectedDays((current) =>
      current.includes(key) ? current.filter((d) => d !== key) : [...current, key],
    );
  };

  const slot = (kind, g, colors, capacity) => {
    switch (kind) {
      case 'time':
        return (
          <div
            className="flex min-w-0 items-center gap-1.5"
            data-tip={`${hhmm(g.start_time)} – ${hhmm(g.end_time)}${g.not_started && g.start_date ? ` · ${g.start_date}` : ''}`}
          >
            <div className="flex min-w-0 items-center gap-1">
              <Clock
                size={10}
                style={{ color: colors.textColor }}
                className="shrink-0 @max-[44px]:hidden"
              />
              <span
                style={{ color: colors.textColor, fontSize: 10 }}
                className="truncate leading-none font-bold"
              >
                {hhmm(g.start_time)}
                <span className="@max-[80px]:hidden"> – {hhmm(g.end_time)}</span>
              </span>
            </div>
            {g.not_started && g.start_date && (
              <div className="flex shrink-0 items-center gap-1">
                <CalendarDays size={10} className="text-text-brand" />
                <span style={{ fontSize: 10 }} className="leading-none font-medium text-text-brand">
                  {g.start_date}
                </span>
              </div>
            )}
          </div>
        );
      case 'lesson_day_time':
        return (
          <div
            className="flex min-w-0 items-center gap-1"
            data-tip={`${hhmm(g.start_time)} – ${hhmm(g.end_time)} · ${daysLabel(g.days_display, shortDays)}`}
          >
            <Clock size={10} style={{ color: colors.textColor }} />
            <span
              style={{ color: colors.textColor, fontSize: 10 }}
              className="truncate leading-none font-bold"
            >
              {hhmm(g.start_time)} – {hhmm(g.end_time)} · {daysLabel(g.days_display, shortDays)}
            </span>
          </div>
        );
      case 'group_name':
        return (
          <span
            style={{ fontSize: 10 }}
            className="block truncate leading-none font-bold text-primary"
            data-tip={g.name}
          >
            {highlight(g.name, needle)}
          </span>
        );
      case 'course_name':
        return (
          <div className="flex min-w-0 items-center gap-1" data-tip={g.course_name}>
            <BookOpen size={10} className="shrink-0 text-secondary" />
            <span style={{ fontSize: 10 }} className="truncate leading-none text-secondary">
              {highlight(g.course_name, needle)}
            </span>
          </div>
        );
      case 'teacher':
        return (
          <div className="flex min-w-0 items-center gap-1" data-tip={g.teacher_name}>
            <User size={10} className="shrink-0 text-secondary" />
            <span
              style={{ fontSize: 10, color: colors.textColor }}
              className="truncate leading-none text-secondary"
            >
              {highlight(g.teacher_name, needle)}
            </span>
          </div>
        );
      case 'students_count': {
        const active = activeCount(g);
        const trial = g.trial_students_count ?? 0;
        const tip = [
          `${t('dashboard.schedule.badge.active')}: ${active}${capacity > 0 ? `/${capacity}` : ''}`,
          trial > 0 && `${t('dashboard.schedule.badge.trialFull')}: ${trial}`,
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <span className="flex shrink-0 items-center gap-0.5">
            <span
              data-tip={tip}
              style={{ backgroundColor: colors.badgeBg, color: colors.badgeText, fontSize: 8 }}
              className="shrink-0 rounded-full px-1 py-0.5 leading-none font-bold"
            >
              {active}
              {capacity > 0 ? `/${capacity}` : ''}
            </span>
            {trial > 0 && !cardSlots.includes('trial_count') && (
              <CountBadge kind="trial" count={trial} compact />
            )}
          </span>
        );
      }
      case 'trial_count':
        return g.trial_students_count > 0 ? (
          <CountBadge kind="trial" count={g.trial_students_count} />
        ) : null;
      case 'frozen_count':
        return g.frozen_students_count > 0 ? (
          <CountBadge kind="frozen" count={g.frozen_students_count} />
        ) : null;
      case 'debtor_count':
        return (g.debtor_students_count ?? 0) > 0 ? (
          <CountBadge kind="debtor" count={g.debtor_students_count} />
        ) : null;
      default:
        return null;
    }
  };

  const gridWidth = ROOM_W + DAY_W + visibleSlots.length * SLOT_W;
  const fullscreenLabel = t(
    fullscreen ? 'dashboard.schedule.exitFullscreen' : 'dashboard.schedule.fullscreen',
  );
  const settingsLabel = t('sidebar.settings.items.scheduleSettings');
  const filterLabel = t('dashboard.schedule.filters.title');
  const noun = (n) => t('filters:count.groups', { count: n, n: formatNumber(n) });

  const content = (
    <div
      className={
        fullscreen
          ? 'sh-schedule-panel fixed inset-0 z-[100] flex flex-col gap-4 p-4'
          : 'flex h-full min-h-0 flex-col gap-4'
      }
    >
      <div className="flex shrink-0 flex-col gap-2.5">
        <div className="flex items-center gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <h2 className="m-0 shrink-0 text-[17px] leading-6 font-semibold">
              {t('dashboard.schedule.title')}
            </h2>
            <div className="hide-scrollbar flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
              <Button
                size="s"
                variant={allDays ? 'action' : 'outlined'}
                className="shrink-0"
                onClick={() => {
                  setNowFilter(false);
                  setSelectedDays([]);
                }}
              >
                {t('dashboard.schedule.allDays')}
              </Button>
              <Button
                size="s"
                variant={nowFilter ? 'action' : 'outlined'}
                className="shrink-0"
                onClick={() => {
                  setNowFilter((v) => !v);
                  setSelectedDays([]);
                }}
              >
                {t('dashboard.schedule.now')}
              </Button>
              {!nowFilter &&
                DAY_NAMES.map((name, i) => {
                  const key = DAYS[i];
                  const active = selectedDays.includes(key);
                  const today = i === todayIndex;
                  return (
                    <Button
                      key={name}
                      size="s"
                      variant={active ? 'action' : 'outlined'}
                      onClick={() => toggleDay(key)}
                      className={cn(
                        'shrink-0',
                        !active &&
                          today &&
                          'border-[var(--sh-sched-today)] text-[var(--sh-sched-today-ink)]',
                      )}
                    >
                      {t(`dashboard.schedule.dayShort.${name}`)}
                      {today && (
                        <span
                          className={cn(
                            'ms-0.5 inline-block size-1.5 rounded-full',
                            active ? 'bg-white' : 'bg-[var(--sh-sched-today)]',
                          )}
                        />
                      )}
                    </Button>
                  );
                })}
            </div>
          </div>

          <div className="flex min-w-0 shrink-0 items-center justify-end gap-3">
            <Summary rooms={visibleRooms} visibleDays={visibleDays} />
            <div ref={searchRef} className="flex items-center gap-3">
              <TextInput
                size="s"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('dashboard.schedule.filters.searchPlaceholder')}
                startIcon={<Search size={14} aria-hidden="true" />}
                className="w-45 min-w-28 shrink"
              />
              <Button
                size="s"
                iconOnly={filter.count === 0}
                className={cn('shrink-0', (filter.count > 0 || panel.open) && 'text-text-brand')}
                title={filterLabel}
                aria-label={filterLabel}
                aria-expanded={panel.open}
                onClick={panel.toggle}
              >
                <Funnel size={14} />
                {filter.count > 0 && <span className="tabular-nums">{filter.count}</span>}
              </Button>
            </div>
            <AsOfButton active={Boolean(asOf)} slots={data?.as_of?.slots} onOpen={setAsOf} />
            {legendItems.length > 0 && <Legend items={legendItems} counts={colorCounts} />}
            <ZoomControl zoom={zoom} onChange={setZoom} />
            <Button
              size="s"
              iconOnly
              title={fullscreenLabel}
              aria-label={fullscreenLabel}
              onClick={() => setFullscreen((v) => !v)}
            >
              {fullscreen ? <Minimize size={14} /> : <Move size={14} />}
            </Button>
            <Button
              size="s"
              iconOnly
              className="shrink-0"
              title={settingsLabel}
              aria-label={settingsLabel}
              onClick={() => {
                setFullscreen(false);
                navigate(branchPath(urlBranchId, BRANCH_PAGES.scheduleSettings));
              }}
            >
              <Settings size={14} />
            </Button>
            {!fullscreen && onClose && (
              <Button
                size="s"
                variant="action"
                iconOnly
                className="shrink-0"
                title={`${t('close')} · Ctrl + D`}
                aria-label={t('close')}
                onClick={onClose}
              >
                <ChevronUp size={14} />
              </Button>
            )}
          </div>
        </div>
        <FilterBar filter={filter} schema={schema} panel={panel} total={groupsTotal} noun={noun} />
      </div>

      {asOf && (
        <AsOfBar value={asOf} meta={data?.as_of} onChange={setAsOf} onClose={() => setAsOf(null)} />
      )}

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-[var(--sh-base-bg)]">
        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="h-16 w-full animate-pulse rounded-lg bg-generic" />
            ))}
          </div>
        ) : visibleRooms.length === 0 ? (
          <div className="space-y-1 py-16 text-center">
            <span className="block text-[15px] leading-5 font-semibold text-secondary">
              {t('dashboard.schedule.noGroups')}
            </span>
            <span className="block text-[13px] leading-[18px] text-hint">
              {t('dashboard.schedule.noGroupsHint')}
            </span>
          </div>
        ) : (
          <>
            <div
              ref={gridRef}
              className="min-h-0 flex-1 thin-scrollbar overflow-auto rounded-xl"
              onMouseOver={handleOver}
              onMouseLeave={clearHot}
            >
              <div
                style={{
                  minWidth: gridWidth,
                  ...(zoom !== ZOOM.base ? { zoom: `${zoom}%`, '--sg-zoom': zoom / 100 } : {}),
                }}
              >
                <div
                  className="sg-sticky flex border-b border-line"
                  style={{ position: 'sticky', top: 0, zIndex: 30 }}
                >
                  <div
                    style={{
                      width: ROOM_W,
                      minWidth: ROOM_W,
                      position: 'sticky',
                      left: 0,
                      zIndex: 40,
                    }}
                    className="sg-sticky flex shrink-0 items-center justify-center border-e border-b border-line px-1 py-2"
                  >
                    <span className="text-[11px] leading-4 font-semibold text-secondary uppercase">
                      {t('dashboard.schedule.room')}
                    </span>
                  </div>
                  <div
                    style={{
                      width: DAY_W,
                      minWidth: DAY_W,
                      position: 'sticky',
                      left: ROOM_W,
                      zIndex: 39,
                    }}
                    className="sg-sticky flex shrink-0 items-center justify-center border-e border-b border-line px-1 py-2"
                  >
                    <span className="text-[11px] leading-4 font-semibold text-secondary uppercase">
                      {t('dashboard.schedule.day')}
                    </span>
                  </div>
                  <div className="flex">
                    {visibleSlots.map((time) => (
                      <div
                        key={time}
                        style={{ width: SLOT_W, minWidth: SLOT_W }}
                        className="shrink-0 border-e border-line/60 py-2 text-center"
                      >
                        <span className="text-[11px] leading-4 font-medium text-secondary">
                          {time}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {visibleRooms.map((room) => (
                  <div
                    key={room.id}
                    className="flex border-b-2 border-line last:border-b-0"
                    style={{
                      height: visibleDays.length * ROW_H + 2,
                      contentVisibility: 'auto',
                      containIntrinsicSize: `${gridWidth}px ${visibleDays.length * ROW_H + 2}px`,
                    }}
                  >
                    <div
                      style={{
                        width: ROOM_W,
                        minWidth: ROOM_W,
                        position: 'sticky',
                        left: 0,
                        zIndex: 10,
                        alignSelf: 'stretch',
                      }}
                      className="sg-sticky flex shrink-0 items-center justify-center overflow-hidden border-e border-line px-1 py-2"
                      title={
                        room.capacity > 0 ? `${room.name} · sig'im: ${room.capacity}` : room.name
                      }
                    >
                      <div
                        style={{
                          writingMode: 'vertical-rl',
                          transform: 'rotate(180deg)',
                          maxHeight: '100%',
                        }}
                        className="flex items-center gap-1 overflow-hidden"
                      >
                        <span className="truncate text-[13px] leading-[18px] font-semibold">
                          {highlight(room.name, needle)}
                        </span>
                        {room.capacity > 0 && (
                          <span className="text-[11px] leading-4 text-secondary">
                            ({room.capacity})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col">
                      {visibleDays.map((day) => {
                        const index = DAYS.indexOf(day);
                        const today = index === todayIndex;
                        const lessons = room.days[day] ?? [];
                        return (
                          <div
                            key={day}
                            className={cn(
                              'flex border-b border-line/60 last:border-b-0',
                              today && 'bg-[var(--sh-sched-today-row)]',
                            )}
                            style={{ height: ROW_H }}
                          >
                            <div
                              style={{
                                width: DAY_W,
                                minWidth: DAY_W,
                                position: 'sticky',
                                left: ROOM_W,
                                zIndex: 9,
                              }}
                              className="sg-sticky shrink-0 border-e border-line"
                            >
                              <div
                                className={cn(
                                  'flex h-full flex-col items-center justify-center px-1',
                                  today && 'bg-[var(--sh-sched-today-cell)]',
                                )}
                                title={t(`dashboard.schedule.days.${DAY_NAMES[index]}`)}
                              >
                                <span
                                  className={cn(
                                    'block text-[11px] leading-4 font-semibold',
                                    today ? 'text-[var(--sh-sched-today-ink)]' : 'text-secondary',
                                    matchedDays.has(day) && 'sg-mark',
                                  )}
                                >
                                  {t(`dashboard.schedule.dayShort.${DAY_NAMES[index]}`)}
                                </span>
                                {today && (
                                  <span
                                    style={{ fontSize: 10 }}
                                    className="block leading-4 text-[var(--sh-sched-today)]"
                                  >
                                    {t('dashboard.schedule.today')}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div
                              className="relative"
                              style={{
                                width: visibleSlots.length * SLOT_W,
                                minWidth: visibleSlots.length * SLOT_W,
                                height: ROW_H,
                                backgroundImage: `repeating-linear-gradient(to right, transparent 0, transparent ${SLOT_W - 1}px, color-mix(in srgb, var(--sh-line) 60%, transparent) ${SLOT_W - 1}px, color-mix(in srgb, var(--sh-line) 60%, transparent) ${SLOT_W}px)`,
                              }}
                            >
                              {today && (
                                <div className="pointer-events-none absolute inset-0 bg-[var(--sh-sched-today-lane)]" />
                              )}
                              {lessons.map((g) => {
                                const capacity = g.custom_capacity ?? room.capacity;
                                const percent =
                                  capacity > 0
                                    ? Math.round((activeCount(g) / capacity) * 100)
                                    : null;
                                const colors = cardColors(
                                  g.group_color || thresholdColor(thresholds, percent),
                                  dark,
                                );
                                const style = {
                                  left: slotIndex(g.start_time, visibleSlots) * SLOT_W + 3,
                                  width: slotSpan(g.start_time, g.end_time) * SLOT_W - 6,
                                  top: 5,
                                  bottom: 5,
                                  overflow: 'hidden',
                                  '--sg-c': colors.borderLeft,
                                };
                                const card = (
                                  <div
                                    style={{
                                      backgroundColor: colors.cardBg,
                                      borderInlineStartColor: colors.borderLeft,
                                    }}
                                    className="group relative flex h-full flex-col justify-center gap-1 rounded-lg border-s-[3px] px-2 py-1.5"
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <div className="@container flex min-w-0 flex-1 items-center overflow-hidden">
                                        {slot(cardSlots[0], g, colors, capacity)}
                                      </div>
                                      <div className="flex max-w-[75%] shrink-0 items-center gap-1">
                                        {slot(cardSlots[1], g, colors, capacity)}
                                      </div>
                                    </div>
                                    {[2, 4].map((first) => (
                                      <div key={first} className="flex items-center gap-1">
                                        <div className="@container flex min-w-0 flex-1 items-center overflow-hidden">
                                          {slot(cardSlots[first], g, colors, capacity)}
                                        </div>
                                        <div className="flex max-w-[50%] min-w-0 shrink-0 items-center justify-end overflow-hidden">
                                          {slot(cardSlots[first + 1], g, colors, capacity)}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                );
                                return (
                                  <Link
                                    key={g.id}
                                    to={branchPath(urlBranchId, `groups/${g.id}`)}
                                    className="sg-card absolute rounded-lg shadow"
                                    style={style}
                                    data-gid={g.id}
                                  >
                                    {card}
                                  </Link>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <HoverTip containerRef={gridRef} />
          </>
        )}
      </div>

      {branches.length > 1 && (
        <div className="hide-scrollbar flex shrink-0 flex-wrap items-center gap-2 overflow-x-auto">
          <SegmentedControl
            size="m"
            className="inline-grid auto-cols-[minmax(92px,1fr)] grid-flow-col"
            value={branchId}
            onChange={switchBranch}
            options={branches.map((branch) => {
              const has = branchesWithLessons.has(branch.id);
              return {
                value: branch.id,
                label: (
                  <span
                    className="flex min-w-0 items-center justify-center gap-1.5"
                    title={branch.name}
                  >
                    {has && <span className="size-1.5 shrink-0 rounded-full bg-text-brand" />}
                    <span className={cn('truncate', has && 'font-bold text-text-brand')}>
                      {branch.name}
                    </span>
                  </span>
                ),
              };
            })}
          />
        </div>
      )}

      <FilterPanel
        panel={panel}
        anchorRef={searchRef}
        schema={schema}
        filter={filter}
        facets={facets}
        noun={noun}
      />
    </div>
  );

  return fullscreen ? createPortal(content, document.body) : content;
}
