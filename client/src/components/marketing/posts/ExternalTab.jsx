import { Globe, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { toast } from '@/components/ui/toast';
import { usePublishedPosts, useSyncPublished } from '@/hooks/useMarketing';
import { formatDateDot } from '@/utils/date';

import { NetworkIcon } from './NetworkIcon';
import { errorText, timeOf } from './postUtils';

const DAYS = [30, 90, 365];

/** "Tarmoqda joylanganlar": Sahabdan tashqarida joylangan postlar (prod `Hn`) */
export function ExternalTab() {
  const { t } = useTranslation('marketing-posts');
  const [days, setDays] = useState(30);
  const { data, isLoading } = usePublishedPosts();
  const sync = useSyncPublished();
  const [now] = useState(Date.now);
  const since = now - days * 864e5;
  const items = (data?.data?.items ?? []).filter(
    (item) => new Date(item.published_at).getTime() >= since,
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="grow text-[12px] text-secondary">{t('external.hint')}</span>
        <SegmentedControl
          value={days}
          onChange={setDays}
          options={DAYS.map((value) => ({ value, label: t('external.days', { count: value }) }))}
        />
        <Button
          size="l"
          loading={sync.isPending}
          onClick={() =>
            sync.mutate(undefined, {
              onSuccess: () => toast.success(t('external.synced')),
              onError: (error) => toast.error(errorText(error)),
            })
          }
        >
          <RefreshCw size={14} />
          {sync.isPending ? t('external.loading') : t('external.refresh')}
        </Button>
      </div>
      {isLoading ? (
        <span className="h-40 animate-pulse rounded-xl bg-generic" />
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-12 text-center">
          <Globe size={20} className="text-hint" />
          <span className="text-[14px] font-semibold">{t('external.empty')}</span>
          <span className="max-w-md text-[13px] text-secondary">{t('external.emptyHint')}</span>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <a
              key={item.id}
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="flex flex-col gap-2 overflow-hidden rounded-xl bg-generic p-2 hover:bg-generic-hover"
            >
              {item.thumbnail_url && (
                <img
                  src={item.thumbnail_url}
                  alt=""
                  className="aspect-square w-full rounded-lg object-cover"
                />
              )}
              <span className="flex items-center gap-1.5 text-[12px] text-secondary">
                <NetworkIcon network={item.network} size={12} />
                {formatDateDot(new Date(item.published_at))} {timeOf(new Date(item.published_at))}
                <span className="ms-auto">{t(`mediaType.${item.media_type ?? 'other'}`)}</span>
              </span>
              <span className="line-clamp-3 text-[13px]">{item.caption}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
