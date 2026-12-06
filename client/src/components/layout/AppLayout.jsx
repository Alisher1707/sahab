import { Sparkles } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { HelpModeContext } from './helpMode';
import { Sidebar } from './sidebar/Sidebar';

/** Tizim ichidagi asosiy karkas: chapda menyu, o'ngda sahifa kontenti. */
export function AppLayout() {
  const { t } = useTranslation();
  const [helpMode, setHelpMode] = useState(false);

  const toggle = useCallback(() => setHelpMode((value) => !value), []);
  const helpValue = useMemo(() => ({ enabled: helpMode, toggle }), [helpMode, toggle]);

  return (
    <HelpModeContext value={helpValue}>
      <div className="flex min-h-screen">
        <Sidebar />
        <main className="relative isolate h-screen min-w-0 flex-1 overflow-auto p-2 md:px-[26px] md:py-[22px]">
          <Outlet />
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
