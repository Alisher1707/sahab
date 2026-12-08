import { FileText, Lightbulb, Plus, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormModal } from '@/components/ui/FormModal';
import { toast } from '@/components/ui/toast';
import { useAcceptSuggestion, useDismissSuggestion } from '@/hooks/useMarketing';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { formatDateDot } from '@/utils/date';

import { NetworkIcon } from './NetworkIcon';
import {
  STATUS_BAR,
  STATUS_TONE,
  dayKey,
  errorText,
  monthGrid,
  parseMonth,
  postDate,
  timeOf,
} from './postUtils';

const VISIBLE = 3;

/** Post rasmi yoki matn belgisi */
export function PostThumb({ post, className }) {
  if (post.thumbnail_url) {
    return (
      <img
        src={post.thumbnail_url}
        alt=""
        loading="lazy"
        className={cn('shrink-0 rounded-md object-cover', className)}
      />
    );
  }
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-md bg-generic text-hint',
        className,
      )}
    >
      <FileText size={14} />
    </span>
  );
}

/** Kalendardagi post kartochkasi (prod `Ls`) */
function PostChip({ post, onOpen }) {
  const { t } = useTranslation('marketing-posts');
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onOpen(post.id);
      }}
      title={t(`status.${post.status}`)}
      className="relative flex w-full items-center gap-1.5 overflow-hidden rounded-lg bg-[var(--sh-float)] py-1 ps-2 pe-1 text-start shadow-[0_0_0_1px_var(--sh-line)] transition-colors hover:shadow-[0_0_0_1px_var(--sh-line-hover)]"
    >
      <span className={cn('absolute inset-y-0 start-0 w-[3px]', STATUS_BAR[post.status])} />
      <PostThumb post={post} className="size-7" />
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1">
          <span className="text-[12px] font-semibold tabular-nums">{timeOf(postDate(post))}</span>
          {post.networks.map((network) => (
            <NetworkIcon key={network} network={network} size={11} />
          ))}
        </span>
        <span className="truncate text-[12px] text-secondary">
          {post.text.trim() || t(`kinds.${post.kind}`)}
        </span>
      </span>
    </button>
  );
}

/** Sahab taklifi: yangi guruh yoki bayram uchun tayyor matn (prod `Kn`) */
function SuggestionChip({ suggestion, month, onAccepted }) {
  const { t } = useTranslation('marketing-posts');
  const accept = useAcceptSuggestion();
  const dismiss = useDismissSuggestion();
  return (
    <div className="flex flex-col gap-1 rounded-lg border border-dashed border-text-brand/50 bg-selection/40 px-2 py-1.5">
      <span className="flex items-center gap-1 text-[11px] font-semibold text-text-brand">
        <Sparkles size={11} />
        {t('calendar.suggestion')}
      </span>
      <span className="line-clamp-2 text-[12px]">{suggestion.title}</span>
      <span className="flex flex-wrap gap-1">
        <Button
          variant="flat-action"
          size="s"
          loading={accept.isPending}
          onClick={(event) => {
            event.stopPropagation();
            // Karta ro'yxatdan chiqib ketsa ham post oynasi ochilsin (mutate callback'i ishlamay qoladi)
            accept
              .mutateAsync({ id: suggestion.id, month })
              .then((response) => onAccepted(response.data.id))
              .catch((error) => toast.error(errorText(error)));
          }}
        >
          {t('calendar.acceptSuggestion')}
        </Button>
        <Button
          variant="flat"
          size="s"
          iconOnly
          title={t('calendar.dismissSuggestion')}
          aria-label={t('calendar.dismissSuggestion')}
          loading={dismiss.isPending}
          onClick={(event) => {
            event.stopPropagation();
            dismiss.mutate(suggestion.id, { onError: (error) => toast.error(errorText(error)) });
          }}
        >
          <X size={12} />
        </Button>
      </span>
    </div>
  );
}

