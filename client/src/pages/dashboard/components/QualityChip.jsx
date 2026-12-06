import { ArrowRight, Ban, CircleAlert, CircleCheck, Clock, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { formatYearMonth } from '@/utils/date';
import { cn } from '@/utils/cn';

import { HeadChip } from './HeadChip';

function Counter({ icon: Icon, label, value, className }) {
  return (
    <span className={cn('flex items-center gap-1 whitespace-nowrap', className)}>
      <Icon size={14} className="shrink-0" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      <span className="text-[15px] leading-5 font-semibold tabular-nums">{value}</span>
    </span>
  );
}

/** Sifat nazoratchi: xatolar, tuzatilganlar, tuzatib bo'lmaydiganlar va navbatdagilar. */
export function QualityChip({ to, quality, month }) {
  const { t, i18n } = useTranslation();

  return (
    <HeadChip to={to} className="gap-x-3">
      <span className="flex items-center gap-1.5">
        <ShieldCheck size={16} className="shrink-0 text-text-brand" aria-hidden="true" />
        <span className="font-semibold whitespace-nowrap">{t('dashboard.quality.title')}</span>
      </span>
      <Counter
        icon={CircleAlert}
        label={t('dashboard.quality.errors')}
        value={quality?.errors ?? 0}
        className="text-emerald-600 dark:text-emerald-400"
      />
      <Counter
        icon={CircleCheck}
        label={t('dashboard.quality.fixed')}
        value={quality?.fixed ?? 0}
        className="[&>svg]:text-secondary"
      />
      <Counter
        icon={Ban}
        label={t('dashboard.quality.unfixable')}
        value={quality?.unfixable ?? 0}
        className="[&>svg]:text-secondary"
      />
      <Counter
        icon={Clock}
        label={t('dashboard.quality.queued')}
        value={quality?.queued ?? 0}
        className="text-amber-600 dark:text-amber-400"
      />
      <span className="flex items-center gap-1.5">
        <span className="text-[11px] leading-4 whitespace-nowrap text-hint">
          {formatYearMonth(month, i18n.resolvedLanguage)}
        </span>
        <ArrowRight size={12} className="shrink-0 text-text-brand" aria-hidden="true" />
      </span>
    </HeadChip>
  );
}
