import { CircleAlert, CircleCheck, CircleX, Info } from 'lucide-react';

import { cn } from '@/utils/cn';

/** Gravity'dagi to'ldirilgan ogohlantirish uchburchagi (ichida undov belgisi) */
function WarningFilled({ className }) {
  return (
    <svg viewBox="0 0 16 16" width={18} height={18} aria-hidden="true" className={className}>
      <path
        fill="currentColor"
        d="M6.48 1.88a1.75 1.75 0 0 1 3.04 0l5.8 10.05A1.75 1.75 0 0 1 13.8 14.5H2.2a1.75 1.75 0 0 1-1.52-2.57z"
      />
      <path
        fill="var(--sh-base-bg)"
        d="M8 4.75a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0V5.5A.75.75 0 0 1 8 4.75M8 12.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
      />
    </svg>
  );
}

const THEMES = {
  warning: { box: 'bg-tone-warning-bg', icon: WarningFilled, color: 'text-text-warning' },
  info: { box: 'bg-tone-info-bg', icon: Info, color: 'text-text-info' },
  success: { box: 'bg-tone-success-bg', icon: CircleCheck, color: 'text-text-positive' },
  danger: { box: 'bg-tone-danger-bg', icon: CircleX, color: 'text-text-danger' },
  normal: { box: 'bg-generic', icon: CircleAlert, color: 'text-secondary' },
};

/**
 * Gravity `Alert` (view=filled): rangli fon, chapda ikonka, qalin sarlavha va matn,
 * o'ngda ixtiyoriy amallar. Prod: 16px 20px, radius 8, sarlavha 15/600, matn 13/18.
 */
export function Notice({ theme = 'normal', title, message, actions, className }) {
  const { box, icon: Icon, color } = THEMES[theme] ?? THEMES.normal;
  return (
    <div
      role="alert"
      className={cn(
        'flex items-start gap-3 rounded-lg px-5 py-4 text-[13px] leading-[18px] text-primary',
        box,
        className,
      )}
    >
      <Icon size={18} className={cn('mt-px shrink-0', color)} aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {title && <span className="text-[15px] leading-5 font-semibold">{title}</span>}
          {message && <div>{message}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
