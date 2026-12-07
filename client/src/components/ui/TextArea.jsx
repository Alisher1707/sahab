import { cn } from '@/utils/cn';

/** Ko'p qatorli matn maydoni (Gravity TextArea, size=l) */
export function TextArea({ invalid = false, rows = 3, className, ref, ...props }) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(
        'w-full resize-y rounded-xl border border-ctl-line bg-ctl px-3 py-[7px] text-[13px] leading-[18px] text-primary transition-colors outline-none placeholder:text-hint',
        'hover:border-line-hover focus:border-line-active',
        invalid && 'border-danger hover:border-danger focus:border-danger',
        className,
      )}
      {...props}
    />
  );
}
