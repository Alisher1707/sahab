import { ChevronDown, ChevronRight, ExternalLink, Image } from 'lucide-react';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { StatusBadge } from '@/components/marketing/CampaignTable';
import { NetworkIcon } from '@/components/marketing/posts/NetworkIcon';
import { FormModal } from '@/components/ui/FormModal';
import { SectionCard } from '@/components/ui/SectionCard';
import {
  useLostReasons,
  useReportFacebook,
  useReportOrganic,
  useReportPosts,
} from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';
import { formatDateDot, monthShortName } from '@/utils/date';
import { formatNumber } from '@/utils/number';

import { money } from './reportUtils';

const EmptyState = ({ title, hint }) => (
  <div className="flex flex-col items-center gap-1 px-4 py-12 text-center">
    <span className="text-[14px] font-semibold">{title}</span>
    {hint && <span className="max-w-lg text-[13px] text-secondary">{hint}</span>}
  </div>
);

const Skeleton = () => <span className="m-4 block h-48 animate-pulse rounded-xl bg-generic" />;

/* ---------------- Facebook Lead Ads ---------------- */

function LostReasonsModal({ ad, period, onClose }) {
  const { t } = useTranslation('marketing-reports');
  const { data, isLoading } = useLostReasons(ad.id, period);
  const rows = data?.data?.rows ?? [];
  return (
    <FormModal size="s" title={t('facebook.lostTitle', { n: ad.lost })} onClose={onClose}>
      {isLoading ? (
        <span className="block h-24 animate-pulse rounded-xl bg-generic" />
      ) : rows.length === 0 ? (
        <span className="text-[13px] text-secondary">{t('facebook.lostEmpty')}</span>
      ) : (
        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <div key={row.reason} className="flex flex-col gap-1">
              <span className="flex justify-between text-[13px]">
                <span>{row.reason}</span>
                <span className="font-semibold tabular-nums">{row.n}</span>
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-generic">
                <span
                  className="block h-full rounded-full bg-text-danger"
                  style={{ width: `${(row.n / rows[0].n) * 100}%` }}
                />
              </span>
            </div>
          ))}
        </div>
      )}
    </FormModal>
  );
}

const FB_COLUMNS = ['spend', 'leads', 'cpl', 'contacted', 'trials', 'paid', 'cps'];

