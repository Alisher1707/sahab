import { Megaphone, Plus, Rocket, Trash2, UsersRound, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SectionCard } from '@/components/ui/SectionCard';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import {
  useAudiences,
  useBoosts,
  useCampaignLeads,
  useCreateManualSpend,
  useDeleteManualSpend,
} from '@/hooks/useMarketing';
import { formatDateDot, parseIsoDate, toIsoDate } from '@/utils/date';
import { formatPhone } from '@/utils/phone';

import { count, money, plain, SPEND_CHANNELS } from './campaignUtils';
import { Creative } from './CampaignTable';

const dot = (value) => (value ? formatDateDot(parseIsoDate(value)) : '');
const errorText = (error) => error.response?.data?.message ?? error.message;

/** Bo'sh holat (prod `M`, size s) */
export function SmallEmpty({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center gap-1.5 py-6 text-center">
      <span className="flex size-10 items-center justify-center rounded-xl bg-generic text-secondary">
        <Icon size={20} aria-hidden="true" />
      </span>
      <span className="text-[13px] font-semibold text-primary">{title}</span>
      {description && (
        <span className="max-w-[440px] text-[12px] text-secondary">{description}</span>
      )}
      {action && <div className="mt-1.5">{action}</div>}
    </div>
  );
}

/** Kampaniya yoki e'lon bo'yicha kelgan lidlar (prod `Rs`) */
export function CampaignLeadsModal({ target, period, onClose }) {
  const { t } = useTranslation('marketing-connect');
  const { campaign, ad } = target;
  const query = useCampaignLeads(campaign.id, { ...period, ...(ad ? { ad: ad.id } : {}) });
  const leads = query.data?.pages.flatMap((page) => page.data.results) ?? [];
  const total = query.data?.pages[0]?.data.count;
  const source = ad ?? campaign;
  const tiles = [
    ['spend', money(source.spend, source.currency)],
    ['clicks', count(source.clicks)],
    ['leads', count(source.leads)],
    ['cpl', money(source.cpl, source.currency)],
    ['sales', count(source.sales)],
  ];

  return (
    <FormModal size="l" title={ad ? ad.name : campaign.name} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {ad && (
          <div className="flex flex-col gap-3 sm:flex-row">
            {ad.creative_image_url ? (
              <a href={ad.creative_image_url} target="_blank" rel="noreferrer" className="shrink-0">
                <img
                  src={ad.creative_image_url}
                  alt=""
                  className="max-h-72 w-full rounded-xl object-contain sm:w-64"
                />
              </a>
            ) : (
              <Creative size={96} />
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[12px] text-hint">
                {campaign.name}
                {ad.adset_name && ` · ${ad.adset_name}`}
              </span>
              {ad.creative_title && (
                <span className="text-[15px] font-semibold text-primary">{ad.creative_title}</span>
              )}
              {ad.creative_body ? (
                <span className="text-[13px] break-words whitespace-pre-line text-primary">
                  {ad.creative_body}
                </span>
              ) : (
                <span className="text-[12px] text-hint">{t('campaigns.noCreativeText')}</span>
              )}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {tiles.map(([key, value]) => (
            <div key={key} className="rounded-xl bg-generic px-3 py-2">
              <span className="block text-[12px] text-secondary">{t(`campaigns.col.${key}`)}</span>
              <span className="text-[15px] font-semibold text-primary tabular-nums">{value}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[15px] font-semibold text-primary">
            {t('campaigns.leadsTitle')}
            {total !== undefined && <span className="ms-1.5 text-hint">{count(total)}</span>}
          </span>
          <span className="text-[12px] text-hint">
            {t('campaigns.leadsPeriod', { from: dot(period.date_from), to: dot(period.date_to) })}
          </span>
        </div>
        {query.isLoading ? (
          <span className="h-32 animate-pulse rounded-xl bg-generic" />
        ) : leads.length === 0 ? (
          <SmallEmpty icon={UsersRound} title={t('campaigns.leadsEmpty')} />
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {leads.map((lead) => (
              <li key={lead.id} className="flex w-full items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-primary">
                    {lead.full_name || '—'}
                  </span>
                  <span className="block truncate text-[12px] text-secondary">
                    {lead.phone_number ? formatPhone(lead.phone_number) : '—'}
                    {lead.responsible_name && ` · ${lead.responsible_name}`}
                  </span>
                </div>
                <span className="flex shrink-0 flex-col items-end gap-0.5">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: lead.stage_color || 'var(--sh-text-hint)' }}
                    />
                    <span className="text-[12px] text-primary">{lead.stage_name}</span>
                  </span>
                  <span className="text-[12px] text-hint">{dot(lead.created_at)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {query.hasNextPage && (
          <Button
            size="m"
            className="self-center"
            loading={query.isFetchingNextPage}
            onClick={() => query.fetchNextPage()}
          >
            {t('campaigns.leadsMore', { n: count(Math.max(0, (total ?? 0) - leads.length)) })}
          </Button>
        )}
      </div>
    </FormModal>
  );
}

/** Qo'lda xarajat qo'shish (prod `Is`) */
function ManualSpendModal({ campaigns, period, onClose }) {
  const { t } = useTranslation('marketing-connect');
  const create = useCreateManualSpend();
  const [channel, setChannel] = useState('telegram_ads');
  const [range, setRange] = useState(() => ({
    from: parseIsoDate(period.date_from),
    to: parseIsoDate(period.date_to),
  }));
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [campaign, setCampaign] = useState('');
  const value = Number(amount.replace(/\s/g, ''));
  const valid = range.from && range.to && range.from <= range.to && value > 0;

  const submit = () => {
    if (!valid) return;
    create.mutate(
      {
        channel,
        date_from: toIsoDate(range.from),
        date_to: toIsoDate(range.to),
        amount: Math.round(value),
        note: note.trim(),
        campaign: campaign || null,
      },
      {
        onSuccess: (response) => {
          if (response.message) toast.success(response.message);
          onClose();
        },
        onError: (error) => toast.error(errorText(error)),
      },
    );
  };

  return (
    <FormModal
      size="m"
      title={t('manual.addTitle')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="flat" size="l" className="text-primary" onClick={onClose}>
            {t('manual.cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            disabled={!valid}
            loading={create.isPending}
            onClick={submit}
          >
            {t('manual.save')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <FormField label={t('manual.channel')}>
          <Select
            size="l"
            value={channel}
            onChange={setChannel}
            options={SPEND_CHANNELS.map((key) => ({ value: key, label: t(`channels.${key}`) }))}
          />
        </FormField>
        <FormField label={t('manual.period')}>
          <DateRangePicker value={range} onChange={setRange} size="m" unbounded />
        </FormField>
        <FormField label={t('manual.amount')}>
          <TextInput
            size="l"
            type="number"
            min="0"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="0"
            endContent={<span className="pe-2 text-[12px] text-hint">{t('manual.currency')}</span>}
          />
        </FormField>
        {campaigns.length > 0 && (
          <FormField label={t('manual.campaign')}>
            <Select
              size="l"
              value={campaign}
              onChange={setCampaign}
              options={[
                { value: '', label: t('manual.noCampaign') },
                ...campaigns.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </FormField>
        )}
        <FormField label={t('manual.note')}>
          <TextArea
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t('manual.notePlaceholder')}
          />
        </FormField>
      </div>
    </FormModal>
  );
}

/** Qo'lda kiritilgan xarajat kartasi (prod `As`) */
export function ManualSpendCard({ groups, campaigns, period }) {
  const { t } = useTranslation('marketing-connect');
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const remove = useDeleteManualSpend();

  return (
    <SectionCard
      icon={Wallet}
      tone="orange"
      title={t('manual.title')}
      subtitle={t('manual.subtitle')}
      actions={
        <Button size="m" onClick={() => setAdding(true)}>
          <Plus size={14} />
          {t('manual.add')}
        </Button>
      }
    >
      {groups.length === 0 ? (
        <SmallEmpty icon={Wallet} title={t('manual.empty')} />
      ) : (
        <div className="flex flex-col divide-y divide-line">
          {groups.map((group) => (
            <div key={group.channel} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[13px] font-semibold text-primary">
                  {group.label || t(`channels.${group.channel}`)}
                </span>
                <span className="text-[13px] font-semibold text-primary tabular-nums">
                  {plain(group.amount)}
                </span>
              </div>
              {group.rows.map((row) => (
                <div key={row.id} className="flex items-center gap-3 ps-3">
                  <div className="min-w-0 flex-1">
                    <span className="block text-[12px] text-secondary">
                      <span>
                        {dot(row.date_from)} — {dot(row.date_to)}
                      </span>
                      {row.link_name && ` · ${row.link_name}`}
                      {row.created_by_name && ` · ${row.created_by_name}`}
                    </span>
                    {row.note && (
                      <span className="block text-[12px] break-words text-hint">{row.note}</span>
                    )}
                  </div>
                  <span className="shrink-0 text-[13px] text-primary tabular-nums">
                    {plain(row.amount)}
                  </span>
                  <Button
                    variant="flat"
                    size="s"
                    iconOnly
                    aria-label={t('manual.deleteTitle')}
                    onClick={() => setDeleting(row)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {adding && (
        <ManualSpendModal campaigns={campaigns} period={period} onClose={() => setAdding(false)} />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('manual.deleteTitle')}
        message={t('manual.deleteConfirm')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, {
            onSuccess: (response) => {
              if (response?.message) toast.success(response.message);
              setDeleting(null);
            },
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </SectionCard>
  );
}

/** Postlardan ishga tushirilgan reklamalar (prod `zs`) */
export function BoostsCard() {
  const { t } = useTranslation('marketing');
  const { data, isLoading, isError } = useBoosts();
  if (isError) return null;
  const results = data?.data?.results ?? [];
  return (
    <SectionCard icon={Rocket} title={t('boost.list.title')} count={results.length || undefined}>
      {isLoading ? (
        <span className="block h-16 animate-pulse rounded-xl bg-generic" />
      ) : (
        <SmallEmpty icon={Megaphone} title={t('boost.list.empty')} />
      )}
    </SectionCard>
  );
}

/** Meta reklama auditoriyalari (prod `Ts`) */
export function AudiencesCard() {
  const { t } = useTranslation('marketing');
  const { data, isLoading, isError } = useAudiences();
  if (isError) return null;
  const info = data?.data;
  const results = info?.results ?? [];
  return (
    <SectionCard
      icon={UsersRound}
      title={t('audience.list.title')}
      subtitle={t('audience.list.subtitle')}
      count={results.length || undefined}
      actions={
        info && (
          <Button
            variant="action"
            size="m"
            disabled={!info.enabled}
            title={info.enabled ? t('audience.list.paidHint') : info.reason}
          >
            {t('audience.list.paid')}
          </Button>
        )
      }
    >
      {isLoading || !info ? (
        <span className="block h-16 animate-pulse rounded-xl bg-generic" />
      ) : (
        <div className="flex flex-col gap-2">
          {!info.enabled && info.reason && (
            <span className="text-[12px] text-text-warning">{info.reason}</span>
          )}
          <SmallEmpty
            icon={UsersRound}
            title={t('audience.list.empty')}
            description={t('audience.list.emptyHint')}
          />
        </div>
      )}
    </SectionCard>
  );
}
