import { Sparkles } from 'lucide-react';
import { Suspense, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { Spinner } from '@/components/ui/Spinner';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useOrganization } from '@/hooks/useAccount';
import { useBranchId } from '@/hooks/useBranchId';

import { HelpModeContext } from './helpMode';
import { Sidebar } from './sidebar/Sidebar';
import { TrialBanner } from './TrialBanner';

/** Tizim ichidagi asosiy karkas: chapda menyu, o'ngda sahifa kontenti. */
export function AppLayout() {
  const { t } = useTranslation();
  const branchId = useBranchId();
  const { data: organization } = useOrganization();
  const [helpMode, setHelpMode] = useState(false);

  const toggle = useCallback(() => setHelpMode((value) => !value), []);
  const helpValue = useMemo(() => ({ enabled: helpMode, toggle }), [helpMode, toggle]);

  return (
    <HelpModeContext value={helpValue}>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="relative isolate h-screen min-w-0 flex-1 overflow-auto p-2 md:px-[26px] md:py-[22px]">
          <TrialBanner
            daysLeft={organization?.trialDaysLeft}
            tariffsPath={branchPath(branchId, BRANCH_PAGES.tariffs)}
          />
          {/* Sahifalar prod namespace'larini dangasa yuklaydi — shu yerda kutiladi */}
          <Suspense
            fallback={
              <div className="flex justify-center py-16 text-secondary">
                <Spinner />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>

        <button
          type="button"
          title={t('ai.assistant')}
          aria-label={t('ai.assistant')}
          className="fixed end-6 bottom-6 z-40 flex size-14 items-center justify-center rounded-full bg-brand text-white shadow-[0_0_0_4px_color-mix(in_srgb,var(--sh-brand)_25%,transparent),0_10px_30px_-8px_rgb(0_104_255/0.7)] transition-transform hover:scale-105"
        >
          <Sparkles size={24} aria-hidden="true" />
        </button>
      </div>
    </HelpModeContext>
  );
}
