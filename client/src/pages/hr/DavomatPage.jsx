import { FileSpreadsheet, Send } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { ExcusedTab, ReviewTab } from '@/components/hr/davomat/ExcusedReviewTabs';
import { JournalTab } from '@/components/hr/davomat/JournalTab';
import { ReportTab } from '@/components/hr/davomat/ReportTab';
import { TodayTab } from '@/components/hr/davomat/TodayTab';
import { SettingsTab, WorkTab } from '@/components/hr/davomat/WorkSettingsTabs';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useDavomatStatus } from '@/hooks/useDavomat';
import { useToday } from '@/hooks/useToday';
import { useUrlParams } from '@/hooks/useUrlParams';
import { davomatService } from '@/services/davomat.service';
import { monthName } from '@/utils/date';

const TABS = ['today', 'journal', 'report', 'excused', 'review', 'work', 'settings'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** HR → Davomat (prod `/hr/davomat/:tab`): xodimlar va ustozlarning kelish-ketishi */
export default function DavomatPage() {
  const { t, i18n } = useTranslation('davomat');
  const { tab: rawTab } = useParams();
  const tab = TABS.includes(rawTab) ? rawTab : 'today';
  const branchId = useBranchId();
  const navigate = useNavigate();
  const now = useToday();
  const defaults = useMemo(() => {
    return {
      dv_kind: '',
      dv_month: `${now.getFullYear()}-${pad(now.getMonth() + 1)}`,
      dv_from: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
      dv_to: iso(now),
      dv_by: 'branch',
    };
  }, [now]);
  const [params, setParams] = useUrlParams(defaults);
  const { data: statusData } = useDavomatStatus();
  const status = statusData?.data;
  const filter = useMemo(() => ({ kind: params.dv_kind || null }), [params.dv_kind]);
  const goTab = (value) =>
    navigate({
      pathname: branchPath(
        branchId,
        `${BRANCH_PAGES.hrDavomat}${value === 'today' ? '' : `/${value}`}`,
      ),
      search: window.location.search,
    });
  const exportExcel = () =>
    (tab === 'journal'
      ? davomatService.journalExcel(params.dv_month, filter)
      : davomatService.reportExcel({
          ...filter,
          date_from: params.dv_from,
          date_to: params.dv_to,
          group_by: params.dv_by,
        })
    ).catch(() => toast.error(t('report.empty')));
  const withFilters = ['today', 'journal', 'report', 'excused', 'work'].includes(tab);
  const reviewCount = status?.review_count ?? 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-[var(--sh-base-bg)]">
        {status?.bot.connected && status.bot.username && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line bg-tone-info-bg px-4 py-2 text-[13px]">
            <Send size={16} className="shrink-0 text-text-info" />
            <span>{t('bot.linkLabel')}</span>
            <a
              href={`https://t.me/${status.bot.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-text-brand hover:underline"
            >
              @{status.bot.username}
            </a>
            <span className="text-secondary">{t('bot.linkHint')}</span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-3">
          <h1 className="font-display text-[20px] leading-7 font-semibold">{t('title')}</h1>
          <span className="text-[13px] text-secondary first-letter:uppercase">
            {`${now.getDate()} ${monthName(now.getMonth(), i18n.language)} ${now.getFullYear()}`}
          </span>
          <Tabs
            value={tab}
            onChange={goTab}
            items={TABS.map((value) => ({
              value,
              label:
                value === 'review' && reviewCount ? (
                  <>
                    {t('tabs.review')}
                    <span className="ms-1 rounded-full bg-danger px-1.5 text-[11px] leading-4 font-semibold text-white">
                      {reviewCount}
                    </span>
                  </>
                ) : (
                  t(`tabs.${value}`)
                ),
            }))}
          />
          {withFilters && (
            <div className="ms-auto flex flex-wrap items-center gap-2">
              <span className="w-[180px]">
                <Select
                  value={params.dv_kind}
                  onChange={(value) => setParams({ dv_kind: value || '' })}
                  options={[
                    { value: '', label: t('filters.allPeople') },
                    { value: 'teacher', label: t('filters.teachers') },
                    { value: 'leadership', label: t('filters.leadership') },
                    { value: 'sales', label: t('filters.sales') },
                    { value: 'branch', label: t('filters.branch') },
                  ]}
                />
              </span>
              {(tab === 'journal' || tab === 'report') && (
                <Button size="l" onClick={exportExcel}>
                  <FileSpreadsheet size={14} />
                  {t('filters.excel')}
                </Button>
              )}
            </div>
          )}
        </div>
        {status && !status.bot.connected && (
          <div className="px-4 pt-3">
            <Notice
              theme="warning"
              title={t('bot.needTitle')}
              message={t('bot.needText')}
              actions={
                <Button size="m" onClick={() => goTab('settings')}>
                  {t('bot.open')}
                </Button>
              }
            />
          </div>
        )}
        <div className="min-h-0 flex-1 thin-scrollbar overflow-auto p-4">
          {tab === 'today' && <TodayTab filter={filter} />}
          {tab === 'journal' && (
            <JournalTab
              filter={filter}
              month={params.dv_month}
              onMonth={(value) => setParams({ dv_month: value })}
            />
          )}
          {tab === 'report' && (
            <ReportTab
              filter={filter}
              from={params.dv_from}
              to={params.dv_to}
              groupBy={params.dv_by}
              onRange={(from, to) => setParams({ dv_from: from, dv_to: to })}
              onGroupBy={(value) => setParams({ dv_by: value })}
            />
          )}
          {tab === 'excused' && (
            <ExcusedTab
              filter={filter}
              from={params.dv_from}
              to={params.dv_to}
              onRange={(from, to) => setParams({ dv_from: from, dv_to: to })}
            />
          )}
          {tab === 'review' && <ReviewTab />}
          {tab === 'work' && <WorkTab filter={filter} />}
          {tab === 'settings' && <SettingsTab />}
        </div>
      </div>
    </div>
  );
}
