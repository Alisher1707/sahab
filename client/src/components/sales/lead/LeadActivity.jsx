import { AlarmClock, Check, MessageSquareText, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import {
  useAddNote,
  useAddTask,
  useCompleteTask,
  useDeleteNote,
  useDeleteTask,
  useLeadActivity,
  useUpdateNote,
} from '@/hooks/useSales';
import { cn } from '@/utils/cn';
import { formatDateDot } from '@/utils/date';

import { dueState, errorText, shortDate } from '../salesUtils';

const pad = (n) => String(n).padStart(2, '0');
const timeOf = (value) => {
  const date = new Date(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const dayKey = (value) => new Date(value).toDateString();

const DUE_TONE = {
  overdue: 'text-text-danger',
  today: 'text-text-warning',
  tomorrow: 'text-text-info',
  future: 'text-secondary',
  none: 'text-hint',
};

/** Ochiq eslatmalar: bajarildi (natija bilan) yoki o'chirish */
function OpenTasks({ tasks, now }) {
  const { t } = useTranslation(['sales', 'translation']);
  const complete = useCompleteTask();
  const remove = useDeleteTask();
  const [closing, setClosing] = useState(null);
  const [result, setResult] = useState('');
  const [deleting, setDeleting] = useState(null);

  if (!tasks.length) {
    return <span className="text-[12px] text-hint">{t('sidebar.noTasks')}</span>;
  }
  return (
    <div className="flex flex-col gap-2">
      {tasks.map((task) => {
        const state = dueState(task.due_at, now);
        return (
          <div key={task.id} className="flex flex-col gap-1.5 rounded-xl bg-generic p-2.5">
            <div className="flex items-start gap-2">
              <AlarmClock size={14} className={cn('mt-0.5 shrink-0', DUE_TONE[state])} />
              <div className="min-w-0 flex-1">
                <span className="block text-[13px]">{task.text}</span>
                <span className={cn('text-[12px]', DUE_TONE[state])}>
                  {task.due_at ? shortDate(task.due_at) : t('translation:salesBoard.noDue')}
                  {task.responsible_name && ` · ${task.responsible_name}`}
                </span>
              </div>
              <Button size="s" onClick={() => setClosing(closing === task.id ? null : task.id)}>
                <Check size={12} />
                {t('tasks.complete')}
              </Button>
              <Button
                variant="flat-danger"
                size="s"
                iconOnly
                aria-label={t('tasks.delete')}
                onClick={() => setDeleting(task)}
              >
                <Trash2 size={12} />
              </Button>
            </div>
            {closing === task.id && (
              <div className="flex gap-2">
                <TextInput
                  size="m"
                  autoFocus
                  value={result}
                  placeholder={t('tasks.resultPlaceholder')}
                  onChange={(event) => setResult(event.target.value)}
                />
                <Button
                  variant="action"
                  size="m"
                  loading={complete.isPending}
                  onClick={() =>
                    complete.mutate(
                      { id: task.id, result },
                      {
                        onSuccess: () => {
                          setClosing(null);
                          setResult('');
                        },
                        onError: (error) => toast.error(errorText(error)),
                      },
                    )
                  }
                >
                  {t('tasks.close')}
                </Button>
              </div>
            )}
          </div>
        );
      })}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('tasks.deleteTitle')}
        message={t('tasks.deleteMessage')}
        confirmText={t('tasks.deleteConfirm')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: (error) => toast.error(errorText(error)),
          })
        }
      />
    </div>
  );
}

/** Izoh yoki eslatma yozish */
function Composer({ leadId }) {
  const { t } = useTranslation('sales');
  const addNote = useAddNote();
  const addTask = useAddTask();
  const [mode, setMode] = useState('note');
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const pending = addNote.isPending || addTask.isPending;

  const submit = () => {
    const value = text.trim();
    if (mode === 'note' && !value) return;
    const done = {
      onSuccess: () => {
        setText('');
        setDue('');
      },
      onError: (error) => toast.error(errorText(error)),
    };
    if (mode === 'note') addNote.mutate({ lead: leadId, text: value }, done);
    else
      addTask.mutate(
        {
          lead: leadId,
          text: value || t('tasks.kinds.call'),
          due_at: due ? new Date(due).toISOString() : null,
        },
        done,
      );
  };

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-glass p-3">
      <SegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { value: 'note', label: t('composer.note') },
          { value: 'task', label: t('composer.task') },
        ]}
      />
      <TextArea
        rows={3}
        value={text}
        placeholder={mode === 'note' ? t('notes.placeholder') : t('tasks.textPlaceholder')}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (mode === 'note' && event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        {mode === 'task' ? (
          <span className="w-[220px]">
            <TextInput
              size="m"
              type="datetime-local"
              value={due}
              onChange={(event) => setDue(event.target.value)}
            />
          </span>
        ) : (
          <span className="text-[12px] text-hint">{t('notes.hint')}</span>
        )}
        <Button
          variant="action"
          size="m"
          className="ms-auto"
          loading={pending}
          disabled={mode === 'note' ? !text.trim() : false}
          onClick={submit}
        >
          {mode === 'note' ? t('notes.add') : t('tasks.add')}
        </Button>
      </div>
    </div>
  );
}

