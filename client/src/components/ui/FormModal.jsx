import { X } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useCloseGuard } from '@/hooks/useCloseGuard';
import { cn } from '@/utils/cn';

import { CloseGuardDialog } from './CloseGuardDialog';
import { Modal } from './Modal';

/** Prod modal kengliklari: s 420, m 480, l 680, xl 1000 */
const WIDTHS = { s: 'w-[420px]', m: 'w-[480px]', l: 'w-[680px]', xl: 'w-[1000px]' };

/**
 * Prod forma oynasi (talaba qo'shish, to'lov, qaytarish ...): sarlavha + yopish tugmasi,
 * pastki chiziq, aylantiriladigan tana va ixtiyoriy pastki panel. Biror maydonga yozilgan bo'lsa
 * (yoki `dirty`), X / Escape / fon bilan yopishdan oldin tasdiq so'raladi (prod modalGuard).
 */
export function FormModal({ open = true, ...props }) {
  // Faqat ochiq paytda chiziladi — himoya holati har ochilishda yangidan boshlanadi
  return open ? <FormModalBody {...props} /> : null;
}

function FormModalBody({ onClose, title, titleExtra, size = 'm', footer, dirty, children }) {
  const { t } = useTranslation('common');
  const titleId = useId();
  const guard = useCloseGuard(onClose, dirty);
  return (
    <Modal
      open
      onClose={guard.requestClose}
      labelledBy={titleId}
      className={cn(
        'flex max-h-[calc(100dvh-56px)] max-w-[calc(100vw-32px)] flex-col overflow-hidden bg-[var(--sh-modal-body)] shadow-[0_24px_60px_-18px_rgba(15,23,42,0.35)]',
        WIDTHS[size] ?? WIDTHS.m,
      )}
    >
      <div className="contents" {...guard.trackProps}>
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--sh-modal-line)] px-4 py-3 md:px-6 md:py-4">
          <div className="flex min-w-0 items-center gap-2">
            <h2 id={titleId} className="m-0 truncate text-[20px] leading-6 font-semibold">
              {title}
            </h2>
            {titleExtra}
          </div>
          <button
            type="button"
            onClick={guard.requestClose}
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
      </div>
      <CloseGuardDialog {...guard.dialogProps} />
    </Modal>
  );
}

/** Forma pastidagi tugmalar qatori (prod: "flex gap-3 justify-end pt-4 border-t") */
export function FormActions({ children }) {
  return <div className="flex justify-end gap-3 border-t border-line pt-4">{children}</div>;
}
