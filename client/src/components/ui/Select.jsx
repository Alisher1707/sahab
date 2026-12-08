import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';

import { cn } from '@/utils/cn';

import { Popover } from './Popover';

/**
 * Ochiluvchi tanlov ro'yxati (bitta yoki bir nechta qiymat).
 * `options`: [{ value, label, dot? }] — `dot` rang berilsa, nom oldida nuqta chiqadi.
 */
export function Select({
  value,
  onChange,
  options,
  multiple = false,
  placeholder,
  size = 'l',
  emptyText = '',
  invalid,
  disabled = false,
  className,
  ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const selected = multiple ? (value ?? []) : value;

  const isSelected = (optionValue) =>
    multiple ? selected.includes(optionValue) : selected === optionValue;

  const pick = (optionValue) => {
    if (multiple) {
      onChange(
        isSelected(optionValue)
          ? selected.filter((item) => item !== optionValue)
          : [...selected, optionValue],
      );
      return;
    }
    onChange(optionValue);
    setOpen(false);
  };

  const labels = options.filter((option) => isSelected(option.value)).map((o) => o.label);

  return (
    <Popover
      open={open && !disabled}
      onOpenChange={(value) => !disabled && setOpen(value)}
      placement="bottom-start"
      matchWidth
      className="max-h-72 thin-scrollbar overflow-y-auto rounded-xl border border-line py-1"
      wrapperClassName={cn('w-full', className)}
      trigger={
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel}
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'flex w-full items-center justify-between gap-2 border border-ctl-line bg-ctl ps-3 pe-2 text-start text-[13px] text-primary transition-colors hover:border-line-hover',
            size === 'l' ? 'h-8 rounded-xl' : 'h-7 rounded-[10px]',
            open && 'border-line-active',
            invalid && 'border-danger',
            disabled && 'cursor-default opacity-60 hover:border-ctl-line',
          )}
        >
          <span className={cn('truncate', !labels.length && 'text-hint')}>
            {labels.length ? labels.join(', ') : placeholder}
          </span>
          <ChevronDown size={16} className="shrink-0 text-secondary" aria-hidden="true" />
        </button>
      }
    >
      {options.length === 0 ? (
        <div className="min-h-8 px-3 py-2 text-[13px] text-hint">{emptyText}</div>
      ) : (
        <ul role="listbox" aria-multiselectable={multiple || undefined} className="m-0 p-0">
          {options.map((option) => (
            <li key={option.value} role="option" aria-selected={isSelected(option.value)}>
              <button
                type="button"
                onClick={() => pick(option.value)}
                className={cn(
                  'flex h-7 w-full items-center gap-2 px-2.5 text-start text-[13px] text-primary transition-colors hover:bg-hover',
                  isSelected(option.value) && 'bg-selection',
                )}
              >
                {option.dot && (
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: option.dot }}
                    aria-hidden="true"
                  />
                )}
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {multiple && isSelected(option.value) && (
                  <Check size={14} className="shrink-0 text-text-brand" aria-hidden="true" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Popover>
  );
}
