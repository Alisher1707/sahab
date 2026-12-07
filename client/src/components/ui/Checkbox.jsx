import { Check, Minus } from 'lucide-react';

import { cn } from '@/utils/cn';

/**
 * Belgilash katakchasi (17px, Gravity Checkbox ko'rinishida).
 * `indeterminate` — qisman tanlangan holat (jadval sarlavhasidagi "hammasi").
 */
export function Checkbox({ checked, indeterminate = false, onChange, label, className, ...props }) {
  const on = checked || indeterminate;
  const Icon = indeterminate ? Minus : Check;
  return (
    <label className={cn('inline-flex cursor-pointer items-center gap-2 select-none', className)}>
      <span className="relative flex size-[17px] shrink-0 items-center justify-center">
        <input
          type="checkbox"
          checked={Boolean(checked)}
          aria-checked={indeterminate ? 'mixed' : undefined}
          onChange={(event) => onChange?.(event.target.checked)}
          className={cn(
            'peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-[4px] border border-line-hover bg-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand',
            on && 'border-brand bg-brand',
          )}
          {...props}
        />
        <Icon
          size={12}
          strokeWidth={3}
          aria-hidden="true"
          className={cn('pointer-events-none relative text-white', !on && 'opacity-0')}
        />
      </span>
      {label && <span className="text-[15px] leading-5 text-primary">{label}</span>}
    </label>
  );
}
