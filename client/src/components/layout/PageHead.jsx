import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

/**
 * Sahifa sarlavhasi (prod `sh-page-head`): ikonka, sarlavha, izoh va o'ngda amallar.
 * `icon` — lucide komponenti (`iconTone` — prod sh-tone: brand, positive, info ...);
 * `onBack` berilsa, orqaga tugmasi chiqadi; `avatar` — ikonka o'rnida (masalan, talaba rasmi).
 */
export function PageHead({
  icon: Icon,
  iconTone = 'brand',
  avatar,
  title,
  subtitle,
  tags,
  actions,
  middle,
  onBack,
  backLabel,
  className,
  children,
}) {
  return (
    <header className={cn('sh-page-head flex min-w-0 flex-col gap-4', className)}>
      <div className="sh-page-head__row">
        <div className="sh-page-head__lead">
          {onBack && (
            <Button size="l" iconOnly onClick={onBack} title={backLabel} aria-label={backLabel}>
              <ArrowLeft size={16} />
            </Button>
          )}
          {avatar}
          {!avatar && Icon && (
            <span
              aria-hidden="true"
              className={cn(
                'flex size-11 shrink-0 items-center justify-center rounded-[14px] shadow-[inset_0_0_0_1px_var(--sh-glass-line),0_6px_16px_-10px_rgba(30,41,99,0.4)]',
                iconTone === 'brand'
                  ? 'bg-selection text-text-brand'
                  : `sh-tone_${iconTone} bg-[var(--tone-soft)] text-[var(--tone)]`,
              )}
            >
              <Icon size={22} />
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-2.5">
              <h1 className="m-0 truncate text-[24px] leading-[1.15] font-bold tracking-[-0.02em] text-primary">
                {title}
              </h1>
              {tags}
            </div>
            {subtitle && (
              <div className="flex flex-wrap items-center gap-1.5 text-[13px] text-secondary">
                {subtitle}
              </div>
            )}
          </div>
        </div>
        {middle && <div className="sh-page-head__middle">{middle}</div>}
        {actions && <div className="sh-page-head__actions">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
