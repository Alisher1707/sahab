import { useDraggable } from '@dnd-kit/core';
import { AlarmClock, Check, MessageSquareText } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/ui/Avatar';
import { cn } from '@/utils/cn';
import { formatPhone } from '@/utils/phone';

import { dueState, money } from '../salesUtils';

const DUE_TONE = {
  overdue: 'bg-tone-danger-bg text-text-danger',
  today: 'bg-tone-warning-bg text-text-warning',
  tomorrow: 'bg-tone-info-bg text-text-info',
  future: 'bg-generic text-secondary',
};

/** Kartochka mazmuni (sudrash paytidagi nusxada ham ishlatiladi) */
export function LeadCardBody({ lead, now }) {
  const { t } = useTranslation('sales');
  const due = dueState(lead.next_task?.due_at, now);
  const dueLabel = {
    overdue: t('card.overdue'),
    today: t('card.dueToday'),
    tomorrow: t('card.dueTomorrow'),
  }[due];

  return (
    <>
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-primary">
            {lead.full_name}
          </span>
          {lead.phone_number && (
            <span className="block text-[12px] text-secondary tabular-nums">
              {formatPhone(lead.phone_number)}
            </span>
          )}
        </span>
        {lead.responsible && (
          <span title={t('card.responsible', { name: lead.responsible.name })}>
            <Avatar name={lead.responsible.name} size="s" />
          </span>
        )}
      </div>
      {(lead.tags.length > 0 || lead.source || lead.course) && (
        <div className="flex flex-wrap items-center gap-1">
          {lead.source && (
            <span className="inline-flex max-w-full items-center gap-1 rounded-md bg-generic px-1.5 py-0.5 text-[11px] text-secondary">
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: lead.source.color ?? undefined }}
              />
              <span className="truncate">{lead.source.name}</span>
            </span>
          )}
          {lead.tags.map((tag) => (
            <span
              key={tag.id}
              className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-white"
              style={{ backgroundColor: tag.color }}
            >
              {tag.name}
            </span>
          ))}
          {lead.course && (
            <span className="truncate text-[11px] text-hint">{lead.course.name}</span>
          )}
        </div>
      )}
      <div className="flex items-center gap-2 text-[11px] text-hint">
        {lead.next_task ? (
          <span
            title={lead.next_task.text}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium',
              DUE_TONE[due] ?? DUE_TONE.future,
            )}
          >
            <AlarmClock size={11} />
            {dueLabel ?? new Date(lead.next_task.due_at ?? lead.created_at).toLocaleDateString()}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1" title={t('card.noTask')}>
            <AlarmClock size={11} />—
          </span>
        )}
        {lead.notes_count > 0 && (
          <span
            className="inline-flex items-center gap-0.5"
            title={t('card.notesCount', { n: lead.notes_count })}
          >
            <MessageSquareText size={11} />
            {lead.notes_count}
          </span>
        )}
        {lead.budget > 0 && (
          <span className="ms-auto font-medium text-secondary tabular-nums">
            {money(lead.budget)}
          </span>
        )}
      </div>
    </>
  );
}

/** Doskadagi lid kartochkasi: bosilsa lid sahifasi, sudralsa boshqa ustunga */
export function LeadCard({ lead, now, onOpen, selected = false, selecting = false, onSelect }) {
  const { t } = useTranslation('sales');
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: lead.id,
    data: { lead },
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      onClick={() => (selecting ? onSelect?.(lead) : onOpen(lead))}
      onKeyDown={(event) => event.key === 'Enter' && onOpen(lead)}
      className={cn(
        'group relative flex cursor-pointer flex-col gap-1.5 rounded-xl bg-[var(--sh-float)] p-2.5 shadow-[0_0_0_1px_var(--sh-line)] transition-shadow select-none hover:shadow-[0_0_0_1px_var(--sh-line-hover)]',
        selected && 'shadow-[0_0_0_2px_var(--sh-brand)] hover:shadow-[0_0_0_2px_var(--sh-brand)]',
        isDragging && 'opacity-40',
      )}
    >
      {onSelect && (
        <button
          type="button"
          aria-pressed={selected}
          aria-label={t('bulk.selectLead')}
          title={t('bulk.selectLead')}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onSelect(lead);
          }}
          className={cn(
            'absolute -start-1.5 -top-1.5 z-10 flex size-5 items-center justify-center rounded-md border transition-opacity',
            selected
              ? 'border-brand bg-brand text-white'
              : 'border-line-hover bg-[var(--sh-float)] text-transparent',
            selected || selecting ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
          )}
        >
          <Check size={12} />
        </button>
      )}
      <LeadCardBody lead={lead} now={now} />
    </div>
  );
}
