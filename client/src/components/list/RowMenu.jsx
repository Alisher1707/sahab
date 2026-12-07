import { Ellipsis } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Popover } from '@/components/ui/Popover';
import { cn } from '@/utils/cn';

/**
 * Jadval qatoridagi "…" menyusi (Gravity DropdownMenu). Portal orqali ochiladi —
 * jadvalning overflow'i uni kesmaydi.
 * items: [{ key, label, icon?, danger?, onSelect }]
 */
export function RowMenu({ items, label = 'actions' }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;

  return (
    <div onClick={(event) => event.stopPropagation()}>
      <Popover
        open={open}
        onOpenChange={setOpen}
        placement="bottom-end"
        className="min-w-[160px] py-1"
        trigger={
          <Button
            variant="flat"
            size="m"
            iconOnly
            aria-label={label}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <Ellipsis size={16} />
          </Button>
        }
      >
        <ul role="menu">
          {items.map(({ key, label: text, icon: Icon, danger, onSelect }) => (
            <li key={key} role="none">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onSelect?.();
                }}
                className={cn(
                  'flex h-7 w-full items-center gap-2 px-3 text-start text-[13px] outline-none hover:bg-hover focus-visible:bg-hover',
                  danger ? 'text-tone-danger-fg' : 'text-primary',
                )}
              >
                {Icon && <Icon size={16} aria-hidden="true" />}
                <span className="truncate">{text}</span>
              </button>
            </li>
          ))}
        </ul>
      </Popover>
    </div>
  );
}
