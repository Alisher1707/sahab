import { useEffect, useId, useRef, useState } from 'react';

import { cn } from '@/utils/cn';

/**
 * Oddiy, klaviatura bilan ishlaydigan ochiluvchi menyu.
 * `renderTrigger({ open, toggle, triggerProps })` — tugmani chizadi.
 * `items` — [{ key, label, icon, onSelect, active }]
 */
export function DropdownMenu({ renderTrigger, items, align = 'end', className }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const itemRefs = useRef([]);
  const menuId = useId();
  const activeIndex = Math.max(
    items.findIndex((item) => item.active),
    0,
  );

  // Faqat ochilganda: faol bandga fokus va tashqariga bosilganda yopish
  useEffect(() => {
    if (!open) return undefined;

    itemRefs.current[activeIndex]?.focus();

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fokus faqat ochilish paytida
  }, [open]);

  const close = () => {
    setOpen(false);
    rootRef.current?.querySelector('[aria-haspopup]')?.focus();
  };

  const handleMenuKeyDown = (event) => {
    const index = itemRefs.current.indexOf(document.activeElement);
    const last = items.length - 1;
    const focusAt = (i) => itemRefs.current[i]?.focus();

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusAt(index >= last ? 0 : index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusAt(index <= 0 ? last : index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusAt(0);
        break;
      case 'End':
        event.preventDefault();
        focusAt(last);
        break;
      case 'Escape':
      case 'Tab':
        close();
        break;
      default:
    }
  };

  return (
    <div ref={rootRef} className="relative">
      {renderTrigger({
        open,
        toggle: () => setOpen((value) => !value),
        triggerProps: {
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-controls': open ? menuId : undefined,
        },
      })}

      {open && (
        <ul
          id={menuId}
          role="menu"
          onKeyDown={handleMenuKeyDown}
          className={cn(
            'absolute top-[calc(100%+6px)] z-30 min-w-[100px] rounded-xl bg-float py-1',
            'shadow-[var(--sh-float-shadow)]',
            align === 'end' ? 'end-0' : 'start-0',
            className,
          )}
        >
          {items.map((item, index) => (
            <li key={item.key} role="none">
              <button
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                type="button"
                role="menuitem"
                aria-current={item.active || undefined}
                onClick={() => {
                  item.onSelect?.();
                  close();
                }}
                className={cn(
                  'flex h-7 w-full items-center gap-2 px-3 text-start text-[13px] text-primary',
                  'outline-none hover:bg-hover focus-visible:bg-hover',
                  item.danger && 'text-text-danger',
                )}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
