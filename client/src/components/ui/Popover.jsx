import { useEffect, useRef } from 'react';

import { cn } from '@/utils/cn';

const PLACEMENTS = {
  'bottom-end': 'top-[calc(100%+6px)] end-0',
  'bottom-start': 'top-[calc(100%+6px)] start-0',
  'right-start': 'start-[calc(100%+8px)] top-0',
};

/**
 * Trigger'ga bog'langan ochiluvchi oyna. Tashqariga bosilganda yoki Escape'da yopiladi.
 * Holat tashqarida boshqariladi: `open` + `onOpenChange`.
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  placement = 'bottom-end',
  className,
  wrapperClassName,
  children,
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) onOpenChange(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onOpenChange(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className={cn('relative', wrapperClassName)}>
      {trigger}
      {open && (
        <div
          role="dialog"
          className={cn(
            'absolute z-40 overflow-hidden rounded-xl bg-float text-primary shadow-[var(--sh-float-shadow)]',
            PLACEMENTS[placement],
            className,
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}
