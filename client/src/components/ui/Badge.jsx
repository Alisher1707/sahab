import { cn } from '@/utils/cn';

const TONES = {
  neutral: { box: 'bg-generic text-secondary', dot: 'bg-secondary' },
  info: { box: 'bg-tone-info-bg text-text-info', dot: 'bg-text-info' },
  success: { box: 'bg-tone-success-bg text-text-positive', dot: 'bg-text-positive' },
  warning: { box: 'bg-tone-warning-bg text-text-warning', dot: 'bg-text-warning' },
  danger: { box: 'bg-tone-danger-bg text-text-danger', dot: 'bg-text-danger' },
  brand: { box: 'bg-selection text-text-brand', dot: 'bg-text-brand' },
};

/** Prod `Badge`: kichik holat belgisi (16px), ixtiyoriy nuqta bilan */
export function Badge({ tone = 'neutral', dot = false, className, children }) {
  const style = TONES[tone] ?? TONES.neutral;
  return (
    <span
      className={cn(
        'inline-flex h-4 shrink-0 items-center gap-1 rounded-[4px] px-1.5 text-[10px] leading-none font-medium whitespace-nowrap',
        style.box,
        className,
      )}
    >
      {dot && <span className={cn('size-1 shrink-0 rounded-full', style.dot)} />}
      {children}
    </span>
  );
}
