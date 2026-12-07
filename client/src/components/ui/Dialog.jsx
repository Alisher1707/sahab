import { X } from 'lucide-react';
import { useId } from 'react';

import { cn } from '@/utils/cn';

import { Button } from './Button';
import { Modal } from './Modal';

/** Gravity Dialog kengliklari */
const WIDTHS = { s: 'w-[480px]', m: 'w-[720px]', l: 'w-[900px]' };

/**
 * Gravity `Dialog`: sarlavha (17/600), yopish tugmasi, tana va pastki tugmalar.
 * Prod: header 20px 56px 10px 32px, body 10px 32px, footer — "Bekor qiliş" + asosiy amal.
 *
 * footer: { cancelText, onCancel, applyText, onApply, applyDisabled, loading, extra }
 */
export function Dialog({ open, onClose, size = 'm', caption, footer, className, children }) {
  const titleId = useId();
  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      className={cn(
        'relative flex max-h-[calc(100dvh-56px)] max-w-[calc(100vw-32px)] flex-col overflow-hidden bg-modal shadow-[0_24px_60px_-18px_rgba(15,23,42,0.35)]',
        WIDTHS[size] ?? WIDTHS.m,
        className,
      )}
    >
      <Button
        variant="flat"
        size="l"
        iconOnly
        onClick={onClose}
        aria-label="close"
        className="absolute end-3 top-3 text-primary"
      >
        <X size={18} aria-hidden="true" />
      </Button>
      <div className="shrink-0 ps-8 pe-14 pt-5 pb-2.5">
        <h2 id={titleId} className="m-0 text-[17px] leading-6 font-semibold text-primary">
          {caption}
        </h2>
      </div>
      <div className="min-h-0 flex-1 thin-scrollbar overflow-auto px-8 py-2.5 text-[13px]">
        {children}
      </div>
      {footer && (
        <div className="flex shrink-0 items-center gap-2 px-8 pt-7 pb-7">
          {footer.extra}
          <div className="ms-auto flex items-center gap-2">
            {footer.onCancel && (
              <Button
                variant={footer.onApply ? 'flat' : 'normal'}
                size="l"
                className="h-9 min-w-[128px] px-5 font-semibold text-primary"
                onClick={footer.onCancel}
              >
                {footer.cancelText}
              </Button>
            )}
            {footer.onApply && (
              <Button
                variant="action"
                size="l"
                className="h-9 min-w-[128px] px-5 font-semibold"
                loading={footer.loading}
                disabled={footer.applyDisabled}
                onClick={footer.onApply}
              >
                {footer.applyText}
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
