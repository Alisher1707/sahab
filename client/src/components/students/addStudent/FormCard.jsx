import { X } from 'lucide-react';

import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';

/** Oyna ichidagi bo'lim kartasi (Gravity Card outlined: 16px radius, 16px padding). */
export function FormCard({ icon, iconClass, title, onRemove, removeLabel, className, children }) {
  return (
    <div className={cn('flex flex-col gap-4 rounded-2xl bg-[var(--sh-card-bg)] p-4', className)}>
      {title && (
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {icon && <span className={cn('flex', iconClass)}>{icon}</span>}
            <span className="text-[17px] leading-6 font-semibold">{title}</span>
          </div>
          {onRemove && (
            <Button variant="flat" size="l" iconOnly aria-label={removeLabel} onClick={onRemove}>
              <X size={16} className="text-primary" />
            </Button>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

/** Forma maydoni: label (12.5px/550) + maydon + xato. `onRemove` — o'ngdagi "x" tugma. */
export function Field({ label, htmlFor, error, onRemove, removeLabel, children, className }) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-[12.5px] leading-4 font-[550] text-primary">
          {label}
        </label>
      )}
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">{children}</div>
        {onRemove && (
          <Button
            variant="flat"
            size="l"
            iconOnly
            aria-label={removeLabel}
            onClick={onRemove}
            className="text-primary"
          >
            <X size={16} />
          </Button>
        )}
      </div>
      {error && (
        <span role="alert" className="text-[12px] leading-4 text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
