import {
  ChartColumn,
  CircleDollarSign,
  GraduationCap,
  Plug,
  ShoppingCart,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import {
  AudiencesCard,
  BoostsCard,
  CampaignLeadsModal,
  ManualSpendCard,
  SmallEmpty,
} from '@/components/marketing/CampaignSections';
import { CampaignTable } from '@/components/marketing/CampaignTable';
import { count, isIdle, isSom, money } from '@/components/marketing/campaignUtils';
import { Button } from '@/components/ui/Button';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { SectionCard } from '@/components/ui/SectionCard';
import { Select } from '@/components/ui/Select';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useCampaigns, useConnectOverview } from '@/hooks/useMarketing';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { formatDateDot, parseIsoDate, toIsoDate } from '@/utils/date';

const dot = (value) => formatDateDot(parseIsoDate(value));

/** Marketing → Kampaniyalar (prod `/marketing/campaigns`) */
export default function CampaignsPage() {
  const { t } = useTranslation('marketing-connect');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const today = useToday();
  const [searchParams, setSearchParams] = useSearchParams();

  // Standart davr — oxirgi 30 kun; tanlangan davr, kabinet va "to'xtatilganlar" URL'da saqlanadi
  const defaults = useMemo(() => {
    const from = new Date(today);
    from.setDate(from.getDate() - 29);
    return { from: toIsoDate(from), to: toIsoDate(today) };
  }, [today]);
  const from = searchParams.get('from') || defaults.from;
  const to = searchParams.get('to') || defaults.to;
  const account = searchParams.get('acc') || '';
  const showPaused = searchParams.get('paused') === '1';
  const isDefault = from === defaults.from && to === defaults.to;

  const update = (changes) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        Object.entries(changes).forEach(([key, value]) => {
          if (value) next.set(key, value);
          else next.delete(key);
        });
        return next;
      },
      { replace: true },
    );

  const period = { date_from: from, date_to: to };
  const { data, isLoading, isFetching, isError, refetch } = useCampaigns({
    ...period,
    ...(account ? { ad_account: account } : {}),
  });
  const { data: overview } = useConnectOverview();
  const metaConnected = overview?.data?.meta?.connected;
  const [leadsTarget, setLeadsTarget] = useState(null);

  const info = data?.data;
  const accounts = info?.ad_accounts ?? [];
  const allRows = info?.rows ?? [];
  const activeRows = allRows.filter((row) => !isIdle(row));
  const idleCount = allRows.length - activeRows.length;
  const rows = showPaused ? allRows : activeRows;
  const totals = info?.totals;
  const som = t('manual.currency');
  const spendItems = totals?.spend_items ?? [];
  const spendValue =
    spendItems.length === 1
      ? money(spendItems[0].amount, spendItems[0].currency)
      : spendItems.length
        ? spendItems
            .map(
              (item) =>
                `${money(item.amount, item.currency)}${isSom(item.currency) ? ` ${som}` : ''}`,
            )
            .join(' + ')
        : '0';
  const spendUnit = spendItems.length === 1 && isSom(spendItems[0].currency) ? som : undefined;

  const goConnect = () => navigate(branchPath(branchId, BRANCH_PAGES.marketingConnect));
  const pausedToggle = (
    <Button size="m" onClick={() => update({ paused: showPaused ? null : '1' })}>
      {showPaused ? t('campaigns.hideIdle') : t('campaigns.showIdle', { n: idleCount })}
    </Button>
  );

  let tableBody;
  if (rows.length > 0) {
    tableBody = (
      <CampaignTable
        rows={rows}
        onOpenLeads={setLeadsTarget}
        onCreateLink={(row) =>
          navigate(
            branchPath(
              branchId,
              BRANCH_PAGES.marketingLinks,
              `campaign=${encodeURIComponent(row.id)}`,
            ),
          )
        }
      />
    );
  } else if (idleCount > 0) {
    tableBody = (
      <SmallEmpty
        icon={ChartColumn}
        title={t('campaigns.allIdle')}
        description={t('campaigns.allIdleHint', { n: idleCount })}
        action={pausedToggle}
      />
    );
  } else if (metaConnected === false) {
    tableBody = (
      <SmallEmpty
        icon={Plug}
        title={t('campaigns.notConnected')}
        description={t('campaigns.notConnectedHint')}
        action={
          <Button variant="action" size="m" onClick={goConnect}>
            {t('campaigns.goConnect')}
          </Button>
        }
      />
    );
  } else if (accounts.length === 0 && !account) {
    tableBody = (
      <SmallEmpty
        icon={ChartColumn}
        title={t('campaigns.noEnabled')}
        description={t('campaigns.noEnabledHint')}
        action={
          <Button variant="action" size="m" onClick={goConnect}>
            {t('campaigns.goConnect')}
          </Button>
        }
      />
    );
  } else {
    tableBody = (
      <SmallEmpty
        icon={ChartColumn}
        title={t('campaigns.empty')}
        description={t('campaigns.emptyHint')}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        icon={ChartColumn}
        title={t('campaigns.title')}
        subtitle={`${t('campaigns.periodLine', { from: dot(from), to: dot(to) })}${
          isDefault ? ` · ${t('campaigns.periodDefault')}` : ''
        }`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {(accounts.length > 1 || account) && (
              <Select
                size="m"
                className="w-[220px]"
                value={account}
                onChange={(value) => update({ acc: value })}
                options={[
                  { value: '', label: t('campaigns.allAccounts') },
                  ...accounts.map((item) => ({ value: item.id, label: item.name })),
                ]}
              />
            )}
            <DateRangePicker
              size="m"
              value={{ from: parseIsoDate(from), to: parseIsoDate(to) }}
              onChange={(range) =>
                range.from && range.to
                  ? update({ from: toIsoDate(range.from), to: toIsoDate(range.to) })
                  : update({ from: null, to: null })
              }
            />
          </div>
        }
      />

      {isError && !info ? (
        <SmallEmpty
          icon={ChartColumn}
          title={t('campaigns.loadError')}
          action={
            <Button size="m" loading={isFetching} onClick={() => refetch()}>
              {t('campaigns.retry')}
            </Button>
          }
        />
      ) : isLoading || !info || !totals ? (
        <>
          <span className="h-24 animate-pulse rounded-2xl bg-generic" />
          <span className="h-72 animate-pulse rounded-2xl bg-generic" />
        </>
      ) : (
        <>
          <StatGrid columns={5}>
            <StatCard
              icon={Wallet}
              tone="orange"
              label={t('campaigns.col.spend')}
              value={spendValue}
              unit={spendUnit}
            />
            <StatCard
              icon={UsersRound}
              tone="brand"
              label={t('campaigns.col.leads')}
              value={count(totals.leads)}
            />
            <StatCard
              icon={CircleDollarSign}
              tone="info"
              label={t('campaigns.col.cpl')}
              value={money(totals.cpl, totals.currency)}
              unit={totals.cpl && isSom(totals.currency) ? som : undefined}
            />
            <StatCard
              icon={GraduationCap}
              tone="teal"
              label={t('campaigns.col.trial')}
              value={count(totals.trial)}
            />
            <StatCard
              icon={ShoppingCart}
              tone="positive"
              label={t('campaigns.col.sales')}
              value={count(totals.sales)}
            />
          </StatGrid>

          <SectionCard
            title={t('campaigns.tableTitle')}
            count={rows.length}
            subtitle={t('campaigns.tableHint')}
            actions={idleCount > 0 && rows.length > 0 ? pausedToggle : undefined}
            flush
            className={cn(isFetching && 'opacity-70 transition-opacity')}
          >
            {tableBody}
          </SectionCard>

          <BoostsCard />
          <AudiencesCard />
          <ManualSpendCard groups={info.manual} campaigns={allRows} period={period} />
          <span className="text-[12px] text-hint">{t('campaigns.footnote')}</span>
        </>
      )}

      {leadsTarget && (
        <CampaignLeadsModal
          target={leadsTarget}
          period={period}
          onClose={() => setLeadsTarget(null)}
        />
      )}
    </div>
  );
}
