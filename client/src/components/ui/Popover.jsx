import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/utils/cn';

const GAP = 6;
const VIEWPORT_PAD = 8;
const ARROW_GAP = 12;

/** Ochiq popoverlar tartibi: Escape faqat eng ustkisini (oxirgi ochilganini) yopadi */
const openStack = [];

/**
 * Trigger'ga bog'langan ochiluvchi oyna. Portal + fixed joylashuv — modal yoki
 * aylantiriladigan blok ichida ham qirqilmaydi; pastda joy bo'lmasa yuqoriga ochiladi.
 * Tashqariga bosilganda yoki Escape'da yopiladi. Holat tashqarida: `open` + `onOpenChange`.
 *
 * placement: 'bottom-start' | 'bottom-end' | 'right-start' | 'right-end'
 * matchWidth: panel kengligi trigger bilan bir xil bo'ladi
 * arrow: panel chetida trigger markaziga qaragan o'qcha (faqat right-* joylashuvlarida)
 */
export function Popover({
  open,
  onOpenChange,
  trigger,
  placement = 'bottom-end',
  matchWidth = false,
  arrow = false,
  className,
  wrapperClassName,
  children,
}) {
  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const [position, setPosition] = useState(null);
  const onOpenChangeRef = useRef(onOpenChange);
  useLayoutEffect(() => {
    onOpenChangeRef.current = onOpenChange;
  });

  const updatePosition = useCallback(() => {
    const anchor = rootRef.current?.getBoundingClientRect();
    if (!anchor) return;
    const panel = panelRef.current;
    const panelWidth = matchWidth ? anchor.width : (panel?.offsetWidth ?? 0);
    const panelHeight = panel?.offsetHeight ?? 0;

    let top;
    let left;
    if (placement === 'right-start' || placement === 'right-end') {
      top = placement === 'right-end' ? anchor.bottom - panelHeight : anchor.top;
      top = Math.min(Math.max(VIEWPORT_PAD, top), window.innerHeight - panelHeight - VIEWPORT_PAD);
      left = anchor.right + (arrow ? ARROW_GAP : GAP + 2);
    } else {
      const below = anchor.bottom + GAP;
      const fitsBelow = below + panelHeight <= window.innerHeight - VIEWPORT_PAD;
      top =
        fitsBelow || anchor.top - GAP - panelHeight < VIEWPORT_PAD
          ? below
          : anchor.top - GAP - panelHeight;
      left = placement === 'bottom-end' ? anchor.right - panelWidth : anchor.left;
    }

    left = Math.min(Math.max(VIEWPORT_PAD, left), window.innerWidth - panelWidth - VIEWPORT_PAD);
    setPosition({
      top,
      left,
      width: matchWidth ? anchor.width : undefined,
      arrowTop: anchor.top + anchor.height / 2 - top,
    });
  }, [arrow, matchWidth, placement]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    updatePosition();
    // Panel o'lchami ma'lum bo'lgach — aniq joylashtirish
    const frame = requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const token = {};
    openStack.push(token);

    const handlePointerDown = (event) => {
      // Ichma-ich ochilgan popover (masalan, popover ichidagi Select) ham 'ichki' hisoblanadi
      if (
        rootRef.current?.contains(event.target) ||
        panelRef.current?.contains(event.target) ||
        event.target.closest?.('[data-popover-panel]')
      ) {
        return;
      }
      onOpenChangeRef.current(false);
    };
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      // Modal Escape'ni olmaydi; ichma-ich bo'lsa faqat eng ustki popover yopiladi
      event.stopPropagation();
      if (openStack.at(-1) === token) onOpenChangeRef.current(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
      openStack.splice(openStack.indexOf(token), 1);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative', wrapperClassName)}>
      {trigger}
      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            data-popover-panel
            style={{
              top: position?.top ?? -9999,
              left: position?.left ?? -9999,
              width: position?.width,
              visibility: position ? 'visible' : 'hidden',
            }}
            className={cn(
              'fixed z-[1100] overflow-hidden rounded-xl bg-float text-primary shadow-[var(--sh-float-shadow)]',
              arrow && 'overflow-visible',
              className,
            )}
          >
            {arrow && position && (
              <span
                aria-hidden="true"
                style={{ top: position.arrowTop }}
                className="pointer-events-none absolute -start-[6px] size-[11px] -translate-y-1/2 rotate-45 border-s border-b border-[inherit] bg-[inherit]"
              />
            )}
            {children}
          </div>,
          document.body,
        )}
    </div>
  );
}
