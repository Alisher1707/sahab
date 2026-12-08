import { cn } from '@/utils/cn';

const SIZES = {
  m: { track: 'h-5 w-9', thumb: 'size-4', on: 'start-[18px]' },
  l: { track: 'h-6 w-[42px]', thumb: 'size-5', on: 'start-5' },
};

/** Gravity Switch: m — 36x20 trek, 16px tugmacha; l — 42x24, 20px */
export function Switch({ checked, onChange, disabled = false, size = 'm', className, ...props }) {
  const sizes = SIZES[size] ?? SIZES.m;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cn(
        'relative inline-flex shrink-0 rounded-full transition-colors duration-150',
        sizes.track,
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
          'absolute top-0.5 rounded-full bg-[var(--sh-base-bg)] transition-[inset-inline-start] duration-150',
          sizes.thumb,
          checked ? sizes.on : 'start-0.5',
        )}
      />
    </button>
  );
}