/** Kampaniya → e'lon → anketa daraxti (prod `ma`) */
export function FacebookTab({ period }) {
  const { t } = useTranslation('marketing-reports');
  const { data, isLoading } = useReportFacebook(period, true);
  const [open, setOpen] = useState(() => new Set());
  const [lost, setLost] = useState(null);
  const rows = data?.data?.rows ?? [];
  const toggle = (id) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const cells = (row) => (
    <>
      {FB_COLUMNS.map((key) => (
        <td key={key} className="px-3 py-2 text-end whitespace-nowrap tabular-nums">
          {['spend', 'cpl', 'cps'].includes(key) ? money(row[key]) : formatNumber(row[key])}
        </td>
      ))}
    </>
  );

  return (
    <SectionCard title={t('facebook.title')} subtitle={t('facebook.hint')} flush>
      {isLoading ? (
        <Skeleton />
      ) : rows.length === 0 ? (
        <EmptyState title={t('facebook.empty')} hint={t('facebook.emptyHint')} />
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-[13px]">
            <thead>
              <tr className="text-[11.5px] text-secondary">
                <th className="px-3 py-2 text-start font-medium">{t('facebook.tree')}</th>
                {FB_COLUMNS.map((key) => (
                  <th key={key} className="px-3 py-2 text-end font-medium whitespace-nowrap">
                    {t(`col.${key}`)}
                  </th>
                ))}
                <th className="px-3 py-2 text-end font-medium whitespace-nowrap">
                  {t('facebook.lostTitle', { n: '' }).replace(/[:\s]+$/, '')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <Fragment key={row.id}>
                  <tr
                    className="cursor-pointer border-t border-line hover:bg-simple-hover"
                    onClick={() => toggle(row.id)}
                  >
                    <td className="px-3 py-2">
                      <span className="flex items-center gap-2">
                        {open.has(row.id) ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        <span className="font-semibold">{row.name}</span>
                        <StatusBadge status={row.status} />
                        <span className="text-[12px] text-hint">
                          {t('facebook.adsCount', { n: row.ads.length })}
                        </span>
                      </span>
                    </td>
                    {cells(row)}
                    <td className="px-3 py-2 text-end tabular-nums">{formatNumber(row.lost)}</td>
                  </tr>
                  {open.has(row.id) &&
                    row.ads.map((ad) => (
                      <tr key={ad.id} className="border-t border-line bg-generic/40">
                        <td className="py-2 ps-10 pe-3">
                          <span className="flex items-center gap-2">
                            {ad.thumbnail_url ? (
                              <img
                                src={ad.thumbnail_url}
                                alt=""
                                className="size-7 rounded-md object-cover"
                              />
                            ) : (
                              <span className="flex size-7 items-center justify-center rounded-md bg-generic text-hint">
                                <Image size={13} />
                              </span>
                            )}
                            <span className="flex min-w-0 flex-col">
                              <span className="truncate">{ad.name}</span>
                              <span className="text-[12px] text-hint">
                                {t('facebook.form')}: {ad.form ?? '—'}
                              </span>
                            </span>
                          </span>
                        </td>
                        {cells(ad)}
                        <td className="px-3 py-2 text-end tabular-nums">
                          {ad.lost > 0 ? (
                            <button
                              type="button"
                              onClick={() => setLost(ad)}
                              className="text-text-danger hover:underline"
                            >
                              {ad.lost}
                            </button>
                          ) : (
                            <span className="text-hint">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lost && <LostReasonsModal ad={lost} period={period} onClose={() => setLost(null)} />}
    </SectionCard>
  );
}

/* ---------------- Postlar va videolar ---------------- */

const POST_COLUMNS = ['reach', 'impressions', 'likes', 'comments', 'saves', 'shares', 'leads'];

export function PostsTab({ period }) {
  const { t } = useTranslation('marketing-reports');
  const { data, isLoading } = useReportPosts(period, true);
  const items = data?.data?.items ?? [];
  const totals = data?.data?.totals;

  return (
    <SectionCard title={t('posts.title')} subtitle={t('posts.hint')} flush>
      {isLoading ? (
        <Skeleton />
      ) : items.length === 0 ? (
        <EmptyState title={t('posts.empty')} hint={t('posts.emptyHint')} />
      ) : (
        <>
          <div className="flex flex-wrap gap-4 px-4 pb-2 text-[13px]">
            {['posts', 'reach', 'leads'].map((key) => (
              <span key={key}>
                <span className="text-secondary">{t(`posts.totals.${key}`)}: </span>
                <b className="tabular-nums">{formatNumber(totals[key])}</b>
              </span>
            ))}
          </div>
          <div className="thin-scrollbar overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-[13px]">
              <thead>
                <tr className="text-[11.5px] text-secondary">
                  <th className="px-3 py-2 text-start font-medium">{t('posts.col.post')}</th>
                  <th className="px-3 py-2 text-start font-medium">{t('posts.col.date')}</th>
                  {POST_COLUMNS.map((key) => (
                    <th key={key} className="px-3 py-2 text-end font-medium">
                      {t(`posts.col.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-t border-line hover:bg-simple-hover">
                    <td className="max-w-[320px] px-3 py-2">
                      <span className="flex items-center gap-2">
                        <NetworkIcon network={item.network} />
                        <span className="line-clamp-2">{item.caption || t('posts.noCaption')}</span>
                        {item.url && (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-hint hover:text-primary"
                          >
                            <ExternalLink size={12} />
                          </a>
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {formatDateDot(new Date(item.published_at))}
                    </td>
                    {POST_COLUMNS.map((key) => (
                      <td key={key} className="px-3 py-2 text-end tabular-nums">
                        {formatNumber(item[key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </SectionCard>
  );
}

/* ---------------- Organik va target ---------------- */

export function OrganicTab({ period, custom }) {
  const { t, i18n } = useTranslation('marketing-reports');
  const { data, isLoading } = useReportOrganic(custom ? period : {}, true);
  const info = data?.data;
  const max = Math.max(
    1,
    ...(info?.months ?? []).map((row) => row.paid + row.organic + row.unknown),
  );

  return (
    <SectionCard
      title={t('organic.title')}
      subtitle={custom ? t('organic.hint') : t('organic.hintDefault')}
    >
      {isLoading || !info ? (
        <span className="block h-48 animate-pulse rounded-xl bg-generic" />
      ) : info.paid + info.organic + info.unknown === 0 ? (
        <EmptyState title={t('organic.empty')} />
      ) : (
        <div className="flex flex-col gap-4">
          <span className="text-[13px]">
            {t('organic.summary', {
              paid: formatNumber(info.paid),
              organic: formatNumber(info.organic),
              share: info.share === null ? '—' : `${info.share}%`,
            })}
            {info.unknown > 0 && (
              <span className="text-secondary">
                {' '}
                · {t('organic.unknownSummary', { n: info.unknown })}
              </span>
            )}
          </span>
          <div className="flex h-56 items-end gap-3">
            {info.months.map((row) => {
              const [y, m] = row.month.split('-').map(Number);
              const total = row.paid + row.organic + row.unknown;
              const share =
                row.paid + row.organic > 0
                  ? Math.round((row.organic / (row.paid + row.organic)) * 100)
                  : null;
              return (
                <div
                  key={row.month}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                >
                  <span className="text-[12px] font-semibold tabular-nums">{total || ''}</span>
                  <div
                    className="flex w-full max-w-16 flex-col-reverse overflow-hidden rounded-t-lg"
                    style={{ height: `${(total / max) * 100}%` }}
                    title={`${t('organic.paid')}: ${row.paid} · ${t('organic.organic')}: ${row.organic}`}
                  >
                    <span className="bg-text-brand" style={{ flexGrow: row.paid }} />
                    <span
                      className={cn('bg-text-positive')}
                      style={{ flexGrow: row.organic_exact }}
                    />
                    <span
                      className="bg-text-positive/45"
                      style={{ flexGrow: row.organic - row.organic_exact }}
                    />
                    <span className="bg-hint/50" style={{ flexGrow: row.unknown }} />
                  </div>
                  <span className="text-[12px] text-secondary">
                    {monthShortName(m - 1, i18n.resolvedLanguage)} {String(y).slice(2)}
                  </span>
                  <span className="text-[11px] text-hint">{share === null ? '' : `${share}%`}</span>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 text-[12px] text-secondary">
            <span className="flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-text-brand" />
              {t('organic.paid')}
            </span>
            <span className="flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-text-positive" />
              {t('organic.organic')}
            </span>
            <span className="flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-text-positive/45" />
              {t('organic.approxLegend')}
            </span>
            {info.unknown > 0 && (
              <span className="flex items-center gap-1">
                <span className="size-2.5 rounded-sm bg-hint/50" />
                {t('organic.unknown')}
              </span>
            )}
            <span className="ms-auto">{t('organic.share')}</span>
          </div>
          <div className="flex flex-col gap-1 border-t border-line pt-3">
            <span className="text-[13px] font-semibold">{t('organic.topTitle')}</span>
            <span className="text-[12px] text-hint">
              {info.top_posts.length ? t('organic.topHint') : t('organic.topEmpty')}
            </span>
          </div>
        </div>
      )}
    </SectionCard>
  );
}
