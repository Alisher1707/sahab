import { useEffect } from 'react';

import { cn } from '@/utils/cn';

/**
 * Menyu yonidan chiqadigan panel (qidiruv, bildirishnomalar...).
 * Qolgan qism qorong'i parda bilan yopiladi; pardaga bosish yoki Escape — yopadi.
 * `offset` — menyu kengligi (yig'ilgan/yoyilgan holatga qarab).
 */
export function SidePanel({ open, onClose, offset, width = 300, label, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'fixed inset-y-0 end-0 z-20 bg-black/60 transition-opacity duration-200',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        style={{ insetInlineStart: offset }}
      />
      <div
        role="dialog"
        aria-label={label}
        aria-hidden={!open}
        inert={!open}
        className={cn(
          'fixed inset-y-0 z-20 overflow-hidden bg-[var(--sh-panel-bg)] text-primary backdrop-blur-[22px] backdrop-saturate-[1.2] transition-[transform,opacity] duration-200',
          'shadow-[1px_0_0_0_var(--sh-aside-line),18px_0_40px_-24px_rgba(15,23,42,0.35)]',
          open ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0',
        )}
        style={{ insetInlineStart: offset, width }}
      >
        {open && children}
      </div>
    </>
  );
}
