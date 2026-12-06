import { cn } from '@/utils/cn';

const SIZES = {
  /** Gravity TabList size=m: 36px */
  m: 'h-9 px-[15px]',
  /** Yon panel ichida: 32px */
  s: 'h-8 px-3.5',
};

/**
 * Pill ko'rinishidagi tablar (Gravity TabList).
 * `items`: [{ value, label, counter? }]
 */
export function Tabs({ value, onChange, items, size = 'm', className }) {
  return (
    <div role="tablist" className={cn('flex flex-wrap gap-1', className)}>
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            'flex items-center gap-1.5 rounded-full text-[13px] text-primary transition-colors',
            SIZES[size],
            value === item.value ? 'bg-[var(--sh-seg-on)]' : 'hover:bg-hover',
          )}
        >
          {item.label}
          {item.counter ? (
            <span className="text-[11.5px] font-[650] text-hint">{item.counter}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
