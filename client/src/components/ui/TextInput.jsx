import { cn } from '@/utils/cn';

/** Matn maydoni (Gravity `TextInput size=xl` ko'rinishida). `endContent` — o'ng tomondagi slot. */
export function TextInput({
  invalid = false,
  endContent,
  className,
  inputClassName,
  ref,
  ...props
}) {
  return (
    <span
      className={cn(
        'flex h-11 w-full items-center rounded-2xl border border-ctl-line bg-ctl transition-colors',
        'focus-within:border-line-active hover:border-line-hover',
        invalid && 'border-danger focus-within:border-danger hover:border-danger',
        className,
      )}
    >
      <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent py-[11px] pr-0.5 pl-3 text-[15px] leading-5 text-primary',
          'outline-none placeholder:text-hint',
          inputClassName,
        )}
        {...props}
      />
      {endContent && <span className="flex shrink-0 items-center pr-1.5">{endContent}</span>}
    </span>
  );
}
