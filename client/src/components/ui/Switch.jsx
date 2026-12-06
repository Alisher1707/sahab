import { cn } from '@/utils/cn';

/** Gravity Switch (m): 36x20 trek, 16px tugmacha */
export function Switch({ checked, onChange, disabled = false, className, ...props }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
        checked ? 'bg-brand' : 'bg-[var(--sh-switch-off)]',
        disabled ? 'cursor-default opacity-50' : 'cursor-pointer',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-0.5 size-4 rounded-full bg-[var(--sh-base-bg)] transition-[inset-inline-start] duration-150',
          checked ? 'start-[18px]' : 'start-0.5',
        )}
      />
    </button>
  );
}
