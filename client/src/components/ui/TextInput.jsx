import { cn } from '@/utils/cn';

const SIZES = {
  /** Gravity size=m: 28px, filtrlar */
  m: { box: 'h-7 rounded-[10px]', input: 'py-[5px] text-[13px] leading-4' },
  /** Gravity size=l: 32px, formalar ichida */
  l: { box: 'h-8 rounded-xl', input: 'py-[7px] text-[13px] leading-4' },
  /** Gravity size=xl: 44px, auth sahifalarida */
  xl: { box: 'h-11 rounded-2xl', input: 'py-[11px] text-[15px] leading-5' },
  /** Gravity size=s: 24px (dars jadvali qidiruvi) */
  s: { box: 'h-6 rounded-lg', input: 'py-[3px] text-[13px] leading-4' },
};

/**
 * Matn maydoni. `startIcon` — chapdagi ikonka, `endContent` — o'ng tomondagi slot.
 * `size`: 'l' (32px) | 'xl' (44px).
 */
export function TextInput({
  size = 'xl',
  invalid = false,
  startIcon,
  endContent,
  className,
  inputClassName,
  ref,
  ...props
}) {
  const sizing = SIZES[size];

  return (
    <span
      className={cn(
        'flex w-full items-center border border-ctl-line bg-ctl transition-colors',
        'focus-within:border-line-active hover:border-line-hover',
        sizing.box,
        invalid && 'border-danger focus-within:border-danger hover:border-danger',
        className,
      )}
    >
      {startIcon && (
        <span className="ms-2.5 me-0.5 flex shrink-0 items-center text-secondary">{startIcon}</span>
      )}
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent pr-0.5 pl-3 text-primary outline-none placeholder:text-hint',
          sizing.input,
          startIcon && 'pl-1.5',
          inputClassName,
        )}
        {...props}
      />
      {endContent && <span className="flex shrink-0 items-center pr-1.5">{endContent}</span>}
    </span>
  );
}
