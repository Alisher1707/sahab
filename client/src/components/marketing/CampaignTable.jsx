import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Image, Link2 } from 'lucide-react';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast';
import { cn } from '@/utils/cn';

import { copyText } from './linkUtils';
import { count, isSom, money, num, plain, statusInfo } from './campaignUtils';

const OBJECTIVES = ['leads', 'traffic', 'awareness', 'engagement', 'sales', 'app_promotion'];
const METRICS = ['spend', 'impressions', 'clicks', 'leads', 'cpl', 'trial', 'sales'];

export function StatusBadge({ status }) {
  const { t } = useTranslation('marketing-connect');
  if (!status) return null;
  const info = statusInfo(status);
  return (
    <Badge tone={info.tone} dot>
      {info.key === 'other' ? status.toLowerCase() : t(`campaigns.status.${info.key}`)}
    </Badge>
  );
}

/** E'lon rasmi (bo'lmasa — o'rinbosar) */
export function Creative({ url, size = 32 }) {
  if (url) {
    return (
      <img
        src={url}
        alt=""
        loading="lazy"
        className="shrink-0 rounded-md object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-md bg-generic text-hint"
      style={{ width: size, height: size }}
    >
      <Image size={Math.round(size * 0.45)} />
    </span>
  );
}

const copyLink = async (url, message) => {
  await copyText(url);
  toast.success(message);
};

/**
 * Kampaniya va e'lonlar jadvali (prod `$s`): qator bosilsa e'lonlar va havolalar ochiladi,
 * lidlar soni bosilsa — lidlar oynasi. Ustunlar bo'yicha saralanadi.
 */
export function CampaignTable({ rows, onOpenLeads, onCreateLink }) {
  const { t } = useTranslation('marketing-connect');
  const [expanded, setExpanded] = useState(() => new Set());
  const [sort, setSort] = useState(null);

  const toggle = (id) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const sortValue = {
    name: (row) => row.name,
    status: (row) => statusInfo(row.effective_status || row.status).key,
    spend: (row) => num(row.spend),
    impressions: (row) => row.impressions,
    clicks: (row) => row.clicks,
    leads: (row) => row.leads,
    cpl: (row) => (row.cpl === null || row.cpl === '' ? null : num(row.cpl)),
    trial: (row) => row.trial,
    sales: (row) => row.sales,
  };

  const sorted = (() => {
    if (!sort) return rows;
    const pick = sortValue[sort.key];
    const list = [...rows].sort((a, b) => {
      const x = pick(a);
      const y = pick(b);
      if (x === y) return 0;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'uz');
    });
    return sort.order === 'desc' ? list.reverse() : list;
  })();

  const toggleSort = (key) =>
    setSort((current) => {
      if (current?.key !== key) return { key, order: 'desc' };
      if (current.order === 'desc') return { key, order: 'asc' };
      return null;
    });

  const objective = (value) => {
    const key = (value || '').toLowerCase().replace(/^outcome_/, '');
    if (!key) return '';
    return OBJECTIVES.includes(key) ? t(`campaigns.objective.${key}`) : key;
  };
  const meta = (row) =>
    [
      objective(row.objective),
      row.ads.length > 0 && t('campaigns.adsCount', { n: row.ads.length }),
      row.links.length > 0 && t('campaigns.linksCount', { n: row.links.length }),
    ]
      .filter(Boolean)
      .join(' · ');

  const leadsCell = (value, open) =>
    value > 0 ? (
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          open();
        }}
        className="font-medium text-text-brand hover:underline"
      >
        {count(value)}
      </button>
    ) : (
      count(value)
    );

  const cell = 'px-3 py-2.5 text-end tabular-nums whitespace-nowrap';
  const metrics = (row, open) => (
    <>
      <td className={cell}>
        <span>{money(row.spend, row.currency)}</span>
        {row.kind === 'campaign' && num(row.manual_spend) > 0 && (
          <span className="block text-[12px] text-hint">
            {isSom(row.currency)
              ? t('campaigns.manualPart', { amount: plain(row.manual_spend) })
              : t('campaigns.manualExtra', {
                  amount: plain(row.manual_spend),
                  currency: t('manual.currency'),
                })}
          </span>
        )}
      </td>
      <td className={cell}>{count(row.impressions)}</td>
      <td className={cell}>{count(row.clicks)}</td>
      <td className={cell}>{open ? leadsCell(row.leads, open) : count(row.leads)}</td>
      <td className={cell}>{money(row.cpl, row.currency)}</td>
      <td className={cell}>{count(row.trial)}</td>
      <td className={cell}>{count(row.sales)}</td>
    </>
  );

  const sortHead = (id, end = false) => (
    <th key={id} className={cn('px-3 py-2 font-normal', end ? 'text-end' : 'text-start')}>
      <button
        type="button"
        onClick={() => toggleSort(id)}
        className={cn(
          'inline-flex items-center gap-1 text-[12px] text-secondary hover:text-primary',
          end && 'flex-row-reverse',
        )}
      >
        {t(`campaigns.col.${id}`)}
        {sort?.key === id &&
          (sort.order === 'desc' ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}
      </button>
    </th>
  );

  const linkRow = (link) => (
    <tr key={`link-${link.id}`} className="border-t border-line bg-generic/40">
      <td className="py-2 ps-12 pe-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-selection text-text-brand">
            <Link2 size={14} />
          </span>
          <div className="min-w-0">
            <span className="block truncate">{link.name || link.code}</span>
            <span className="block max-w-[320px] truncate text-[12px] text-hint">{link.url}</span>
          </div>
          <Button
            variant="flat"
            size="s"
            className="shrink-0"
            onClick={() => copyLink(link.url, t('campaigns.linkCopied'))}
          >
            <Copy size={14} />
            {t('campaigns.copyLink')}
          </Button>
        </div>
      </td>
      <td className="px-3 py-2">
        <Badge tone="brand">{t('campaigns.link')}</Badge>
      </td>
      <td className={cell}>—</td>
      <td className={cell}>—</td>
      <td className={cell}>{count(link.clicks)}</td>
      <td className={cell}>{count(link.leads_count)}</td>
      <td className={cell}>—</td>
      <td className={cell}>—</td>
      <td className={cell}>—</td>
    </tr>
  );

  return (
    <div className="thin-scrollbar overflow-x-auto">
      <table className="w-full min-w-[960px] border-collapse text-[13px]">
        <thead>
          <tr>
            {sortHead('name')}
            {sortHead('status')}
            {METRICS.map((key) => sortHead(key, true))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((row) => {
            const expandable = row.ads.length > 0 || row.links.length > 0;
            const open = expanded.has(row.id);
            return (
              <Fragment key={row.id}>
                <tr
                  className={cn(
                    'border-t border-line',
                    expandable && 'cursor-pointer hover:bg-simple-hover',
                    open && 'bg-generic',
                  )}
                  onClick={expandable ? () => toggle(row.id) : undefined}
                >
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!expandable}
                        aria-expanded={expandable ? open : undefined}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (expandable) toggle(row.id);
                        }}
                        className={cn(
                          'flex min-w-0 items-center gap-2 rounded-md text-start',
                          !expandable && 'cursor-default',
                        )}
                      >
                        <span className="flex w-5 shrink-0 justify-center text-secondary">
                          {expandable &&
                            (open ? <ChevronDown size={14} /> : <ChevronRight size={14} />)}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-primary">{row.name}</span>
                          <span className="block text-[12px] text-hint">{meta(row)}</span>
                        </span>
                      </button>
                      {onCreateLink && (
                        <Button
                          variant="flat"
                          size="s"
                          className="ms-auto shrink-0"
                          title={t('campaigns.createLink')}
                          onClick={(event) => {
                            event.stopPropagation();
                            onCreateLink(row);
                          }}
                        >
                          <Link2 size={14} />
                          {t('campaigns.createLink')}
                        </Button>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <StatusBadge status={row.effective_status || row.status} />
                  </td>
                  {metrics(row, () => onOpenLeads({ campaign: row }))}
                </tr>
                {open &&
                  row.ads.map((ad) => (
                    <tr
                      key={ad.id}
                      className="cursor-pointer border-t border-line hover:bg-simple-hover"
                      onClick={() => onOpenLeads({ campaign: row, ad })}
                    >
                      <td className="py-2 ps-10 pe-3">
                        <span className="flex items-center gap-2">
                          <Creative url={ad.creative_image_url} />
                          <span className="min-w-0">
                            <span className="block max-w-[360px] truncate">{ad.name}</span>
                            {ad.adset_name && (
                              <span className="block max-w-[360px] truncate text-[12px] text-hint">
                                {ad.adset_name}
                              </span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge status={ad.status} />
                      </td>
                      {metrics(ad, () => onOpenLeads({ campaign: row, ad }))}
                    </tr>
                  ))}
                {open && row.links.map(linkRow)}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
