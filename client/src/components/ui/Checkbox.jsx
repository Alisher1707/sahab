import { Check } from 'lucide-react';

import { cn } from '@/utils/cn';

/** Belgilash katakchasi (17px, Gravity Checkbox ko'rinishida). */
export function Checkbox({ checked, onChange, label, className, ...props }) {
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 select-none', className)}>
      <span className="relative flex size-[17px] shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange?.(event.target.checked)}
          className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-[4px] border border-line-hover bg-transparent transition-colors checked:border-brand checked:bg-brand focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand"
          {...props}
        />
        <Check
          size={12}
          strokeWidth={3}
          aria-hidden="true"
          className="pointer-events-none relative text-white opacity-0 peer-checked:opacity-100"
        />
      </span>
      {label && <span className="text-[15px] leading-5 text-primary">{label}</span>}
    </label>
  );
}
