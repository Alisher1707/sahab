import { cn } from '@/utils/cn';

export function Spinner({ className }) {
  return (
    <span
      role="status"
      aria-hidden="true"
      className={cn(
        'inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent',
        className,
      )}
    />
  );
}
