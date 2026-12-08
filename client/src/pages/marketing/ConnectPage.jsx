import { Plug } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import {
  TelegramCard,
  WebsiteCard,
  YoutubeCard,
} from '@/components/marketing/connect/ChannelCards';
import { InstagramCard, MetaCard } from '@/components/marketing/connect/MetaCards';
import {
  LeadFormsCard,
  LeaderCard,
  MarketingSettingsCard,
  SourcesCard,
} from '@/components/marketing/connect/SettingsCards';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast';
import { useProfile } from '@/hooks/useAccount';
import { useConnectOverview, useMetaConnectUrl, useYoutubeConnectUrl } from '@/hooks/useMarketing';

const errorText = (error) => error.response?.data?.message ?? error.message;

/** Rahbariyat (asoschi, rahbar) — "Rahbar kalitlari" faqat ularga ko'rinadi */
const LEADER_ROLES = ['admin', 'founder', 'ceo', 'director'];

/**
 * OAuth'dan qaytgandagi natija (?facebook=connected&pages=2 yoki ?youtube=error&reason=...):
 * xabar ko'rsatiladi va parametrlar manzildan olib tashlanadi.
 */
function useOAuthResult(param, countParam, texts) {
  const [searchParams, setSearchParams] = useSearchParams();
  const result = searchParams.get(param);
  useEffect(() => {
    if (!result) return;
    if (result === 'connected') {
      toast.success(texts.success, texts.count(Number(searchParams.get(countParam) ?? 0)));
    } else {
      toast.error(texts.error, searchParams.get('reason') ?? undefined);
    }
    const next = new URLSearchParams(searchParams);
    [param, countParam, 'reason'].forEach((key) => next.delete(key));
    setSearchParams(next, { replace: true });
    // Faqat natija paydo bo'lganda bir marta ishlaydi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
}

/** Marketing → Ulash (prod `/marketing/connect`) */
export default function ConnectPage() {
  const { t } = useTranslation('marketing-connect');
  const { data: profile } = useProfile();
  const { data, isLoading, isError, isFetching, refetch } = useConnectOverview();
  const metaUrl = useMetaConnectUrl();
  const youtubeUrl = useYoutubeConnectUrl();
  const canManage = true;
  const isLeader = LEADER_ROLES.includes(profile?.role);

  useOAuthResult('facebook', 'pages', {
    success: t('meta.toastConnected'),
    count: (n) => t('meta.toastPages', { n }),
    error: t('meta.toastError'),
  });
  useOAuthResult('youtube', 'channels', {
    success: t('youtube.toastConnected'),
    count: (n) => t('youtube.toastChannels', { n }),
    error: t('youtube.toastError'),
  });

  // OAuth oynasiga o'tish: qaytish manzili — shu sahifa
  const startOAuth = (mutation) => () =>
    mutation.mutate(`${window.location.origin}${window.location.pathname}`, {
      onSuccess: (response) => window.location.assign(response.data.url),
      onError: (error) => toast.error(errorText(error)),
    });
  const connectMeta = startOAuth(metaUrl);
  const connectYoutube = startOAuth(youtubeUrl);
  const overview = data?.data;

  let cards;
  if (isLoading) {
    cards = (
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((key) => (
          <span key={key} className="h-72 animate-pulse rounded-2xl bg-generic" />
        ))}
      </div>
    );
  } else if (isError || !overview) {
    cards = (
      <div className="sh-card flex flex-col items-center gap-3 px-5 py-10 text-center">
        <Plug size={22} className="text-text-danger" />
        <span className="text-[14px] font-semibold">{t('loadError')}</span>
        <Button size="m" loading={isFetching} onClick={() => refetch()}>
          {t('retry')}
        </Button>
      </div>
    );
  } else {
    cards = (
      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <MetaCard
          meta={overview.meta}
          canManage={canManage}
          onConnect={connectMeta}
          connecting={metaUrl.isPending}
        />
        <div className="flex flex-col gap-4">
          <InstagramCard
            meta={overview.meta}
            canManage={canManage}
            onConnect={connectMeta}
            connecting={metaUrl.isPending}
          />
          <div className="min-h-0 flex-1">
            <TelegramCard telegram={overview.telegram} canManage={canManage} />
          </div>
        </div>
        <WebsiteCard website={overview.website} />
        {overview.youtube && (
          <YoutubeCard
            youtube={overview.youtube}
            canManage={canManage}
            onConnect={connectYoutube}
            connecting={youtubeUrl.isPending}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHead icon={Plug} title={t('title')} subtitle={t('subtitle')} />
      {cards}
      <LeadFormsCard />
      <SourcesCard />
      <MarketingSettingsCard />
      {isLeader && <LeaderCard />}
    </div>
  );
}
