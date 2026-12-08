import {
  ChartColumn,
  CircleDollarSign,
  Download,
  GraduationCap,
  HandCoins,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { ChannelsTab } from '@/components/marketing/reports/ChannelsTab';
import { FacebookTab, OrganicTab, PostsTab } from '@/components/marketing/reports/InsightTabs';
import { money } from '@/components/marketing/reports/reportUtils';
import { RulesTab } from '@/components/marketing/reports/RulesTab';
import { Button } from '@/components/ui/Button';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { Tabs } from '@/components/ui/Tabs';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useReportSummary } from '@/hooks/useMarketing';
import { useToday } from '@/hooks/useToday';
import { downloadBlob } from '@/services/marketing.service';
import { formatDateDot, parseIsoDate, toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';

const TABS = ['channels', 'facebook', 'instagram', 'organic', 'rules'];
const dot = (value) => formatDateDot(parseIsoDate(value));

/** O'tgan davrga nisbatan o'zgarish: "↑ 12%" (narx ustunlarida o'sish — yomon) */
function Delta({ current, prev, inverse = false }) {
  const { t } = useTranslation('marketing-reports');
  if (current === null || current === undefined || !prev) return null;
  const pct = Math.round(((current - prev) / prev) * 100);
  if (!pct) return null;
  const good = inverse ? pct < 0 : pct > 0;
  return (
    <span className={good ? 'text-text-positive' : 'text-text-danger'} title={t('cards.vsPrev')}>
      {pct > 0 ? '↑' : '↓'} {Math.abs(pct)}%
    </span>
  );
}

function SummaryCards({ period }) {
  const { t } = useTranslation('marketing-reports');
  const { data } = useReportSummary(period);
  const info = data?.data;
  if (!info) return <span className="h-28 animate-pulse rounded-2xl bg-generic" />;
  const { current, prev } = info;
  const som = t('currency');
  const card = (key, icon, tone, opts = {}) => (
    <StatCard
      icon={icon}
      tone={tone}
      label={t(`cards.${key}`)}
      value={
        opts.money ? money(current[opts.field ?? key]) : formatNumber(current[opts.field ?? key])
      }
      unit={opts.money && current[opts.field ?? key] !== null ? som : undefined}
      footer={
        <span className="flex flex-wrap items-center gap-x-2 text-[12px] text-hint">
          <span>
            {t('cards.prev', {
              value: opts.money
                ? money(prev[opts.field ?? key])
                : formatNumber(prev[opts.field ?? key]),
            })}
          </span>
          <Delta
            current={current[opts.field ?? key]}
            prev={prev[opts.field ?? key]}
            inverse={opts.inverse}
          />
          {key === 'leads' && current.exact_share !== null && (
            <span title={t('cards.exactHint')}>
              {t('exactShort', { pct: `${current.exact_share}%` })}
            </span>
          )}
        </span>
      }
    />
  );
  return (
    <StatGrid columns={3}>
      {card('spend', Wallet, 'orange', { money: true, inverse: true })}
      {card('leads', UsersRound, 'brand')}
      {card('cpl', CircleDollarSign, 'info', { money: true, inverse: true })}
      {card('paid', GraduationCap, 'positive')}
      {card('cps', HandCoins, 'teal', { money: true, inverse: true })}
      {card('revenue', ChartColumn, 'pink', { money: true })}
    </StatGrid>
  );
}

/** Marketing → Hisobotlar (prod `/marketing/reports/:tab?`) */
export default function ReportsPage() {
  const { t } = useTranslation('marketing-reports');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { tab: tabParam } = useParams();
  const today = useToday();
  const [searchParams, setSearchParams] = useSearchParams();
  const [exporting, setExporting] = useState(false);
  const tab = TABS.includes(tabParam) ? tabParam : 'channels';

  const defaults = {
    from: toIsoDate(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: toIsoDate(today),
  };
  const from = searchParams.get('from') || defaults.from;
  const to = searchParams.get('to') || defaults.to;
  const custom = Boolean(searchParams.get('from'));
  const period = { date_from: from, date_to: to };
  const days = Math.round((parseIsoDate(to) - parseIsoDate(from)) / 864e5) + 1;
  const prevTo = new Date(parseIsoDate(from).getTime() - 864e5);
  const prevFrom = new Date(prevTo.getTime() - (days - 1) * 864e5);

  const setRange = (range) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (range?.from && range?.to) {
          next.set('from', toIsoDate(range.from));
          next.set('to', toIsoDate(range.to));
        } else {
          next.delete('from');
          next.delete('to');
        }
        return next;
      },
      { replace: true },
    );

  const exportExcel = async () => {
    setExporting(true);
    try {
      await downloadBlob('/marketing/reports/export.xlsx', `marketing-${from}-${to}.xlsx`, period);
    } catch (error) {
      toast.error(error?.message);
    } finally {
      setExporting(false);
    }
  };

  const goTab = (value) =>
    navigate(
      `${branchPath(branchId, value === 'channels' ? BRANCH_PAGES.marketingReports : `${BRANCH_PAGES.marketingReports}/${value}`)}${
        searchParams.toString() ? `?${searchParams}` : ''
      }`,
    );

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        icon={ChartColumn}
        title={t('title')}
        subtitle={`${t('subtitle')} · ${t('periodLine', {
          from: dot(from),
          to: dot(to),
          prevFrom: formatDateDot(prevFrom),
          prevTo: formatDateDot(prevTo),
        })}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {custom && (
              <Button variant="flat" size="m" onClick={() => setRange(null)}>
                {t('period.current')}
              </Button>
            )}
            <DateRangePicker
              size="m"
              value={{ from: parseIsoDate(from), to: parseIsoDate(to) }}
              onChange={setRange}
            />
            <Button size="m" loading={exporting} onClick={exportExcel}>
              <Download size={14} />
              {t('excel')}
            </Button>
          </div>
        }
      >
        <Tabs
          value={tab}
          onChange={goTab}
          items={TABS.map((value) => ({ value, label: t(`tabs.${value}`) }))}
        />
      </PageHead>

      {tab !== 'rules' && <SummaryCards period={period} />}
      {tab === 'channels' && <ChannelsTab period={period} />}
      {tab === 'facebook' && <FacebookTab period={period} />}
      {tab === 'instagram' && <PostsTab period={period} />}
      {tab === 'organic' && <OrganicTab period={period} custom={custom} />}
      {tab === 'rules' && <RulesTab />}
    </div>
  );
}
