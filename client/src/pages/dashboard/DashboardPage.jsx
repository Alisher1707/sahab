import { MessageCircleWarning } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useHelpMode } from '@/components/layout/helpMode';
import { Button } from '@/components/ui/Button';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useOrganization } from '@/hooks/useAccount';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useActiveStudentsGrowth,
  useDashboardSummary,
  useFinanceMonthly,
  useIncomeDebt,
} from '@/hooks/useDashboard';
import { currentMonthRange, toYearMonth } from '@/utils/date';

import { AttendanceChip } from './components/AttendanceChip';
import { BranchComparisonPanel } from './components/BranchComparisonPanel';
import { CardHelpModal } from './components/CardHelpModal';
import { CardSettingsPopover } from './components/CardSettingsPopover';
import { FinancePanel } from './components/FinancePanel';
import { GrowthPanel } from './components/GrowthPanel';
import { MonthSwitcher } from './components/MonthSwitcher';
import { QualityChip } from './components/QualityChip';
import { ScheduleToggle } from './components/ScheduleToggle';
import { StatCardGrid } from './components/StatCardGrid';
import { TrialBanner } from './components/TrialBanner';
import { useDashboardCards } from './useDashboardCards';

export default function DashboardPage() {
  const { t } = useTranslation();
  const branchId = useBranchId();
  const { enabled: helpMode, toggle: toggleHelpMode } = useHelpMode();

  const [month, setMonth] = useState(() => toYearMonth(new Date()));
  const [growthRange, setGrowthRange] = useState(() => currentMonthRange());
  const [incomeRange, setIncomeRange] = useState(() => currentMonthRange());
  const [debtRange, setDebtRange] = useState(() => currentMonthRange());
  const [financeMonths, setFinanceMonths] = useState(6);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [helpCard, setHelpCard] = useState(null);

  const { data: organization } = useOrganization();
  const { data: summary } = useDashboardSummary(branchId, month);
  const { data: growth } = useActiveStudentsGrowth(branchId, growthRange);
  const { data: income } = useIncomeDebt(branchId, incomeRange);
  const { data: debt } = useIncomeDebt(branchId, debtRange);
  const { data: finance } = useFinanceMonthly(branchId, financeMonths);
  const { cards, visibleCards, reorder, togglePin, showAll, reset } = useDashboardCards();

  const toggleSchedule = useCallback(() => setScheduleOpen((value) => !value), []);
  const closeHelp = useCallback(() => setHelpCard(null), []);
  const link = (page) => branchPath(branchId, page);

  return (
    <>
      <TrialBanner
        daysLeft={organization?.trialDaysLeft}
        tariffsPath={link(BRANCH_PAGES.tariffs)}
      />

      <div className="space-y-4">
        <div className="space-y-6">
          {/* Yuqori panel */}
          <div className="flex items-center gap-2 md:gap-3">
            <h1 className="sr-only">{t('dashboard.pageTitle')}</h1>
            <div className="flex min-w-0 items-center gap-2 overflow-hidden">
              <QualityChip
                to={link(BRANCH_PAGES.qualityReport)}
                quality={summary?.quality}
                month={month}
              />
            </div>

            <ScheduleToggle open={scheduleOpen} onToggle={toggleSchedule} />

            <div className="flex shrink-0 items-center justify-end gap-2">
              <AttendanceChip
                to={link(BRANCH_PAGES.attendanceReport)}
                attendance={summary?.attendance}
              />
              <MonthSwitcher value={month} onChange={setMonth} />
              <Button
                variant={helpMode ? 'selected' : 'outlined'}
                size="m"
                iconOnly
                aria-pressed={helpMode}
                aria-label={t('dashboard.helpToggle')}
                title={t('dashboard.helpToggle')}
                onClick={toggleHelpMode}
              >
                <MessageCircleWarning size={16} />
              </Button>
              <CardSettingsPopover
                cards={cards}
                onReorder={reorder}
                onTogglePin={togglePin}
                onShowAll={showAll}
                onReset={reset}
              />
            </div>
          </div>

          <StatCardGrid
            cards={visibleCards}
            stats={summary?.stats}
            branchId={branchId}
            helpMode={helpMode}
            onHelp={setHelpCard}
            onReorder={reorder}
          />
        </div>

        <div className="pt-6">
          <GrowthPanel range={growthRange} onRangeChange={setGrowthRange} data={growth} />
        </div>

        <div className="grid grid-cols-1 items-start gap-4 pb-20">
          <BranchComparisonPanel
            kind="income"
            range={incomeRange}
            onRangeChange={setIncomeRange}
            rows={income?.income}
            total={income?.total?.income}
          />
          <BranchComparisonPanel
            kind="debt"
            range={debtRange}
            onRangeChange={setDebtRange}
            rows={debt?.debt}
            total={debt?.total?.debt}
          />
          <FinancePanel data={finance} range={financeMonths} onRangeChange={setFinanceMonths} />
        </div>
      </div>

      <CardHelpModal
        card={helpCard}
        value={helpCard ? summary?.stats?.[helpCard.key] : 0}
        onClose={closeHelp}
      />
    </>
  );
}
