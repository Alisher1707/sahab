import {
  ExternalLink,
  Link2,
  MousePointerClick,
  Pencil,
  Percent,
  Plus,
  QrCode,
  Search,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { DataTable } from '@/components/list/DataTable';
import { RowMenu } from '@/components/list/RowMenu';
import { LinkFormModal, TargetIcon } from '@/components/marketing/LinkFormModal';
import { copyText, shortHost } from '@/components/marketing/linkUtils';
import { CopyButton, QrPreviewModal, QrThumb } from '@/components/marketing/QrParts';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Select } from '@/components/ui/Select';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import { useDeleteLink, useLinkOptions, useLinks } from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

/** Konversiya: lidlar / bosishlar (bir kasr bilan) */
const conversion = (leads, clicks) =>
  clicks > 0 ? `${Math.round((leads / clicks) * 1000) / 10}%` : '—';

/** Marketing → Havola va QR (prod `/marketing/links`) */
export default function LinksPage() {
  const { t } = useTranslation('marketing');
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [placement, setPlacement] = useState('');
  const [onlyActive, setOnlyActive] = useState(false);
  const q = useDebouncedValue(search.trim(), 350);

  const params = useMemo(
    () => ({
      ...(q ? { q } : {}),
      ...(placement ? { placement } : {}),
      ...(onlyActive ? { active: '1' } : {}),
    }),
    [q, placement, onlyActive],
  );
  const { data, isLoading } = useLinks(params);
  const { data: optionsData } = useLinkOptions();
  const options = optionsData?.data;
  const remove = useDeleteLink();
  const links = useMemo(() => data?.data ?? [], [data]);
  const filtered = Boolean(q || placement || onlyActive);

  // Kampaniyalar sahifasidan "Havola yasash" → ?campaign=<id>: forma shu kampaniya bilan ochiladi
  const campaignParam = searchParams.get('campaign');
  const [editing, setEditing] = useState(() =>
    campaignParam ? { link: null, defaults: { campaign: campaignParam } } : null,
  );
  const [qr, setQr] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    if (!campaignParam) return;
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('campaign');
        return next;
      },
      { replace: true },
    );
  }, [campaignParam, setSearchParams]);

  const totals = useMemo(
    () =>
      links.reduce(
        (acc, link) => ({ clicks: acc.clicks + link.clicks, leads: acc.leads + link.leads_count }),
        { clicks: 0, leads: 0 },
      ),
    [links],
  );

  const targetLabel = (link) =>
    options?.targets.find((item) => item.value === link.target_kind)?.label ?? link.target_kind;
  const targetDetail = (link) =>
    link.target_kind === 'telegram_bot'
      ? link.bot_name || t('links.summary.mainBot')
      : link.target_kind === 'website_form'
        ? link.website_form_name
        : link.target
          ? shortHost(link.target)
          : '';

  const onCreated = (link) => {
    toast.success(t('links.createdToast'), link.url.replace(/^https?:\/\//, ''), {
      duration: 10000,
      action: {
        label: t('links.copy'),
        onClick: async () => {
          await copyText(link.url);
          toast.success(t('links.copied'));
        },
      },
    });
  };

  const columns = [
    {
      id: 'name',
      name: t('links.col.name'),
      template: (link) => (
        <div className="flex max-w-[320px] min-w-[180px] flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="min-w-0 truncate font-medium text-primary">{link.name}</span>
            {!link.is_active && <Badge>{t('links.inactive')}</Badge>}
          </span>
          <span className="truncate text-[12px] text-secondary">
            {link.label}
            {link.placement_note ? ` · ${link.placement_note}` : ''}
            {link.branch_name ? ` · ${link.branch_name}` : ''}
          </span>
          {link.campaign_name && (
            <span
              className="truncate text-[12px] text-hint"
              title={link.ad_name ? `${link.campaign_name} › ${link.ad_name}` : link.campaign_name}
            >
              {link.campaign_name}
              {link.ad_name ? ` › ${link.ad_name}` : ''}
            </span>
          )}
        </div>
      ),
    },
    {
      id: 'target',
      name: t('links.col.target'),
      template: (link) => {
        const detail = targetDetail(link);
        return (
          <div className="flex max-w-[260px] min-w-[160px] items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-generic text-secondary">
              <TargetIcon kind={link.target_kind} size={15} />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-primary">{targetLabel(link)}</span>
              {detail && (
                <span className="truncate text-[12px] text-hint" title={link.target || detail}>
                  {detail}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      id: 'clicks',
      name: t('links.col.clicks'),
      align: 'end',
      sortValue: (link) => link.clicks,
      template: (link) => <span className="tabular-nums">{formatNumber(link.clicks)}</span>,
    },
    {
      id: 'leads',
      name: t('links.col.leads'),
      align: 'end',
      sortValue: (link) => link.leads_count,
      template: (link) => (
        <div className="flex flex-col items-end">
          <span className="font-semibold tabular-nums">{formatNumber(link.leads_count)}</span>
          <span className="text-[12px] text-hint tabular-nums">
            {conversion(link.leads_count, link.clicks)}
          </span>
        </div>
      ),
    },
    {
      id: 'url',
      name: t('links.col.url'),
      template: (link) => (
        <div className="flex max-w-[260px] min-w-[180px] items-center gap-1">
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="min-w-0 truncate text-text-brand no-underline hover:underline"
            title={link.url}
          >
            {link.url.replace(/^https?:\/\//, '')}
          </a>
          <CopyButton text={link.url} />
        </div>
      ),
    },
    {
      id: 'qr',
      name: t('links.col.qr'),
      className: 'text-center',
      template: (link) => (
        <QrThumb src={link.qr_png_url} alt={link.name} onClick={() => setQr(link)} />
      ),
    },
    {
      id: 'actions',
      name: '',
      align: 'end',
      template: (link) => (
        <RowMenu
          label={t('links.actions')}
          items={[
            ...(link.target
              ? [
                  {
                    key: 'open',
                    label: t('links.openTarget'),
                    icon: ExternalLink,
                    onSelect: () => window.open(link.target, '_blank', 'noopener'),
                  },
                ]
              : []),
            { key: 'qr', label: t('links.qrTitle'), icon: QrCode, onSelect: () => setQr(link) },
            {
              key: 'edit',
              label: t('links.edit'),
              icon: Pencil,
              onSelect: () => setEditing({ link }),
            },
            {
              key: 'delete',
              label: t('links.delete'),
              icon: Trash2,
              danger: true,
              onSelect: () => setDeleting(link),
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <Button variant="action" size="head" onClick={() => setEditing({ link: null })}>
      <Plus size={16} />
      {t('links.create')}
    </Button>
  );
  const empty = !isLoading && !links.length && !filtered;

  return (
    <div className="flex flex-col gap-4 md:min-h-0 md:flex-1">
      <PageHead
        icon={QrCode}
        title={t('links.title')}
        subtitle={t('links.subtitle')}
        actions={createButton}
      />
      {empty ? (
        <div className="flex flex-col items-center gap-2 rounded-[20px] glass-card px-6 py-12 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-selection text-text-brand">
            <Link2 size={26} aria-hidden="true" />
          </span>
          <span className="text-[15px] font-semibold text-primary">{t('links.empty')}</span>
          <span className="max-w-[420px] text-[13px] text-secondary">{t('links.emptyHint')}</span>
          <div className="mt-2">{createButton}</div>
        </div>
      ) : (
        <>
          <StatGrid columns={4}>
            <StatCard
              icon={Link2}
              tone="brand"
              label={t('links.stats.links')}
              value={links.length}
            />
            <StatCard
              icon={MousePointerClick}
              tone="info"
              label={t('links.stats.clicks')}
              value={formatNumber(totals.clicks)}
            />
            <StatCard
              icon={UserRound}
              tone="positive"
              label={t('links.stats.leads')}
              value={formatNumber(totals.leads)}
            />
            <StatCard
              icon={Percent}
              tone="utility"
              label={t('links.stats.conversion')}
              value={conversion(totals.leads, totals.clicks)}
            />
          </StatGrid>
          <DataTable
            data={links}
            columns={columns}
            isLoading={isLoading}
            className="md:min-h-0 md:flex-1"
            getRowProps={(link) => ({ className: cn(!link.is_active && 'opacity-60') })}
            toolbar={
              <>
                <TextInput
                  size="m"
                  className="w-[240px] max-w-full"
                  startIcon={<Search size={14} />}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('links.search')}
                />
                <Select
                  size="m"
                  className="w-[180px]"
                  value={placement}
                  onChange={setPlacement}
                  options={[
                    { value: '', label: t('links.allPlacements') },
                    ...(options?.placements ?? []).map((p) => ({ value: p.value, label: p.label })),
                  ]}
                />
                <Checkbox
                  checked={onlyActive}
                  onChange={setOnlyActive}
                  label={t('links.onlyActive')}
                />
              </>
            }
          />
        </>
      )}

      {editing && (
        <LinkFormModal
          link={editing.link}
          defaults={editing.defaults}
          onClose={() => setEditing(null)}
          onSaved={editing.link ? undefined : onCreated}
        />
      )}
      {qr && (
        <QrPreviewModal
          open
          onClose={() => setQr(null)}
          title={qr.name}
          subtitle={qr.url}
          pngUrl={qr.qr_png_url}
          pdfUrl={qr.qr_pdf_url}
          fileName={`qr-${qr.code}`}
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('links.deleteTitle')}
        message={deleting ? t('links.deleteConfirm', { name: deleting.name }) : ''}
        confirmText={t('links.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: (error) => toast.error(error.response?.data?.message ?? error.message),
          })
        }
      />
    </div>
  );
}
