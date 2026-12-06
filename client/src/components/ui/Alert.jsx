import { CircleAlert } from 'lucide-react';

import { cn } from '@/utils/cn';

/** Ma'lumot bloki (Gravity `Alert view=outlined` ko'rinishida). */
export function Alert({ icon: Icon = CircleAlert, className, children }) {
  return (
    <div
      className={cn(
        'flex gap-3 rounded-lg border border-glass-line bg-glass p-3 text-[13px] text-primary',
        className,
      )}
    >
      <Icon size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
      <div className="flex min-w-0 flex-col gap-1">{children}</div>
    </div>
  );
}
