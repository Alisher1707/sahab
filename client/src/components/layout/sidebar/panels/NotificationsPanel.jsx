import { CheckCheck, ExternalLink, Settings } from 'lucide-react';
import { Suspense, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { NotificationList } from '@/components/notifications/NotificationList';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Tabs } from '@/components/ui/Tabs';
import { BRANCH_PAGES } from '@/config/routes';
import {
  useNotificationActions,
  useNotificationFeed,
  useNotificationSummary,
} from '@/hooks/useNotifications';

const UNREAD = { is_read: false };
const ALL = {};

function NotificationsPanelContent({ onNavigate }) {
  const { t } = useTranslation('notification');
  const [tab, setTab] = useState('all');
  const scrollRef = useRef(null);
  const { data: summary } = useNotificationSummary();
  const feed = useNotificationFeed(tab === 'unread' ? UNREAD : ALL, tab !== 'activity');
  const actions = useNotificationActions(onNavigate);
  const unread = summary?.unread ?? 0;

  return (
    <div className="flex h-full w-[360px] flex-col">
      <header className="shrink-0 px-4 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <h2 className="m-0 flex-1 text-[20px] leading-6 font-semibold">{t('title')}</h2>
          <Button
            variant="flat"
            size="s"
            iconOnly
            disabled={unread === 0}
            loading={actions.isMarkingAll}
            title={t('actions.markAllRead')}
            aria-label={t('actions.markAllRead')}
            onClick={actions.markAllRead}
          >
            <CheckCheck size={16} />
          </Button>
          <Button
            variant="flat"
            size="s"
            iconOnly
            title={t('actions.settings')}
            aria-label={t('actions.settings')}
            onClick={() => onNavigate(BRANCH_PAGES.notificationSettings)}
          >
            <Settings size={16} />
          </Button>
        </div>
        <Tabs
          size="s"
          className="mt-1"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'all', label: t('tabs.all') },
            { value: 'unread', label: t('tabs.unread'), counter: unread || undefined },
            { value: 'activity', label: t('tabs.activity') },
          ]}
        />
      </header>

      <div ref={scrollRef} className="min-h-0 flex-1 thin-scrollbar overflow-y-auto">
        {tab === 'activity' ? (
          <div className="px-6 py-12 text-center">
            <span className="block text-[13px] font-semibold">{t('import.emptyTitle')}</span>
            <span className="text-[13px] text-secondary">{t('import.emptyHint')}</span>
          </div>
        ) : (
          <NotificationList
            compact
            scrollRoot={scrollRef}
            items={feed.items}
            isLoading={feed.isLoading}
            hasNextPage={feed.hasNextPage}
            isFetchingNextPage={feed.isFetchingNextPage}
            onLoadMore={feed.fetchNextPage}
            onOpen={actions.open}
            onDelete={actions.remove}
            emptyTitle={t(tab === 'unread' ? 'empty.unreadTitle' : 'empty.title')}
            emptyHint={t(tab === 'unread' ? 'empty.unreadHint' : 'empty.hint')}
          />
        )}
      </div>

      {tab !== 'activity' && (
        <footer className="shrink-0 border-t border-line p-2">
          <Button
            variant="flat"
            size="m"
            fullWidth
            className="text-primary"
            onClick={() => onNavigate(BRANCH_PAGES.notifications)}
          >
            {t('actions.viewAll')}
            <ExternalLink size={14} aria-hidden="true" />
          </Button>
        </footer>
      )}
    </div>
  );
}

/** Bildirishnomalar paneli (360px) */
export function NotificationsPanel(props) {
  return (
    <Suspense
      fallback={
        <div className="flex h-24 w-[360px] items-center justify-center text-secondary">
          <Spinner />
        </div>
      }
    >
      <NotificationsPanelContent {...props} />
    </Suspense>
  );
}
