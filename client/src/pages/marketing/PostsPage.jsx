import { CalendarDays, ChevronLeft, ChevronRight, List, Megaphone, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { ExternalTab } from '@/components/marketing/posts/ExternalTab';
import { PostCalendar, PostList } from '@/components/marketing/posts/PostCalendar';
import { PostEditor } from '@/components/marketing/posts/PostEditor';
import { TemplatesTab } from '@/components/marketing/posts/TemplatesTab';
import { dayKey, monthKey, parseMonth } from '@/components/marketing/posts/postUtils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Tabs } from '@/components/ui/Tabs';
import { useBestTime, usePostLimits, usePosts, useSuggestions } from '@/hooks/useMarketing';
import { useToday } from '@/hooks/useToday';

const TABS = ['posts', 'external', 'templates'];
const LIMIT_WARNING = 5;

/** Marketing → Postlar (prod `/marketing/posts`): kalendar, ro'yxat, tashqi postlar, shablonlar */
export default function PostsPage() {
  const { t } = useTranslation('marketing-posts');
  const today = useToday();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'posts';
  const month = /^\d{4}-\d{2}$/.test(searchParams.get('month') ?? '')
    ? searchParams.get('month')
    : monthKey(today);
  const view = searchParams.get('view') === 'list' ? 'list' : 'calendar';
  const open = searchParams.get('post');
  const newDate = searchParams.get('date');

  const update = (changes, options = { replace: true }) =>
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(changes).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      return next;
    }, options);

  const { data, isLoading } = usePosts({ month });
  const { data: suggestionsData } = useSuggestions(month);
  const { data: limitsData } = usePostLimits();
  const { data: bestData } = useBestTime();
  const posts = data?.data?.items ?? [];
  const suggestions = suggestionsData?.data?.items ?? [];
  const limits = limitsData?.data;
  const isCurrent = month === monthKey(today);
  const monthDate = parseMonth(month);
  const months = t('calendar.months').split(',');

  const shiftMonth = (delta) => {
    const next = new Date(monthDate.getFullYear(), monthDate.getMonth() + delta, 1);
    update({ month: monthKey(next) === monthKey(today) ? null : monthKey(next) });
  };
  const openPost = (id) => update({ post: id, date: null }, { replace: false });
  const createPost = (date) =>
    update({ post: 'new', date: date ? dayKey(date) : null }, { replace: false });
  const closeEditor = () => update({ post: null, date: null });

  return (
    <div className="flex min-h-full flex-col gap-4">
      <PageHead
        icon={Megaphone}
        title={t('title')}
        subtitle={t('subtitle')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {limits && (
              <span title={t('limits.hint', { api: limits.api_limit })}>
                <Badge tone={limits.remaining <= LIMIT_WARNING ? 'warning' : 'neutral'}>
                  {t('limits.label', { used: limits.published_today, max: limits.daily_limit })}
                </Badge>
              </span>
            )}
            <Button variant="action" size="l" onClick={() => createPost(null)}>
              <Plus size={16} />
              {t('newPost')}
            </Button>
          </div>
        }
      >
        <Tabs
          value={tab}
          onChange={(value) => update({ tab: value === 'posts' ? null : value })}
          items={TABS.map((value) => ({ value, label: t(`tabs.${value}`) }))}
        />
      </PageHead>

      <div className="flex min-h-0 flex-1 flex-col gap-3 rounded-2xl bg-glass p-3 md:p-4">
        {tab === 'posts' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="l" iconOnly aria-label={t('prevMonth')} onClick={() => shiftMonth(-1)}>
                <ChevronLeft size={14} />
              </Button>
              <span className="min-w-[150px] text-center text-[15px] font-semibold">
                {months[monthDate.getMonth()]} {monthDate.getFullYear()}
              </span>
              <Button size="l" iconOnly aria-label={t('nextMonth')} onClick={() => shiftMonth(1)}>
                <ChevronRight size={14} />
              </Button>
              {!isCurrent && (
                <Button variant="flat" size="l" onClick={() => update({ month: null })}>
                  {t('today')}
                </Button>
              )}
              <span className="grow text-[12px] text-secondary">
                {t('summary', { count: posts.length })}
                {suggestions.length > 0 &&
                  ` · ${t('suggestionsCount', { count: suggestions.length })}`}
              </span>
              <SegmentedControl
                value={view}
                onChange={(value) => update({ view: value === 'calendar' ? null : value })}
                options={[
                  {
                    value: 'calendar',
                    label: (
                      <span className="flex items-center gap-1">
                        <CalendarDays size={14} />
                        {t('views.calendar')}
                      </span>
                    ),
                  },
                  {
                    value: 'list',
                    label: (
                      <span className="flex items-center gap-1">
                        <List size={14} />
                        {t('views.list')}
                      </span>
                    ),
                  },
                ]}
              />
            </div>
            {view === 'calendar' ? (
              <PostCalendar
                month={month}
                posts={posts}
                suggestions={suggestions}
                onOpen={openPost}
                onCreate={createPost}
              />
            ) : (
              <PostList posts={posts} loading={isLoading} onOpen={openPost} />
            )}
          </>
        )}
        {tab === 'external' && <ExternalTab />}
        {tab === 'templates' && <TemplatesTab />}
      </div>

      {open && (
        <PostEditor
          key={open}
          postId={open === 'new' ? null : open}
          initialDate={open === 'new' && newDate ? `${newDate}T00:00:00` : null}
          bestTime={bestData?.data?.best_time ?? null}
          onClose={closeEditor}
          onCreated={(id) => update({ post: id, date: null })}
        />
      )}
    </div>
  );
}
