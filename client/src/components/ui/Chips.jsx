import { cn } from '@/utils/cn';

/** Chip ohangi → nuqta rangi (prod `mc(tone)`) */
const TONES = {
  positive: 'var(--sh-text-positive)',
  warning: 'var(--sh-text-warning)',
  info: 'var(--sh-text-info)',
  danger: 'var(--sh-text-danger)',
  pink: 'var(--sh-text-pink)',
  utility: 'var(--sh-text-utility)',
  brand: 'var(--sh-brand)',
  neutral: 'var(--sh-text-secondary)',
};

/**
 * Prod `sh-chips`: tanlanadigan chiplar qatori (holat filtrlari, tablar).
 * items: [{ value, label, tone?, icon?, count?, badge?, title? }]
 * allowDeselect — faol chipni qayta bosish tanlovni bekor qiladi.
 */
export function Chips({ items, value, onChange, allowDeselect = false, after, className }) {
  return (
    <div role="tablist" className={cn('sh-chips', className)}>
      {items.map((item) => {
        const active = item.value === value;
        const Icon = item.icon;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            title={item.title}
            className={cn('sh-chip', active && 'sh-chip_on')}
            onClick={() => {
              if (!active) onChange(item.value);
              else if (allowDeselect) onChange('');
            }}
          >
            {item.tone && (
              <span className="sh-chip__dot" style={{ '--tone': TONES[item.tone] ?? item.tone }} />
            )}
            {Icon && <Icon size={14} aria-hidden="true" />}
            <span>{item.label}</span>
            {item.badge ?? (item.count !== undefined && <b>{item.count}</b>)}
          </button>
        );
      })}
      {after && <span className="sh-chips__after">{after}</span>}
    </div>
  );
}
