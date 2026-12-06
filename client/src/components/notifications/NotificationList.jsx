import { Bell, MapPin, Trash2 } from 'lucide-react';
import { createElement, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useRelativeTime } from '@/hooks/useRelativeTime';
import { cn } from '@/utils/cn';

import { notificationIcon, notificationTone } from './notificationIcons';

const GROUP_ORDER = ['today', 'yesterday', 'week', 'older'];

const dayStart = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

function groupOf(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'older';
  const days = Math.round((dayStart(new Date()) - dayStart(date)) / 864e5);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return days < 7 ? 'week' : 'older';
}

function NotificationItem({ notification, onOpen, onDelete, showBranch, compact }) {
  const { t } = useTranslation('notification');
  const relative = useRelativeTime();
  const tone = notificationTone(notification.event, notification.level);
  const icon = createElement(notificationIcon(notification.event, notification.category), {
    size: 18,
  });
  const unread = !notification.is_read;
  const branch = showBranch ? notification.branch_name : null;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(notification)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen(notification);
        }
      }}
      className={cn(
        'group relative flex w-full cursor-pointer gap-3 rounded-xl text-start transition-colors outline-none',
        'focus-visible:ring-2 focus-visible:ring-brand',
        compact ? 'px-3 py-2.5' : 'px-4 py-3',
        unread
          ? 'bg-selection hover:bg-[color-mix(in_srgb,var(--sh-brand)_18%,transparent)]'
          : 'hover:bg-hover',
      )}
    >
      {unread && (
        <span
          aria-hidden="true"
          className="absolute start-0 top-2 bottom-2 w-[3px] rounded-full"
          style={{ background: `color-mix(in srgb, ${tone} 80%, transparent)` }}
        />
      )}
      <span
        aria-hidden="true"
        className="flex size-[34px] shrink-0 items-center justify-center rounded-[11px] bg-[var(--sh-icon-bg)] shadow-[inset_0_0_0_1px_var(--sh-glass-line),0_6px_16px_-10px_rgba(30,41,99,0.4)]"
        style={{ color: tone }}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <span className="block min-w-0 text-[13px] leading-snug font-semibold break-words">
          {notification.title}
        </span>
        {notification.body && (
          <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug break-words text-secondary">
            {notification.body}
          </span>
        )}
        {branch && (
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-hover px-1.5 py-0.5 text-[11px] font-medium text-secondary">
              <MapPin size={11} aria-hidden="true" />
              <span className="truncate">{branch}</span>
            </span>
          </div>
        )}
      </div>
      <div className="relative flex shrink-0 items-center gap-1 self-center">
        <span className="text-[11px] whitespace-nowrap text-secondary transition-opacity md:group-focus-within:opacity-0 md:group-hover:opacity-0">
          {relative(notification.created_at)}
        </span>
        <Button
          variant="flat"
          size="s"
          iconOnly
          aria-label={t('actions.delete')}
          className="opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-60 md:absolute md:end-0 md:top-1/2 md:-translate-y-1/2"
          onClick={(event) => {
            event.stopPropagation();
            onDelete(notification.id);
          }}
        >
          <Trash2 size={14} />
        </Button>
      </div>
    </div>
  );
}

function SkeletonRow({ compact }) {
  return (
    <div className={compact ? 'px-3 py-2.5' : 'px-4 py-3'}>
      <div className="flex animate-pulse gap-3">
        <div className="size-9 shrink-0 rounded-lg bg-hover" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-3 w-3/4 rounded bg-hover" />
          <div className="h-3 w-1/2 rounded bg-hover" />
        </div>
      </div>
    </div>
  );
}

/**
 * Kunlar bo'yicha guruhlangan ro'yxat: Bugun / Kecha / Shu hafta / Oldinroq.
 * `compact` — yon panel uchun; aks holda sahifa ko'rinishi (ajratuvchi chiziqlar bilan).
 * Ro'yxat oxiriga yetilganda `onLoadMore` chaqiriladi (cheksiz scroll).
 */
export function NotificationList({
  items,
  isLoading,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onOpen,
  onDelete,
  showBranch = false,
  compact = false,
  emptyTitle,
  emptyHint,
  scrollRoot,
}) {
  const { t } = useTranslation('notification');
  const sentinel = useRef(null);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage || !onLoadMore) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onLoadMore();
      },
      { root: scrollRoot?.current ?? null, rootMargin: '200px' },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, onLoadMore, items.length, scrollRoot]);

  if (isLoading) {
    return (
      <div className="py-1">
        {[0, 1, 2, 3].map((i) => (
          <SkeletonRow key={i} compact={compact} />
        ))}
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-hover text-secondary">
          <Bell size={22} aria-hidden="true" />
        </span>
        <span className="text-[13px] font-semibold">{emptyTitle ?? t('empty.title')}</span>
        <span className="text-[13px] text-secondary">{emptyHint ?? t('empty.hint')}</span>
      </div>
    );
  }

  const groups = GROUP_ORDER.map((key) => ({
    key,
    items: items.filter((n) => groupOf(n.created_at) === key),
  })).filter((g) => g.items.length);

  return (
    <div className="py-1">
      {groups.map((group) => (
        <section key={group.key}>
          <div
            className={cn(
              'sticky top-0 z-[1] bg-[color-mix(in_srgb,var(--sh-base-bg)_95%,transparent)] py-1.5 backdrop-blur-sm',
              compact ? 'px-3' : 'px-4',
            )}
          >
            <span className="text-[11px] font-semibold tracking-wide text-secondary uppercase">
              {t(`groups.${group.key}`)}
            </span>
          </div>
          <div className={compact ? 'space-y-0.5 px-1' : 'divide-y divide-line px-2'}>
            {group.items.map((n) => (
              <NotificationItem
                key={n.id}
                notification={n}
                onOpen={onOpen}
                onDelete={onDelete}
                showBranch={showBranch}
                compact={compact}
              />
            ))}
          </div>
        </section>
      ))}
      <div ref={sentinel} className="h-4" />
      {isFetchingNextPage && (
        <div className="flex justify-center py-3 text-secondary">
          <Spinner />
        </div>
      )}
    </div>
  );
}
