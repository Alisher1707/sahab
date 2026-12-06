import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/utils/cn';

/** Markazdagi modal oyna: qorong'i fon, Escape va fonga bosish bilan yopiladi. */
export function Modal({ open, onClose, labelledBy, className, children }) {
  const contentRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    contentRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={contentRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={cn(
          'max-h-[calc(100vh-2rem)] overflow-y-auto rounded-[18px] bg-modal text-primary shadow-2xl outline-none',
          className,
        )}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
