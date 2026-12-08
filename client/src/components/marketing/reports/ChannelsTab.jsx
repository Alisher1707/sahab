import { ChevronRight, Image } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { StatusBadge } from '@/components/marketing/CampaignTable';
import { SectionCard } from '@/components/ui/SectionCard';
import { useCampaignAds, useChannelCampaigns, useReportChannels } from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';

import { ReportLeadsModal, ReportTable } from './ReportTable';

/** Kanallar → kampaniyalar (yoki havolalar) → e'lonlar; raqam bosilsa — lidlar ro'yxati */
export function ChannelsTab({ period }) {
  const { t } = useTranslation('marketing-reports');
  const [channel, setChannel] = useState(null);
  const [campaign, setCampaign] = useState(null);
  const [leads, setLeads] = useState(null);

  const channels = useReportChannels(period);
  const campaigns = useChannelCampaigns(channel?.key, period);
  const ads = useCampaignAds(campaign?.id === 'none' ? null : campaign?.id, {
    ...period,
    ...(channel ? { channel: channel.key } : {}),
  });
  const info = channels.data?.data;
  const level = campaign ? 'ads' : channel ? 'campaigns' : 'channels';
  const isLinks = campaigns.data?.data?.kind === 'links';

  /** Lidlar oynasi filtri: joriy daraja + bosilgan qator + ustun */
  const openLeads = (row, metric) => {
    const filter = { ...period, metric };
    let title = row.label ?? row.name;
    if (level === 'channels') filter.channel = row.key;
    if (level === 'campaigns') {
      filter.channel = channel.key;
      filter[isLinks ? 'link' : 'campaign'] = row.id;
      title = row.name ?? (isLinks ? t('channels.noLinkHint') : t('channels.noCampaignHint'));
    }
    if (level === 'ads') {
      filter.channel = channel.key;
      filter.campaign = campaign.id;
      filter.ad = row.id;
      title = row.name ?? campaign.name;
    }
    setLeads({
      title: `${title} · ${t(`col.${metric === 'lead' ? 'leads' : metric === 'trial' ? 'trials' : metric}`)}`,
      filter,
    });
  };

  const crumbs = [
    {
      label: t('channels.root'),
      onClick: () => {
        setChannel(null);
        setCampaign(null);
      },
    },
    channel && { label: channel.label, onClick: () => setCampaign(null) },
    campaign && { label: campaign.name ?? t('channels.noCampaignHint') },
  ].filter(Boolean);

  let table;
  if (level === 'channels') {
    const rows = info?.rows ?? [];
    table = (
      <ReportTable
        firstHeader={t('col.channel')}
        sections={[
          { title: t('channels.paid'), rows: rows.filter((row) => row.kind === 'paid') },
          { title: t('channels.organic'), rows: rows.filter((row) => row.kind === 'organic') },
        ]}
        total={info?.total}
        empty={t('channels.empty')}
        onNumber={openLeads}
        renderName={(row) =>
          row.drill ? (
            <button
              type="button"
              onClick={() => setChannel(row)}
              className="inline-flex items-center gap-1 font-medium text-primary hover:text-text-brand"
            >
              {row.label}
              <ChevronRight size={14} className="text-hint" />
            </button>
          ) : (
            <span className="font-medium">{row.label}</span>
          )
        }
      />
    );
  } else if (level === 'campaigns') {
    const rows = campaigns.data?.data?.rows ?? [];
    table = (
      <ReportTable
        firstHeader={isLinks ? t('col.link') : t('col.campaign')}
        sections={[{ rows }]}
        empty={isLinks ? t('channels.noLinks') : t('channels.noCampaigns')}
        onNumber={openLeads}
        renderName={(row) => {
          if (row.id === 'none') {
            return (
              <span className="text-secondary italic">
                {isLinks ? t('channels.noLinkHint') : t('channels.noCampaignHint')}
              </span>
            );
          }
          if (isLinks) {
            return (
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{row.name}</span>
                <span className="truncate text-[12px] text-hint">{row.note || row.url}</span>
              </span>
            );
          }
          return (
            <span className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCampaign(row)}
                className="inline-flex min-w-0 items-center gap-1 font-medium text-primary hover:text-text-brand"
              >
                <span className="truncate">{row.name}</span>
                <ChevronRight size={14} className="shrink-0 text-hint" />
              </button>
              <StatusBadge status={row.status} />
            </span>
          );
        }}
      />
    );
  } else {
    const rows = campaign.id === 'none' ? [] : (ads.data?.data?.rows ?? []);
    table = (
      <ReportTable
        firstHeader={t('col.ad')}
        sections={[{ rows }]}
        empty={t('channels.noAds')}
        onNumber={openLeads}
        renderName={(row) =>
          row.id === 'none' ? (
            <span className="text-secondary italic">{t('channels.noCampaignHint')}</span>
          ) : (
            <span className="flex items-center gap-2">
              {row.thumbnail_url ? (
                <img src={row.thumbnail_url} alt="" className="size-7 rounded-md object-cover" />
              ) : (
                <span className="flex size-7 items-center justify-center rounded-md bg-generic text-hint">
                  <Image size={13} />
                </span>
              )}
              <span className="truncate">{row.name}</span>
            </span>
          )
        }
      />
    );
  }

  const hint =
    level === 'channels'
      ? t('channels.hint')
      : level === 'campaigns'
        ? isLinks
          ? t('channels.linksHint')
          : t('channels.campaignsHint')
        : t('channels.adsHint');
  const loading =
    (level === 'channels' && channels.isLoading) ||
    (level === 'campaigns' && campaigns.isLoading) ||
    (level === 'ads' && ads.isLoading);

  return (
    <SectionCard
      title={
        <span className="flex flex-wrap items-center gap-1">
          {crumbs.map((crumb, index) => (
            <span key={crumb.label} className="inline-flex items-center gap-1">
              {index > 0 && <ChevronRight size={14} className="text-hint" />}
              {crumb.onClick && index < crumbs.length - 1 ? (
                <button type="button" onClick={crumb.onClick} className="hover:text-text-brand">
                  {crumb.label}
                </button>
              ) : (
                <span>{crumb.label}</span>
              )}
            </span>
          ))}
        </span>
      }
      subtitle={hint}
      flush
      className={cn(channels.isFetching && 'transition-opacity')}
    >
      {loading ? <span className="m-4 block h-48 animate-pulse rounded-xl bg-generic" /> : table}
      {info?.unconverted?.length > 0 && level === 'channels' && (
        <span className="block px-4 pb-3 text-[12px] text-text-warning">
          * {t('unconverted.note')}
        </span>
      )}
      {leads && (
        <ReportLeadsModal
          title={leads.title}
          filter={leads.filter}
          onClose={() => setLeads(null)}
        />
      )}
    </SectionCard>
  );
}
