import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';

import { InstallAppButton } from '@/components/common/InstallAppButton';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { SahabLogo } from '@/components/common/SahabLogo';
import { ThemeToggle } from '@/components/common/ThemeToggle';

import { CloudScene } from './CloudScene';

const headingClass = 'm-0 font-display font-bold tracking-[-0.015em] text-balance';

/**
 * Auth sahifalari karkasi: chapda brend va bulutlar (desktop), o'ngda shisha karta.
 * Sahifa kontenti <Outlet /> orqali karta ichiga tushadi.
 */
export function AuthLayout() {
  const { t } = useTranslation();

  return (
    <div className="relative isolate flex min-h-screen flex-col lg:grid lg:h-screen lg:grid-cols-[600px_minmax(0,1fr)]">
      <header className="absolute end-4 top-[calc(max(12px,env(safe-area-inset-top))+18px)] z-10 flex items-center gap-2 lg:end-8 lg:top-6">
        <InstallAppButton />
        <LanguageSwitcher />
        <ThemeToggle />
      </header>

      <div className="cloud-scene-area pointer-events-none absolute inset-y-0 start-0 -z-10 hidden lg:block">
        <CloudScene variant="desktop" />
      </div>

      {/* Desktop: chap ustun */}
      <div className="hidden lg:block">
        <section className="relative flex h-full flex-col gap-10 overflow-hidden px-14 py-12 text-primary">
          <SahabLogo className="-ms-3 h-[100px]" />
          <div className="relative flex max-w-[440px] flex-col gap-3.5">
            <h2 className={`${headingClass} text-[40px] leading-[1.12]`}>
              {t('authLayout.heroTitle')}
            </h2>
            <span className="text-[17px] leading-6 text-secondary">
              {t('authLayout.heroSubtitle')}
            </span>
          </div>
        </section>
      </div>

      {/* Mobil: yuqori qism */}
      <div className="absolute inset-x-0 top-0 lg:hidden">
        <section className="relative flex flex-col gap-4 overflow-hidden px-6 pt-[max(12px,env(safe-area-inset-top))] pb-7 text-primary">
          <CloudScene variant="mobile" />
          <SahabLogo className="-ms-2 h-[72px]" />
          <div className="relative flex max-w-[280px] flex-col gap-2">
            <h2 className={`${headingClass} text-2xl leading-[1.15]`}>
              {t('authLayout.heroTitle')}
            </h2>
          </div>
        </section>
      </div>

      <main className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
        <div className="flex min-h-screen flex-1 flex-col items-center px-6 pt-[200px] pb-10 sm:px-10 lg:min-h-0 lg:py-20">
          <div className="my-auto flex w-full justify-center lg:w-[488px] lg:max-w-full lg:rounded-[var(--sh-r-card)] lg:border lg:border-glass-line lg:bg-glass lg:px-11 lg:py-10 lg:shadow-[var(--sh-glass-shadow)] lg:backdrop-blur-[22px] lg:backdrop-saturate-[1.25]">
            <div className="flex w-full max-w-[400px] flex-col gap-7">
              <Outlet />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
