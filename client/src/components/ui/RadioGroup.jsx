import { useId } from 'react';

import { cn } from '@/utils/cn';

/**
 * Radio tugmalar guruhi (Gravity Radio size=l: 17px doira, 15px matn).
 * `options`: [{ value, label }]
 */
export function RadioGroup({ name, value, onChange, options, invalid, className, ariaLabel }) {
  const fallbackName = useId();

  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('flex gap-4', className)}>
      {options.map((option) => (
        <label
          key={option.value}
          className="inline-flex cursor-pointer items-center gap-2 text-[15px] leading-[18px] text-primary select-none"
        >
          <input
            type="radio"
            name={name ?? fallbackName}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            aria-invalid={invalid || undefined}
            className={cn(
              'm-0 size-[17px] shrink-0 cursor-pointer appearance-none rounded-full border border-line-hover bg-transparent transition-all',
              'checked:border-[5px] checked:border-brand',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand',
              invalid && 'border-danger',
            )}
          />
          {option.label}
        </label>
      ))}
    </div>
  );
}
