import { Bell, Check, Search, Settings, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { NotificationList } from '@/components/notifications/NotificationList';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { TextInput } from '@/components/ui/TextInput';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import {
  useClearNotifications,
  useNotificationActions,
  useNotificationEvents,
  useNotificationFeed,
  useNotificationSummary,
} from '@/hooks/useNotifications';

/** Bildirishnomalar sahifasi: tablar, bo'lim filtri, qidiruv va cheksiz ro'yxat */
export default function NotificationsPage() {
  const { t } = useTranslation(['notification', 'common']);
  const navigate = useNavigate();
  const branchId = useBranchId();
  const [tab, setTab] = useState('all');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const query = useDebouncedValue(search.trim());

  const { data: summary } = useNotificationSummary();
  const { data: events } = useNotificationEvents();
  const clear = useClearNotifications();
  const unread = summary?.unread ?? 0;

  const params = useMemo(
    () => ({
      ...(tab === 'unread' ? { is_read: false } : {}),
      ...(category ? { category } : {}),
      ...(query ? { search: query } : {}),
    }),
    [tab, category, query],
  );
  const feed = useNotificationFeed(params);
  const actions = useNotificationActions((page) => navigate(branchPath(branchId, page)));

  const categoryOptions = useMemo(
    () => [
      { value: '', label: t('filters.allCategories') },
      ...(events?.categories ?? []).map((c) => ({
        value: c.code,
        label: t(`categories.${c.code}`, { defaultValue: c.label }),
      })),
    ],
    [events, t],
  );

  const clearRead = () =>
    clear.mutate(false, {
      onSettled: () => setConfirmOpen(false),
    });

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        icon={Bell}
        title={t('title')}
        subtitle={t('subtitle', { total: summary?.total ?? feed.total, unread })}
        actions={
          <>
            <Button
              size="head"
              disabled={unread === 0}
              loading={actions.isMarkingAll}
              onClick={actions.markAllRead}
            >
              <Check size={16} aria-hidden="true" />
              <span className="max-sm:hidden">{t('actions.markAllRead')}</span>
            </Button>
            <Button size="head" loading={clear.isPending} onClick={() => setConfirmOpen(true)}>
              <Trash2 size={16} aria-hidden="true" />
              <span className="max-sm:hidden">{t('actions.clearRead')}</span>
            </Button>
            <Button
              size="head"
              onClick={() => navigate(branchPath(branchId, BRANCH_PAGES.notificationSettings))}
            >
              <Settings size={16} aria-hidden="true" />
              <span className="max-sm:hidden">{t('actions.settings')}</span>
            </Button>
          </>
        }
      />

      <section className="flex flex-col overflow-hidden rounded-[20px] glass-card">
        <div className="flex flex-wrap items-center gap-3 px-5 pt-3 pb-2">
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'all', label: t('tabs.all') },
              { value: 'unread', label: t('tabs.unread'), counter: unread || undefined },
            ]}
          />
          <div className="flex-1" />
          <Select
            size="m"
            className="w-[200px]"
            value={category}
            onChange={setCategory}
            options={categoryOptions}
            ariaLabel={t('filters.allCategories')}
          />
          <div className="w-full sm:w-[260px]">
            <TextInput
              size="m"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('filters.searchPlaceholder')}
              aria-label={t('filters.searchPlaceholder')}
              startIcon={<Search size={15} aria-hidden="true" />}
              endContent={
                search && (
                  <Button
                    variant="flat"
                    size="s"
                    iconOnly
                    className="size-5"
                    aria-label={t('common:reset')}
                    onClick={() => setSearch('')}
                  >
                    <X size={14} />
                  </Button>
                )
              }
            />
          </div>
        </div>

        <NotificationList
          items={feed.items}
          isLoading={feed.isLoading}
          hasNextPage={feed.hasNextPage}
          isFetchingNextPage={feed.isFetchingNextPage}
          onLoadMore={feed.fetchNextPage}
          onOpen={actions.open}
          onDelete={actions.remove}
          showBranch
          emptyTitle={t(tab === 'unread' ? 'empty.unreadTitle' : 'empty.title')}
          emptyHint={t(tab === 'unread' ? 'empty.unreadHint' : 'empty.hint')}
        />
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title={t('common:confirmDialog.title')}
        message={t('confirm.clearRead')}
        confirmText={t('actions.clearRead')}
        danger
        loading={clear.isPending}
        onConfirm={clearRead}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );
}
