import { CheckCheck, ExternalLink, Settings } from 'lucide-react';
import { Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { NotificationList } from '@/components/notifications/NotificationList';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import {
  useDeleteNotification,
  useMarkNotificationsRead,
  useNotifications,
  useNotificationSummary,
} from '@/hooks/useNotifications';
import { cn } from '@/utils/cn';

const TABS = ['all', 'unread', 'activity'];

function NotificationsPanelContent({ onNavigate }) {
  const { t } = useTranslation('notification');
  const [tab, setTab] = useState('all');
  const { data: summary } = useNotificationSummary();
  const { data, isLoading } = useNotifications(tab === 'unread', tab !== 'activity');
  const markRead = useMarkNotificationsRead();
  const remove = useDeleteNotification();
  const unread = summary?.unread ?? 0;

  const open = (notification) => {
    if (!notification.is_read) markRead.mutate([notification.id]);
    if (notification.link) onNavigate(notification.link);
  };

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
            loading={markRead.isPending}
            title={t('actions.markAllRead')}
            aria-label={t('actions.markAllRead')}
            onClick={() => markRead.mutate('all')}
          >
            <CheckCheck size={16} />
          </Button>
          <Button
            variant="flat"
            size="s"
            iconOnly
            title={t('actions.settings')}
            aria-label={t('actions.settings')}
            onClick={() => onNavigate('notifications/settings')}
          >
            <Settings size={16} />
          </Button>
        </div>
        <div role="tablist" className="mt-1 flex gap-1">
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-[550] transition-colors',
                tab === key
                  ? 'bg-[var(--sh-seg-on)] text-primary'
                  : 'text-secondary hover:text-primary',
              )}
            >
              {t(`tabs.${key}`)}
              {key === 'unread' && unread > 0 && (
                <span className="text-[11px] text-secondary">{unread}</span>
              )}
            </button>
          ))}
        </div>
      </header>

      <div className="min-h-0 flex-1 thin-scrollbar overflow-y-auto">
        {tab === 'activity' ? (
          <div className="px-6 py-12 text-center">
            <span className="block text-[13px] font-semibold">{t('import.emptyTitle')}</span>
            <span className="text-[13px] text-secondary">{t('import.emptyHint')}</span>
          </div>
        ) : (
          <NotificationList
            items={data?.results ?? []}
            isLoading={isLoading}
            onOpen={open}
            onDelete={(id) => remove.mutate(id)}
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
            onClick={() => onNavigate('notifications')}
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
