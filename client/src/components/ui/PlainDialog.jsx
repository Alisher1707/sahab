import { useId } from 'react';

import { cn } from '@/utils/cn';

import { Modal } from './Modal';

/**
 * Prod'dagi oddiy oyna (Gravity Dialog'siz): 16px yumaloq burchak, p-6, sarlavha (header-2)
 * va ixtiyoriy izoh (width — Tailwind kenglik klassi), tana va o'ngdagi tugmalar. Ommaviy amallar oynalari shu ko'rinishda.
 */
export function PlainDialog({
  open = true,
  onClose,
  title,
  subtitle,
  width = 'w-[440px]',
  dismissible = true,
  headerEnd,
  className,
  children,
  footer,
}) {
  const titleId = useId();
  return (
    <Modal
      open={open}
      onClose={dismissible ? onClose : () => {}}
      labelledBy={titleId}
      className={cn(
        'flex max-h-[calc(100dvh-48px)] max-w-[calc(100vw-32px)] flex-col gap-4 rounded-2xl p-4 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.35)] md:p-6',
        width,
        className,
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id={titleId} className="m-0 text-[17px] leading-6 font-semibold md:text-[20px]">
            {title}
          </h2>
          {subtitle && <p className="m-0 text-[13px] leading-[18px] text-secondary">{subtitle}</p>}
        </div>
        {headerEnd}
      </div>
      <div className="flex min-h-0 flex-1 thin-scrollbar flex-col gap-3 overflow-y-auto">
        {children}
      </div>
      {footer && <div className="flex shrink-0 justify-end gap-3">{footer}</div>}
    </Modal>
  );
}
