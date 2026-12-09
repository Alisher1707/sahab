import { Link } from 'react-router';

import { cn } from '@/utils/cn';

/** Dashboard tepasidagi dumaloq "kapsula" (Sifat nazoratchi, Davomat). */
export function HeadChip({ to, className, title, children }) {
  return (
    <Link
      to={to}
      title={title}
      className={cn(
        'flex h-[34px] shrink-0 items-center rounded-full border border-ctl-line bg-ctl ps-2.5 pe-3 text-[13px] text-primary shadow-[var(--sh-btn-shadow)] transition-colors hover:bg-ctl-hover',
        className,
      )}
    >
      {children}
    </Link>
  );
}
