import { ChevronLeft, ChevronRight } from 'lucide-react';

import { cn } from '@/utils/cn';

/** Ko'rsatiladigan sahifa raqamlari: 1 … 4 5 6 … 12 */
function pageItems(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const items = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(pages - 1, page + 1);
  if (from > 2) items.push('…start');
  for (let i = from; i <= to; i += 1) items.push(i);
  if (to < pages - 1) items.push('…end');
  items.push(pages);
  return items;
}

const btn =
  'inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[13px] tabular-nums transition-colors';

/** Gravity Pagination (oldingi / raqamlar / keyingi). */
export function Pagination({ page, pageSize, total, onUpdate, className }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className={cn('flex items-center gap-1', className)}>
      <button
        type="button"
        aria-label="prev"
        disabled={page <= 1}
        onClick={() => onUpdate(page - 1)}
        className={cn(btn, 'text-secondary hover:bg-hover hover:text-primary disabled:text-hint')}
      >
        <ChevronLeft size={16} />
      </button>
      {pageItems(page, pages).map((item) =>
        typeof item === 'string' ? (
          <span key={item} className="px-1 text-secondary">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onUpdate(item)}
            className={cn(
              btn,
              item === page
                ? 'bg-selection font-medium text-text-brand'
                : 'text-primary hover:bg-hover',
            )}
          >
            {item}
          </button>
        ),
      )}
      <button
        type="button"
        aria-label="next"
        disabled={page >= pages}
        onClick={() => onUpdate(page + 1)}
        className={cn(btn, 'text-secondary hover:bg-hover hover:text-primary disabled:text-hint')}
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}