function NoteItem({ item }) {
  const { t } = useTranslation('sales');
  const update = useUpdateNote();
  const remove = useDeleteNote();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [deleting, setDeleting] = useState(false);
  return (
    <div className="group flex flex-col gap-1 rounded-xl bg-[var(--sh-float)] p-2.5 shadow-[0_0_0_1px_var(--sh-line)]">
      <div className="flex items-center gap-2 text-[12px] text-hint">
        <MessageSquareText size={12} />
        <span className="font-medium text-secondary">{item.author_name}</span>
        <span>{timeOf(item.created_at)}</span>
        {item.edited_at && <span>· {t('notes.edited')}</span>}
        <span className="ms-auto flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <Button
            variant="flat"
            size="s"
            iconOnly
            aria-label={t('notes.edit')}
            onClick={() => setEditing(true)}
          >
            <Pencil size={12} />
          </Button>
          <Button
            variant="flat-danger"
            size="s"
            iconOnly
            aria-label={t('notes.delete')}
            onClick={() => setDeleting(true)}
          >
            <Trash2 size={12} />
          </Button>
        </span>
      </div>
      {editing ? (
        <div className="flex flex-col gap-1.5">
          <TextArea
            rows={2}
            autoFocus
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="flex justify-end gap-1.5">
            <Button variant="flat" size="s" onClick={() => setEditing(false)}>
              {t('actions.cancel')}
            </Button>
            <Button
              variant="action"
              size="s"
              loading={update.isPending}
              disabled={!text.trim()}
              onClick={() =>
                update.mutate(
                  { id: item.id, text: text.trim() },
                  {
                    onSuccess: () => setEditing(false),
                    onError: (error) => toast.error(errorText(error)),
                  },
                )
              }
            >
              {t('actions.save')}
            </Button>
          </div>
        </div>
      ) : (
        <span className="text-[13px] whitespace-pre-wrap">{item.text}</span>
      )}
      <ConfirmDialog
        open={deleting}
        danger
        title={t('notes.deleteTitle')}
        message={t('notes.deleteMessage')}
        confirmText={t('notes.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(false)}
        onConfirm={() =>
          remove.mutate(item.id, { onError: (error) => toast.error(errorText(error)) })
        }
      />
    </div>
  );
}

function EventItem({ item }) {
  const { t } = useTranslation(['sales', 'translation']);
  const data = item.data ?? {};
  const fieldName = (field) =>
    t(`translation:salesBoard.fieldNames.${field}`, { defaultValue: field });
  const value = (v) =>
    v === null || v === undefined || v === '' ? t('translation:salesBoard.empty') : String(v);
  let text;
  if (item.kind === 'stage_changed') {
    text = t('translation:salesBoard.events.stage_changed', {
      from: data.from ?? '—',
      to: data.to,
    });
    if (data.reason) text += ` · ${data.reason}`;
  } else if (item.kind === 'field_changed') {
    text = ['source', 'course', 'branch'].includes(data.field)
      ? `${fieldName(data.field)}: ${t('history.kind.edited')}`
      : t('translation:salesBoard.events.field_changed', {
          field: fieldName(data.field),
          from: value(data.from),
          to: value(data.to),
        });
  } else {
    text = t(`translation:salesBoard.events.${item.kind}`, { defaultValue: item.kind });
  }
  return (
    <div className="flex items-start gap-2 px-1 text-[12px] text-secondary">
      <Sparkles size={12} className="mt-0.5 shrink-0 text-hint" />
      <span className="min-w-0 flex-1">{text}</span>
      <span className="shrink-0 text-hint">
        {item.user_name ?? t('feed.system')} · {timeOf(item.created_at)}
      </span>
    </div>
  );
}

function TaskDoneItem({ item }) {
  const { t } = useTranslation(['sales', 'translation']);
  return (
    <div className="flex items-start gap-2 px-1 text-[12px] text-secondary">
      <Check size={12} className="mt-0.5 shrink-0 text-text-positive" />
      <span className="min-w-0 flex-1">
        {t('translation:salesBoard.taskDone')}: {item.text}
        {item.result && (
          <span className="block text-hint">
            {t('translation:salesBoard.taskResult', { text: item.result })}
          </span>
        )}
      </span>
      <span className="shrink-0 text-hint">{timeOf(item.done_at)}</span>
    </div>
  );
}

/** Lid faoliyati: ochiq eslatmalar, yozish oynasi va kunlar bo'yicha lenta */
export function LeadActivity({ leadId }) {
  const { t } = useTranslation(['sales', 'translation']);
  const { data, isLoading } = useLeadActivity(leadId);
  const [now] = useState(() => new Date());
  const feed = data?.data?.feed ?? [];
  const tasks = data?.data?.open_tasks ?? [];
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 864e5));
  const dayLabel = (value) => {
    const key = dayKey(value);
    if (key === today) return t('feed.today');
    if (key === yesterday) return t('feed.yesterday');
    return formatDateDot(new Date(value));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-2xl bg-glass p-3">
        <span className="text-[13px] font-semibold">
          {t('sidebar.tasks')}{' '}
          {tasks.length > 0 && <span className="text-hint">{tasks.length}</span>}
        </span>
        {isLoading ? (
          <span className="h-12 animate-pulse rounded-xl bg-generic" />
        ) : (
          <OpenTasks tasks={tasks} now={now} />
        )}
      </div>
      <Composer leadId={leadId} />
      <div className="flex flex-col gap-2">
        {isLoading && <span className="h-32 animate-pulse rounded-xl bg-generic" />}
        {!isLoading && feed.length === 0 && (
          <span className="py-6 text-center text-[13px] text-hint">{t('feed.empty')}</span>
        )}
        {feed.map((item, index) => {
          const showDay = index === 0 || dayKey(item.at) !== dayKey(feed[index - 1].at);
          return (
            <div key={`${item.type}-${item.id}`} className="flex flex-col gap-2">
              {showDay && (
                <span className="mt-2 self-center rounded-full bg-generic px-2.5 py-0.5 text-[11px] text-secondary">
                  {dayLabel(item.at)}
                </span>
              )}
              {item.type === 'note' && <NoteItem item={item} />}
              {item.type === 'task' && <TaskDoneItem item={item} />}
              {item.type === 'event' && <EventItem item={item} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
