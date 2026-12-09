import { useDraggable } from '@dnd-kit/core';
import {
  AlarmClock,
  CircleCheck,
  Megaphone,
  MessageSquareText,
  Phone,
  Tag,
  TriangleAlert,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/ui/Avatar';
import { Checkbox } from '@/components/ui/Checkbox';
import { cn } from '@/utils/cn';
import { formatPhone } from '@/utils/phone';

import { dueState } from '../salesUtils';
import { alpha, cardClass } from './stageStyle';

/** Prod `Hu`: eslatma belgisining rangi muddat bo'yicha */
const DUE_TONE = {
  overdue: 'bg-tone-danger-bg text-text-danger',
  today: 'bg-tone-success-bg text-text-positive',
  tomorrow: 'bg-tone-warning-bg text-text-warning',
  future: 'bg-tone-warning-bg text-text-warning',
  none: 'bg-generic text-hint',
};

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** Kartochka yuqorisidagi eslatma belgisi (prod `Dq variant="badge"`) */
function TaskBadge({ lead, now }) {
  const { t } = useTranslation('sales');
  const task = lead.next_task;
  if (!task) {
    return (
      <span
        title={t('card.noTask')}
        className={cn(
          'flex size-[22px] shrink-0 items-center justify-center rounded-lg',
          DUE_TONE.none,
        )}
      >
        <CircleCheck size={13} />
      </span>
    );
  }
  const state = task.due_at ? dueState(task.due_at, now) : 'future';
  const due = task.due_at ? new Date(task.due_at) : null;
  const when = !due
    ? ''
    : state === 'overdue'
      ? t('card.overdue')
      : state === 'today'
        ? `${t('card.dueToday')} ${hhmm(due)}`
        : state === 'tomorrow'
          ? `${t('card.dueTomorrow')} ${hhmm(due)}`
          : `${pad(due.getDate())}.${pad(due.getMonth() + 1)} ${hhmm(due)}`;
  const more = Math.max(0, (lead.tasks_count ?? 1) - 1);
  const title = [when, task.text, more > 0 ? t('card.tasksCount', { n: lead.tasks_count }) : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <span
      title={title}
      className={cn(
        'relative flex size-[22px] shrink-0 items-center justify-center rounded-lg',
        DUE_TONE[state] ?? DUE_TONE.future,
      )}
    >
      {state === 'overdue' ? <TriangleAlert size={13} /> : <AlarmClock size={13} />}
      {more > 0 && (
        <span className="absolute -end-1 -top-1 flex h-[13px] min-w-[13px] items-center justify-center rounded-full bg-[var(--sh-base-bg)] px-0.5 text-[9px] leading-none font-semibold text-primary shadow-[0_0_0_1px_var(--sh-line)]">
          +{more}
        </span>
      )}
    </span>
  );
}

/** Manba / teg chipi (prod `Xq`, `Yq`) */
function Chip({ color, text, title, icon: Icon }) {
  return (
    <span
      title={title ?? text}
      className="flex h-[18px] max-w-full min-w-0 items-center gap-1 rounded-[4px] border border-line px-1"
      style={{ borderColor: alpha(color, '99') }}
    >
      <Icon size={11} className="shrink-0" style={{ color: color ?? undefined }} />
      <span className="truncate text-[12px] leading-4">{text}</span>
    </span>
  );
}

/** Kartochka mazmuni (sudrash paytidagi nusxada ham ishlatiladi) */
export function LeadCardBody({ lead, now, onOpen, selection }) {
  const { t } = useTranslation('sales');
  const tags = lead.tags ?? [];
  const shownTags = tags.slice(0, 2);
  const hiddenTags = tags.length - shownTags.length;
  const selected = selection?.ids.has(lead.id) ?? false;
  const anySelected = (selection?.ids.size ?? 0) > 0;
  const stop = (event) => event.stopPropagation();

  return (
    <>
      <div className="flex gap-2">
        <div className="flex min-w-0 grow flex-col gap-1.5">
          <div className="flex items-start">
            {selection && (
              <span
                className={cn(
                  'flex shrink-0 items-center overflow-hidden transition-[max-width,opacity,margin] duration-150',
                  selected || anySelected
                    ? 'me-1.5 max-w-6 opacity-100'
                    : 'max-w-0 opacity-0 group-hover:me-1.5 group-hover:max-w-6 group-hover:opacity-100',
                )}
                onPointerDown={stop}
                onClick={stop}
              >
                <Checkbox
                  checked={selected}
                  aria-label={t('bulk.selectLead')}
                  onChange={() => selection.toggle(lead)}
                />
              </span>
            )}
            <div className="flex min-w-0 flex-col items-start gap-0.5">
              <button
                type="button"
                title={lead.full_name}
                onPointerDown={stop}
                onClick={(event) => {
                  event.stopPropagation();
                  onOpen?.(lead);
                }}
                className={cn(
                  'max-w-full min-w-0 border-0 bg-transparent p-0 text-start',
                  onOpen ? 'cursor-pointer hover:underline' : 'cursor-default',
                )}
              >
                <span className="line-clamp-2 text-[13px] leading-[1.25] font-semibold text-primary">
                  {lead.full_name}
                </span>
              </button>
              {lead.phone_number && (
                <a
                  href={`tel:${lead.phone_number}`}
                  onPointerDown={stop}
                  onClick={stop}
                  className="-mx-1 flex shrink-0 items-center gap-1 rounded-md px-1 py-px text-primary transition-colors hover:bg-generic"
                >
                  <Phone size={11} className="shrink-0 text-hint" />
                  <span className="text-[12px] leading-4 whitespace-nowrap tabular-nums">
                    {formatPhone(lead.phone_number)}
                  </span>
                </a>
              )}
            </div>
          </div>
          {(lead.source || shownTags.length > 0) && (
            <div className="flex flex-wrap items-center gap-1 overflow-hidden">
              {lead.source && (
                <Chip
                  icon={Megaphone}
                  color={lead.source.color}
                  text={lead.source.name}
                  title={`${t('leadForm.source')}: ${lead.source.name}`}
                />
              )}
              {shownTags.map((tag) => (
                <Chip
                  key={tag.id}
                  icon={Tag}
                  color={tag.color}
                  text={tag.name}
                  title={`${t('leadForm.tags')}: ${tag.name}`}
                />
              ))}
              {hiddenTags > 0 && (
                <span
                  title={tags.map((tag) => tag.name).join(', ')}
                  className="flex h-[18px] shrink-0 items-center rounded-full bg-generic px-1.5 text-[12px] text-secondary"
                >
                  +{hiddenTags}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-1.5">
          <TaskBadge lead={lead} now={now} />
        </div>
      </div>
      {(lead.responsible || lead.notes_count > 0) && (
        <div className="mt-px flex min-w-0 items-center gap-2 border-t border-line pt-1.5 text-primary">
          {lead.responsible && (
            <span
              className="flex min-w-0 items-center gap-1.5"
              title={t('card.responsible', { name: lead.responsible.name })}
            >
              <Avatar name={lead.responsible.name.charAt(0)} size="xs" />
              <span className="min-w-0 truncate text-[12px]">{lead.responsible.name}</span>
            </span>
          )}
          {lead.notes_count > 0 && (
            <span
              className="ms-auto flex shrink-0 items-center gap-1"
              title={t('card.notesCount', { n: lead.notes_count })}
            >
              <MessageSquareText size={11} className="text-hint" />
              <span className="text-[12px]">{lead.notes_count}</span>
            </span>
          )}
        </div>
      )}
    </>
  );
}

/** Kartochkaning chap tomonidagi ustun rangi chizig'i */
export function CardAccent({ color }) {
  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 start-0 w-[3px]"
      style={{ backgroundColor: color || undefined }}
    />
  );
}

/** Doskadagi lid kartochkasi: ism bosilsa lid sahifasi, sudralsa boshqa ustunga */
export function LeadCard({ lead, now, accent, onOpen, selection }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: lead.id,
    data: { lead },
  });
  const selected = selection?.ids.has(lead.id) ?? false;
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      data-lead-id={lead.id}
      onClick={() => ((selection?.ids.size ?? 0) > 0 ? selection.toggle(lead) : onOpen(lead))}
      onKeyDown={(event) => event.key === 'Enter' && onOpen(lead)}
      className={cardClass({ selected, dragging: isDragging })}
    >
      <CardAccent color={accent} />
      <LeadCardBody lead={lead} now={now} onOpen={onOpen} selection={selection} />
    </div>
  );
}