/** Oylik kalendar (prod `Gn`): kun bosilsa — o'sha kunga yangi post */
export function PostCalendar({ month, posts, suggestions, onOpen, onCreate }) {
  const { t } = useTranslation('marketing-posts');
  const today = useToday();
  const [dayOpen, setDayOpen] = useState(null);
  const current = parseMonth(month).getMonth();
  const weekdays = t('calendar.weekdays').split(',');
  const byDay = new Map();
  posts.forEach((post) => {
    const key = dayKey(postDate(post));
    byDay.set(key, [...(byDay.get(key) ?? []), post]);
  });
  const suggestionsByDay = new Map();
  suggestions.forEach((item) => {
    suggestionsByDay.set(item.date, [...(suggestionsByDay.get(item.date) ?? []), item]);
  });
  const todayKey = dayKey(today);
  const dayPosts = dayOpen ? (byDay.get(dayOpen) ?? []) : [];

  return (
    <div className="thin-scrollbar overflow-x-auto">
      <div className="grid min-w-[840px] grid-cols-7 gap-1">
        {weekdays.map((name) => (
          <span key={name} className="px-2 py-1 text-[12px] text-secondary">
            {name}
          </span>
        ))}
        {monthGrid(month).map((date) => {
          const key = dayKey(date);
          const items = byDay.get(key) ?? [];
          const ideas = suggestionsByDay.get(key) ?? [];
          const outside = date.getMonth() !== current;
          const past = key < todayKey;
          return (
            <div
              key={key}
              role="button"
              tabIndex={0}
              aria-label={t('calendar.newOnDay', { date: formatDateDot(date) })}
              onClick={() => !past && onCreate(date)}
              onKeyDown={(event) => event.key === 'Enter' && !past && onCreate(date)}
              className={cn(
                'group flex min-h-[124px] flex-col gap-1 rounded-xl p-1.5 transition-colors',
                outside ? 'bg-generic/40' : 'bg-generic',
                !past && 'cursor-pointer hover:bg-generic-hover',
              )}
            >
              <span className="flex items-center justify-between px-0.5">
                <span
                  className={cn(
                    'flex size-6 items-center justify-center rounded-full text-[12px] tabular-nums',
                    key === todayKey
                      ? 'bg-brand font-semibold text-white'
                      : outside
                        ? 'text-hint'
                        : 'text-secondary',
                  )}
                >
                  {date.getDate()}
                </span>
                {!past && (
                  <Plus
                    size={14}
                    className="text-hint opacity-0 transition-opacity group-hover:opacity-100"
                  />
                )}
              </span>
              {items.slice(0, VISIBLE).map((post) => (
                <PostChip key={post.id} post={post} onOpen={onOpen} />
              ))}
              {items.length > VISIBLE && (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setDayOpen(key);
                  }}
                  className="px-1 text-start text-[12px] text-text-brand hover:underline"
                >
                  {t('calendar.more', { count: items.length - VISIBLE })}
                </button>
              )}
              {ideas.map((item) => (
                <SuggestionChip key={item.id} suggestion={item} month={month} onAccepted={onOpen} />
              ))}
            </div>
          );
        })}
      </div>
      {dayOpen && (
        <FormModal
          size="s"
          title={formatDateDot(new Date(`${dayOpen}T00:00:00`))}
          onClose={() => setDayOpen(null)}
        >
          <div className="flex flex-col gap-1.5">
            {dayPosts.map((post) => (
              <PostChip
                key={post.id}
                post={post}
                onOpen={(id) => {
                  setDayOpen(null);
                  onOpen(id);
                }}
              />
            ))}
          </div>
        </FormModal>
      )}
    </div>
  );
}

const METRIC_KEYS = ['reach', 'likes', 'comments'];

/** Ro'yxat ko'rinishi (prod `Xn`) */
export function PostList({ posts, loading, onOpen }) {
  const { t } = useTranslation('marketing-posts');
  if (loading && posts.length === 0) {
    return <span className="h-40 animate-pulse rounded-xl bg-generic" />;
  }
  if (posts.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center text-secondary">
        <Lightbulb size={20} />
        <span className="text-[13px]">{t('summary', { count: 0 })}</span>
      </div>
    );
  }
  return (
    <div className="thin-scrollbar overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-[13px]">
        <thead>
          <tr className="text-[12px] text-secondary">
            <th className="px-3 py-2 text-start font-normal">{t('list.date')}</th>
            <th className="px-3 py-2 text-start font-normal">{t('list.image')}</th>
            <th className="px-3 py-2 text-start font-normal">{t('list.text')}</th>
            <th className="px-3 py-2 text-start font-normal">{t('list.networks')}</th>
            <th className="px-3 py-2 text-start font-normal">{t('list.metrics')}</th>
          </tr>
        </thead>
        <tbody>
          {[...posts].reverse().map((post) => {
            const date = postDate(post);
            const metrics = post.targets.reduce((sum, target) => {
              METRIC_KEYS.forEach((key) => {
                sum[key] = (sum[key] ?? 0) + Number(target.metrics?.[key] ?? 0);
              });
              return sum;
            }, {});
            const hasMetrics = METRIC_KEYS.some((key) => metrics[key] > 0);
            return (
              <tr
                key={post.id}
                onClick={() => onOpen(post.id)}
                className="cursor-pointer border-t border-line hover:bg-simple-hover"
              >
                <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                  {formatDateDot(date)} <span className="text-secondary">{timeOf(date)}</span>
                </td>
                <td className="px-3 py-2">
                  <PostThumb post={post} className="size-10" />
                </td>
                <td className="max-w-[360px] px-3 py-2">
                  <span className="line-clamp-2">
                    {post.text.trim() || t(`kinds.${post.kind}`)}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <span className="flex flex-wrap items-center gap-1.5">
                    {post.networks.map((network) => (
                      <NetworkIcon key={network} network={network} />
                    ))}
                    <Badge tone={STATUS_TONE[post.status]}>{t(`status.${post.status}`)}</Badge>
                  </span>
                </td>
                <td className="px-3 py-2 text-[12px] whitespace-nowrap text-secondary">
                  {hasMetrics
                    ? [
                        t('metrics.reachShort', { n: metrics.reach }),
                        t('metrics.likesShort', { n: metrics.likes }),
                        t('metrics.commentsShort', { n: metrics.comments }),
                      ].join(' · ')
                    : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
