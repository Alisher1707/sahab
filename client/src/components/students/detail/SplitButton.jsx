import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Popover } from '@/components/ui/Popover';
import { cn } from '@/utils/cn';

const ITEM_TONE = {
  danger: 'text-text-danger',
  warning: 'text-text-warning',
};

/**
 * Prod "To'lov" tugmasi: asosiy amal + o'qcha bilan ochiladigan qo'shimcha amallar
 * (qaytarish, ayirib berish, qarz, o'tkazmalar). items: [{ key, label, icon, theme, onSelect }]
 */
export function SplitButton({
  variant = 'outlined',
  size = 'l',
  iconSize = 16,
  label,
  icon: Icon,
  onClick,
  items,
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const hasMenu = items.length > 0;

  return (
    <div className="flex">
      <Button
        variant={variant}
        size={size}
        iconOnly={compact}
        onClick={onClick}
        title={compact ? label : undefined}
        aria-label={compact ? label : undefined}
        className={cn(hasMenu && 'rounded-e-none')}
      >
        {Icon && <Icon size={iconSize} aria-hidden="true" />}
        {!compact && label}
      </Button>
      {hasMenu && (
        <Popover
          open={open}
          onOpenChange={setOpen}
          placement="bottom-end"
          className="min-w-[180px] overflow-hidden rounded-xl border border-line py-1"
          trigger={
            <Button
              variant={variant}
              size={size}
              iconOnly
              aria-haspopup="menu"
              aria-expanded={open}
              onClick={() => setOpen((value) => !value)}
              className="rounded-s-none border-s-0"
            >
              <ChevronDown size={iconSize} aria-hidden="true" />
            </Button>
          }
        >
          <ul role="menu">
            {items.map((item) => (
              <li key={item.key} role="none">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    item.onSelect();
                  }}
                  className={cn(
                    'flex h-8 w-full items-center gap-2 px-3 py-1 text-start text-[13px] whitespace-nowrap outline-none hover:bg-hover focus-visible:bg-hover',
                    ITEM_TONE[item.theme] ?? 'text-primary',
                  )}
                >
                  {item.icon && <item.icon size={16} aria-hidden="true" />}
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </Popover>
      )}
    </div>
  );
}
