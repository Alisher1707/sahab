import { cn } from '@/utils/cn';

const THEMES = {
  normal: 'bg-tone-normal-bg text-tone-normal-fg',
  misc: 'bg-tone-misc-bg text-tone-misc-fg',
  success: 'bg-tone-success-bg text-tone-success-fg',
  info: 'bg-tone-info-bg text-tone-info-fg',
  warning: 'bg-tone-warning-bg text-tone-warning-fg',
  danger: 'bg-tone-danger-bg text-tone-danger-fg',
  utility: 'bg-tone-utility-bg text-tone-utility-fg',
};

const SIZES = {
  xs: 'h-5 px-1 text-[12px] leading-4',
  s: 'h-6 px-1.5 text-[13px] leading-[18px]',
  m: 'h-7 px-2 text-[13px] leading-[18px]',
};

/**
 * Gravity Label (prod'da yumaloq). `dot` — prod `sh-dot`: matn oldida 6px nuqta,
 * rangi `--sh-dot` o'zgaruvchisidan (yo'q bo'lsa matn rangi).
 */
export function Label({
  theme = 'normal',
  size = 'xs',
  dot = false,
  className,
  children,
  ...props
}) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full shrink-0 items-center rounded-full font-medium whitespace-nowrap',
        THEMES[theme],
        SIZES[size],
        dot && 'gap-1.5 px-[7px] font-semibold',
        dot && size === 'xs' ? 'text-[11.5px]' : dot && 'text-[12px]',
        className,
      )}
      {...props}
    >
      {dot && (
        <span
          aria-hidden="true"
          className="size-1.5 shrink-0 rounded-full bg-[var(--sh-dot,currentColor)]"
        />
      )}
      <span className="truncate">{children}</span>
    </span>
  );
}
