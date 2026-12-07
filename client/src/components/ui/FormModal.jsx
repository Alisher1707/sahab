import { X } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/utils/cn';

import { Modal } from './Modal';

/** Prod modal kengliklari: s 420, m 480, l 680, xl 1000 */
const WIDTHS = { s: 'w-[420px]', m: 'w-[480px]', l: 'w-[680px]', xl: 'w-[1000px]' };

/**
 * Prod forma oynasi (talaba qo'shish, to'lov, qaytarish ...): sarlavha + yopish tugmasi,
 * pastki chiziq, aylantiriladigan tana va ixtiyoriy pastki panel.
 */
export function FormModal({
  open = true,
  onClose,
  title,
  titleExtra,
  size = 'm',
  footer,
  children,
}) {
  const { t } = useTranslation('common');
  const titleId = useId();
  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className={cn(
        'flex max-h-[calc(100dvh-56px)] max-w-[calc(100vw-32px)] flex-col overflow-hidden bg-[var(--sh-modal-body)] shadow-[0_24px_60px_-18px_rgba(15,23,42,0.35)]',
        WIDTHS[size] ?? WIDTHS.m,
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--sh-modal-line)] px-4 py-3 md:px-6 md:py-4">
        <div className="flex min-w-0 items-center gap-2">
          <h2 id={titleId} className="m-0 truncate text-[20px] leading-6 font-semibold">
            {title}
          </h2>
          {titleExtra}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="flex size-7 shrink-0 items-center justify-center rounded-[10px] bg-ctl-hover text-primary transition-colors hover:bg-[var(--sh-line-hover)]"
        >
          <X size={16} />
        </button>
      </div>
      <div className="min-h-0 flex-1 thin-scrollbar overflow-auto p-4 md:px-6 md:py-5">
        {children}
      </div>
      {footer && (
        <div className="shrink-0 border-t border-line bg-[var(--sh-modal-body)] px-4 py-3 md:px-6 md:py-4">
          {footer}
        </div>
      )}
    </Modal>
  );
}

/** Forma pastidagi tugmalar qatori (prod: "flex gap-3 justify-end pt-4 border-t") */
export function FormActions({ children }) {
  return <div className="flex justify-end gap-3 border-t border-line pt-4">{children}</div>;
}
