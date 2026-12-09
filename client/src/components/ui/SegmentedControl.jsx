import { cn } from '@/utils/cn';

const SIZES = {
  /** Gravity size=s: 24px */
  s: { box: 'h-6 rounded-lg', option: 'rounded-lg px-2' },
  /** Sahifa sarlavhasidagi (prod size=m, sh override): 34px, radius 12 */
  m: { box: 'h-[34px] rounded-xl', option: 'rounded-xl px-3' },
};

/**
 * Gravity `SegmentedRadioGroup`: bir nechta variantdan bittasini tanlash.
 * options: [{ value, label }]
 */
export function SegmentedControl({
  options,
  value,
  onChange,
  size = 'm',
  ariaLabel,
  className,
  title,
}) {
  const sizing = SIZES[size] ?? SIZES.m;
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      title={title}
      className={cn('flex shrink-0 bg-[var(--sh-seg-track)]', sizing.box, className)}
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            title={option.title}
            aria-label={option.title}
            onClick={() => !checked && onChange(option.value)}
            className={cn(
              'flex items-center justify-center text-[13px] text-primary transition-colors',
              sizing.option,
              checked ? 'bg-[var(--sh-seg-on)] font-semibold' : 'hover:bg-[var(--sh-seg-track)]',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
