import { ArrowLeft } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

/**
 * Sahifa sarlavhasi (prod `sh-page-head`): ikonka, sarlavha, izoh va o'ngda amallar.
 * `icon` — lucide komponenti; `onBack` berilsa, orqaga tugmasi chiqadi.
 */
export function PageHead({
  icon: Icon,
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
    <header className={cn('flex min-w-0 flex-col gap-4', className)}>
      <div className="flex min-h-11 flex-wrap items-center gap-x-3.5 gap-y-3">
        <div className="flex min-w-0 flex-[1_1_320px] items-center gap-3.5">
          {onBack && (
            <Button size="l" iconOnly onClick={onBack} title={backLabel} aria-label={backLabel}>
              <ArrowLeft size={16} />
            </Button>
          )}
          {Icon && (
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-selection text-text-brand shadow-[inset_0_0_0_1px_var(--sh-glass-line),0_6px_16px_-10px_rgba(30,41,99,0.4)]"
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
        {middle && (
          <div className="flex min-w-[200px] flex-[1_1_100%] justify-center">{middle}</div>
        )}
        {actions && <div className="ms-auto flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}
