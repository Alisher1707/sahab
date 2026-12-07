import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';

/**
 * Tanlangan qatorlar uchun pastki panel (prod `BatchActionsBar`):
 * "N ta tanlandi" | amallar | yopish.
 * actions: [{ key, label, icon, variant?, loading?, onClick }]
 */
export function BatchActionsBar({ count, actions, onClear }) {
  const { t } = useTranslation('common');
  if (count <= 0) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-50 w-full -translate-x-1/2 px-2 sm:w-auto">
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-line bg-float px-3 py-2 shadow-2xl sm:gap-3 sm:px-4 sm:py-3">
        <span className="text-[15px] leading-5 font-semibold whitespace-nowrap">
          {t('batchActions.selected', { count })}
        </span>
        <div className="hidden h-5 w-px bg-line sm:block" />
        {actions.map(({ key, label, icon: Icon, variant = 'outlined', loading, onClick }) => (
          <Button key={key} variant={variant} size="l" loading={loading} onClick={onClick}>
            {Icon && <Icon size={16} aria-hidden="true" />}
            {label}
          </Button>
        ))}
        <Button
          variant="flat"
          size="l"
          iconOnly
          aria-label={t('batchActions.clear')}
          onClick={onClear}
        >
          <X size={16} />
        </Button>
      </div>
    </div>
  );
}
