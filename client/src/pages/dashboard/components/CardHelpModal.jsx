import { CircleCheck, CircleX, Lightbulb, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

const SECTIONS = [
  {
    key: 'includes',
    icon: CircleCheck,
    box: 'bg-emerald-500/15',
    title: 'text-emerald-600 dark:text-emerald-400',
  },
  { key: 'excludes', icon: CircleX, box: 'bg-red-500/15', title: 'text-red-600 dark:text-red-400' },
  {
    key: 'example',
    icon: Lightbulb,
    box: 'bg-sky-500/15',
    title: 'text-sky-600 dark:text-sky-400',
  },
];

/** Karta nimani sanashi haqida tushuntirish (yordam rejimida "i" bosilganda). */
export function CardHelpModal({ card, value, onClose }) {
  const { t } = useTranslation();
  if (!card) return null;

  const Icon = card.icon;
  const base = `dashboard.cardsHelp.${card.key}`;
  const titleId = `card-help-${card.key}`;

  return (
    <Modal open onClose={onClose} labelledBy={titleId} className="w-[min(94vw,520px)]">
      <div className="flex items-start gap-3 border-b border-line p-5">
        <span
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-xl',
            card.soft,
            card.tone,
          )}
        >
          <Icon size={22} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <span id={titleId} className="block text-[15px] leading-5 font-semibold">
            {t(`dashboard.cards.${card.key}`)}
          </span>
          <span className="block text-[13px] leading-[18px] text-secondary">
            {t('dashboard.cardHelp.currentValue')}:{' '}
            <span className="font-semibold">{formatNumber(value ?? 0)}</span>
          </span>
        </div>
        <Button variant="flat" size="s" iconOnly aria-label={t('common.close')} onClick={onClose}>
          <X size={16} />
        </Button>
      </div>

      <div className="flex flex-col gap-3 p-5">
        <div>
          <span className="mb-1 block text-[11px] leading-4 tracking-wide text-secondary uppercase">
            {t('dashboard.cardHelp.meaning')}
          </span>
          <span className="block text-[15px] leading-5">{t(`${base}.meaning`)}</span>
        </div>

        {SECTIONS.map(({ key, icon: SectionIcon, box, title }) => (
          <div key={key} className={cn('flex gap-3 rounded-xl p-3', box)}>
            <div className={cn('mt-0.5 shrink-0', title)}>
              <SectionIcon size={16} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <span className={cn('mb-0.5 block text-[13px] leading-[18px] font-semibold', title)}>
                {t(`dashboard.cardHelp.${key}`)}
              </span>
              <span className="block text-[15px] leading-5">{t(`${base}.${key}`)}</span>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
