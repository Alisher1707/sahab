import { cn } from '@/utils/cn';

/** Yordam rejimidagi kichik "i" belgisi. `colorClass` bilan karta rangini oladi. */
export function HelpBadge({ active = false, size = 'sm', colorClass, className, ...props }) {
  return (
    <span
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}
      className={cn(
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-bold transition duration-150 select-none hover:scale-110 active:scale-95',
        size === 'sm' ? 'size-5 text-[11px]' : 'size-6 text-[12px]',
        colorClass ?? (active ? 'bg-brand text-white' : 'bg-selection text-text-brand'),
        className,
      )}
      {...props}
    >
      i
    </span>
  );
}
