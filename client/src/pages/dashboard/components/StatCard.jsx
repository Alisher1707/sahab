import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { SquareKanban } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { HelpBadge } from '@/components/layout/sidebar/HelpBadge';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

/**
 * Dashboard kartasi: ikonka, raqam va nomi. Bosilganda tegishli ro'yxatga o'tadi.
 * Sudrab tartiblash mumkin; yordam rejimida o'ng burchakda "i" chiqadi.
 */
export function StatCard({
  card,
  value,
  href,
  debtorsBoardHref,
  helpMode,
  onHelp,
  shouldSuppressClick,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.key,
  });

  const Icon = card.icon;
  const label = t(`dashboard.cards.${card.key}`);

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('relative min-w-0', isDragging && 'z-20 opacity-90')}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={-1}
    >
      <Link
        to={href}
        title={label}
        draggable={false}
        onClick={(event) => {
          // Sudrab bo'lingandan keyingi "click" havolani ochmasin
          if (shouldSuppressClick?.()) event.preventDefault();
        }}
        className={cn(
          'group relative block h-full rounded-[20px] glass-card p-3 text-primary no-underline transition-colors',
          'hover:bg-[var(--sh-glass-hover)]',
          isDragging && 'cursor-grabbing',
        )}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'flex size-[34px] shrink-0 items-center justify-center rounded-[11px] bg-[var(--sh-icon-bg)]',
                card.tone,
              )}
            >
              <Icon size={16} aria-hidden="true" />
            </span>
            <span className="block text-[20.75px] leading-[26px] font-bold tabular-nums">
              {formatNumber(value ?? 0)}
            </span>
          </div>
          <span className="line-clamp-3 min-h-[45.6px] text-[12px] leading-[15.2px] font-[550] text-[var(--sh-text-complementary)]">
            {label}
          </span>
        </div>
      </Link>

      {helpMode ? (
        <HelpBadge
          size="md"
          colorClass={cn(card.soft, card.tone)}
          aria-label={`${label} — ${t('dashboard.cardHelp.question')}`}
          title={t('dashboard.cardHelp.question')}
          className="absolute end-2 top-2 z-10"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onHelp(card)}
        />
      ) : (
        card.debtorsBoard && (
          <button
            type="button"
            aria-label={t('dashboard.debtorsBoard')}
            title={t('dashboard.debtorsBoard')}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => navigate(debtorsBoardHref)}
            className={cn(
              'absolute end-2 top-2 z-10 flex size-6 items-center justify-center rounded-full transition duration-150 hover:scale-110 active:scale-95',
              card.soft,
              card.tone,
            )}
          >
            <SquareKanban size={14} aria-hidden="true" />
          </button>
        )
      )}
    </div>
  );
}
