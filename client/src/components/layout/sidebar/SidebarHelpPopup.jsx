import { MessageCircleWarning, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';

/** Menyu bandi yonida ochiladigan yordam oynasi (yordam rejimida "i" bosilganda). */
export function SidebarHelpPopup({ helpKey, onClose }) {
  const { t } = useTranslation();
  const { t: tHelp } = useTranslation('help');
  const ref = useRef(null);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!ref.current?.contains(event.target) && !event.target.closest('[data-help-badge]')) {
        onClose();
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={tHelp(`${helpKey}.title`)}
      className="absolute start-[calc(100%-8px)] top-0 z-50 flex max-h-[min(70vh,640px)] w-[440px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-line bg-float text-primary shadow-xl"
    >
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-selection text-text-brand">
          <MessageCircleWarning size={14} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">
          {tHelp(`${helpKey}.title`)}
        </span>
        <Button variant="flat" size="s" iconOnly aria-label={t('common.close')} onClick={onClose}>
          <X size={16} />
        </Button>
      </div>
      <div className="min-h-0 flex-1 thin-scrollbar overflow-y-auto px-4 py-3 text-[15px] leading-6">
        <p className="m-0">{tHelp(`${helpKey}.body`)}</p>
      </div>
    </div>
  );
}
