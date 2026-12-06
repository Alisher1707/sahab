import { cn } from '@/utils/cn';

/** Panel bo'limi: kichik bosh harfli sarlavha, birinchisidan keyingilari yuqori chiziq bilan. */
export function PanelSection({ title, first = false, children }) {
  return (
    <div className={cn(!first && 'mt-1 border-t border-line')}>
      {title && (
        <div className={cn('px-4 pb-1', first ? 'pt-3' : 'pt-2')}>
          <span className="block text-[11px] leading-4 tracking-[0.025em] text-secondary uppercase">
            {title}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}

export function PanelDivider() {
  return <div role="separator" className="my-1 h-px bg-line" />;
}

/**
 * Panel bandi (40px): ikonka (14px), nomi, ixtiyoriy izoh (hint), son yoki nishon (badge).
 * `accent` — ko'k rangli harakat tugmasi ("Yangi varonka" kabi).
 */
export function PanelItem({
  icon: Icon,
  label,
  hint,
  count,
  badge,
  badgeTone = 'info',
  active = false,
  accent = false,
  onClick,
  className,
  children,
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick?.();
        }
      }}
      className={cn(
        'group flex min-h-10 cursor-pointer items-center gap-2 ps-4 pe-2 text-[13px] leading-[18px] transition-colors select-none',
        hint && 'py-1.5',
        accent && 'font-[550] text-text-brand',
        active ? 'bg-selection text-text-brand' : 'hover:bg-hover',
        className,
      )}
    >
      {Icon && (
        <Icon
          size={accent ? 16 : 14}
          aria-hidden="true"
          className={cn('shrink-0', !active && !accent && 'text-secondary')}
        />
      )}
      <span className="flex min-w-0 grow flex-col">
        <span className="truncate">{label}</span>
        {hint && <span className="truncate text-[11px] leading-4 text-secondary">{hint}</span>}
      </span>
      {count !== undefined && <span className="shrink-0 text-hint">{count}</span>}
      {Boolean(badge) && (
        <span
          className={cn(
            'flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold text-white',
            badgeTone === 'danger' ? 'bg-[#e8476d]' : 'bg-brand',
          )}
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
      {children}
    </div>
  );
}
