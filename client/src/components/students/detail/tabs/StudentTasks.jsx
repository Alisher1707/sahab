import {
  Banknote,
  BellRing,
  Check,
  ClipboardList,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useProfile } from '@/hooks/useAccount';
import {
  useCompleteTask,
  useCreateTask,
  useDeleteTask,
  useReopenTask,
  useStudentTasks,
  useTaskAssignees,
} from '@/hooks/useStudentDetail';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';

import { fmtDate } from '../helpers';

const NS = ['student', 'sales', 'common'];
/** Yangi eslatma turi (prod wa) — talaba sahifasida tur tanlanmaydi */
const DEFAULT_KIND = 'other';
const KIND_ICON = {
  call: Phone,
  meeting: UsersRound,
  message: MessageCircle,
  other: BellRing,
  payment: Banknote,
};

const pad = (n) => String(n).padStart(2, '0');
const hhmm = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** Standart muddat: ertaga soat 10:00 */
function defaultDue() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return { date: new Date(date.getFullYear(), date.getMonth(), date.getDate()), time: '10:00' };
}

/** { date, time: "17:45" } → Date (soat noto'g'ri bo'lsa null) */
function dueToDate({ date, time }) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!date || !match) return null;
  const [hours, minutes] = [Number(match[1]), Number(match[2])];
  if (hours > 23 || minutes > 59) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hours, minutes);
}

/** Muddatgacha / muddatdan keyin (prod ns): "3 soatdan keyin", "2 kun kechikdi" */
function relativeKey(dueAt) {
  const diff = new Date(dueAt).getTime() - Date.now();
  const minutes = Math.round(diff / 60_000);
  if (Math.abs(minutes) < 1) return { key: 'now', count: 0 };
  if (minutes > 0) {
    if (minutes < 60) return { key: 'inMinutes', count: minutes };
    if (minutes < 24 * 60) return { key: 'inHours', count: Math.round(minutes / 60) };
    return { key: 'inDays', count: Math.round(minutes / (24 * 60)) };
  }
  const late = -minutes;
  if (late < 24 * 60) return { key: 'lateHours', count: Math.max(1, Math.round(late / 60)) };
  return { key: 'lateDays', count: Math.round(late / (24 * 60)) };
}

/** Eslatma holati → ranglar (prod $n): kechikkan, bugungi, kelgusi */
const TONES = {
  overdue: {
    card: 'border-tone-danger-bg bg-tone-danger-bg/40',
    accent: 'bg-text-danger',
    chip: 'bg-tone-danger-bg text-text-danger',
    time: 'text-text-danger',
    badge: 'bg-tone-danger-bg text-tone-danger-fg',
  },
  today: {
    card: 'border-tone-warning-bg bg-tone-warning-bg/40',
    accent: 'bg-text-warning',
    chip: 'bg-tone-warning-bg text-text-warning',
    time: 'text-text-warning',
    badge: 'bg-tone-warning-bg text-tone-warning-fg',
  },
  upcoming: {
    card: 'border-line bg-inset',
    accent: 'bg-text-info',
    chip: 'bg-tone-info-bg text-text-info',
    time: 'text-primary',
    badge: 'bg-tone-info-bg text-tone-info-fg',
  },
};

function toneOf(task) {
  if (task.is_overdue) return 'overdue';
  const due = new Date(task.due_at);
  const now = new Date();
  return due.toDateString() === now.toDateString() ? 'today' : 'upcoming';
}

function useKindLabel() {
  const { t } = useTranslation(NS);
  return (kind) =>
    kind === 'payment' ? t('detailSidebar.tasks.kindPayment') : t(`sales:tasks.kinds.${kind}`);
}

/** Matn + sana + soat (prod Ca) */
function TaskTextDue({ text, onText, due, onDue, placeholder, onKeyDown, autoFocus, rows = 2 }) {
  const { t } = useTranslation(NS);
  return (
    <div className="flex flex-col gap-2">
      <TextArea
        rows={rows}
        autoFocus={autoFocus}
        value={text}
        placeholder={placeholder}
        onChange={(event) => onText(event.target.value)}
        onKeyDown={onKeyDown}
      />
      {due && (
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-secondary">{t('sales:tasks.dueDateTime')}</span>
          <div className="grid grid-cols-[minmax(0,1fr)_88px] gap-2">
            <DatePicker value={due.date} onChange={(date) => onDue({ ...due, date })} />
            <TextInput
              size="l"
              value={due.time}
              inputMode="numeric"
              placeholder={t('sales:tasks.dueTimePlaceholder')}
              title={t('sales:tasks.dueTimeHint')}
              invalid={Boolean(due.time) && !dueToDate(due)}
              onChange={(event) => onDue({ ...due, time: event.target.value.slice(0, 5) })}
            />
          </div>
          {!due.time && (
            <span className="text-xs text-text-warning">{t('sales:tasks.dueTimeMissing')}</span>
          )}
        </div>
      )}
    </div>
  );
}

/** Yangi eslatma formasi (prod Ba): layout "wide" — tabda, "compact" — yon panelda */
export function TaskForm({ studentId, layout = 'compact', onDone, onCancel }) {
  const { t } = useTranslation(NS);
  const wide = layout === 'wide';
  const [text, setText] = useState('');
  const [due, setDue] = useState(defaultDue);
  const [responsible, setResponsible] = useState(null);
  const { data: assignees = [] } = useTaskAssignees();
  const create = useCreateTask(studentId);
  const dueAt = dueToDate(due);

  const submit = () => {
    if (!dueAt || create.isPending) return;
    create.mutate(
      {
        student: studentId,
        kind: DEFAULT_KIND,
        text: text.trim(),
        due_at: dueAt.toISOString(),
        responsible_id: responsible,
      },
      {
        onSuccess: (data) => {
          toast.success(data?.message ?? t('common:success'));
          setText('');
          setDue(defaultDue());
          setResponsible(null);
          onDone?.();
        },
        onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
      },
    );
  };

  return (
    <div className={cn('flex flex-col', wide ? 'gap-4' : 'gap-2')}>
      <TaskTextDue
        text={text}
        onText={setText}
        due={due}
        onDue={setDue}
        placeholder={t('detailSidebar.tasks.textPlaceholder')}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submit();
          }
        }}
      />
      {assignees.length > 1 && (
        <div className={cn('flex flex-col gap-1', wide && 'md:max-w-sm')}>
          <span className="text-xs font-medium text-secondary">{t('sales:tasks.responsible')}</span>
          <Select
            value={responsible}
            onChange={setResponsible}
            placeholder={t('detailSidebar.tasks.selfAssignee')}
            options={assignees.map((user) => ({ value: user.id, label: user.full_name }))}
          />
        </div>
      )}
      <div
        className={cn('flex items-center justify-end gap-2', wide && 'border-t border-line pt-3')}
      >
        {onCancel && (
          <Button variant="flat" size="m" onClick={onCancel} disabled={create.isPending}>
            {t('detailSidebar.tasks.cancel')}
          </Button>
        )}
        <Button
          variant="action"
          size="m"
          disabled={!dueAt}
          loading={create.isPending}
          onClick={submit}
        >
          {t('sales:tasks.add')}
        </Button>
      </div>
    </div>
  );
}

/** Ochiq eslatmani yopish: "Yopish" yoki "Eslatma qo'yish" (keyingisi bilan) */
function CompleteForm({ task, studentId, onClose }) {
  const { t } = useTranslation(NS);
  const complete = useCompleteTask(studentId);
  const [mode, setMode] = useState('close');
  const [text, setText] = useState('');
  const [due, setDue] = useState(defaultDue);
  const next = mode === 'next';
  const dueAt = dueToDate(due);
  const value = text.trim();
  const ready = next ? Boolean(value && dueAt) : Boolean(value);

  const submit = () => {
    if (!ready || complete.isPending) return;
    complete.mutate(
      {
        id: task.id,
        result: value,
        ...(next
          ? {
              next: {
                kind: DEFAULT_KIND,
                text: value,
                due_at: dueAt.toISOString(),
                responsible_id: task.responsible?.id ?? null,
              },
            }
          : {}),
      },
      {
        onSuccess: (data) => {
          toast.success(data?.message ?? t('common:success'));
          onClose();
        },
        onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
      },
    );
  };

  return (
    <div className="mt-1.5 flex flex-col gap-1.5">
      <SegmentedControl
        size="s"
        value={mode}
        onChange={setMode}
        className="w-full"
        options={[
          { value: 'close', label: t('sales:tasks.closeMode') },
          { value: 'next', label: t('sales:tasks.nextMode') },
        ]}
      />
      <TaskTextDue
        autoFocus
        rows={1}
        text={text}
        onText={setText}
        due={next ? due : null}
        onDue={setDue}
        placeholder={t(next ? 'sales:tasks.nextNotePlaceholder' : 'sales:tasks.resultPlaceholder')}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className="flex flex-wrap justify-end gap-1.5">
        <Button size="s" onClick={onClose}>
          {t('sales:actions.cancel')}
        </Button>
        <Button
          size="s"
          variant="action"
          disabled={!ready}
          loading={complete.isPending}
          onClick={submit}
        >
          {t(next ? 'sales:tasks.closeAndNext' : 'sales:tasks.close')}
        </Button>
      </div>
    </div>
  );
}

function dueLabel(task, t) {
  const due = new Date(task.due_at);
  const day = Math.round(
    (new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime() -
      new Date().setHours(0, 0, 0, 0)) /
      86_400_000,
  );
  if (day === 0) return `${t('sales:feed.today')} ${hhmm(due)}`;
  if (day === 1) return `${t('sales:feed.tomorrow')} ${hhmm(due)}`;
  return `${fmtDate(task.due_at).slice(0, 5)} ${hhmm(due)}`;
}

/** Ochiq eslatmalar ro'yxati (prod La) */
export function OpenTasks({ studentId, empty = null }) {
  const { t } = useTranslation(NS);
  const kindLabel = useKindLabel();
  const { data: tasks = [], isLoading } = useStudentTasks(studentId);
  const { data: me } = useProfile();
  const remove = useDeleteTask(studentId);
  const [completing, setCompleting] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const open = tasks.filter((task) => !task.is_done);

  if (isLoading) return <div className="h-16 animate-pulse rounded-xl bg-generic" />;
  if (!open.length) return empty;

  return (
    <div className="flex flex-col gap-2">
      {open.map((task) => {
        const tone = TONES[toneOf(task)];
        const Icon = KIND_ICON[task.kind] ?? BellRing;
        const relative = relativeKey(task.due_at);
        const active = completing === task.id;
        return (
          <div
            key={task.id}
            className={cn(
              'group/task relative overflow-hidden rounded-xl border py-2 ps-3 pe-1.5 transition-[background-color,border-color,box-shadow] duration-200 hover:shadow-[0_1px_6px_rgba(0,0,0,0.06)]',
              tone.card,
            )}
          >
            <span className={cn('absolute inset-y-0 start-0 w-1', tone.accent)} aria-hidden />
            <div className="flex items-start gap-2">
              {task.can_complete ? (
                <button
                  type="button"
                  title={t('sales:tasks.complete')}
                  aria-label={t('sales:tasks.complete')}
                  onClick={() => setCompleting(active ? null : task.id)}
                  className={cn(
                    'mt-1 flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-full border-2 transition-colors',
                    active
                      ? 'border-text-positive bg-tone-success-bg text-text-positive'
                      : 'border-line-hover text-transparent hover:border-text-positive hover:text-text-positive',
                  )}
                >
                  <Check size={11} strokeWidth={3} />
                </button>
              ) : (
                <span className="mt-1 size-[18px] shrink-0" />
              )}
              <div className="flex min-w-0 grow flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span
                    className={cn(
                      'flex size-[22px] shrink-0 items-center justify-center rounded-lg',
                      tone.chip,
                    )}
                    title={kindLabel(task.kind)}
                  >
                    <Icon size={13} />
                  </span>
                  <span className={cn('shrink-0 text-[13px] font-semibold', tone.time)}>
                    {dueLabel(task, t)}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-px text-[10px] leading-4 font-medium',
                      tone.badge,
                    )}
                  >
                    {t(`sales:tasks.${relative.key}`, { count: relative.count })}
                  </span>
                </div>
                {task.text && (
                  <p className="m-0 text-[13px] leading-[18px] break-words whitespace-pre-wrap">
                    {task.text}
                  </p>
                )}
                {task.responsible && task.responsible.id !== me?.id && (
                  <div className="flex items-center gap-1.5">
                    <Avatar
                      name={task.responsible.full_name}
                      src={task.responsible.avatar}
                      size="s"
                    />
                    <span className="truncate text-xs text-hint">{task.responsible.full_name}</span>
                  </div>
                )}
                {active && (
                  <CompleteForm
                    task={task}
                    studentId={studentId}
                    onClose={() => setCompleting(null)}
                  />
                )}
              </div>
              {task.can_delete && (
                <div className="-me-1 flex shrink-0 items-center opacity-0 transition-opacity duration-150 group-focus-within/task:opacity-100 group-hover/task:opacity-100 max-sm:opacity-100">
                  <Button
                    variant="flat"
                    size="s"
                    iconOnly
                    title={t('sales:tasks.delete')}
                    aria-label={t('sales:tasks.delete')}
                    onClick={() => setDeleting(task)}
                  >
                    <Trash2 size={13} className="text-text-danger" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        );
      })}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('sales:tasks.deleteTitle')}
        message={t('sales:tasks.deleteMessage')}
        confirmText={t('sales:tasks.deleteConfirm')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, {
            onSuccess: () => setDeleting(null),
            onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
          })
        }
      />
    </div>
  );
}

/** Bajarilgan eslatmalar (prod uo) */
function DoneTasks({ studentId }) {
  const { t } = useTranslation(NS);
  const kindLabel = useKindLabel();
  const { data: tasks = [] } = useStudentTasks(studentId);
  const reopen = useReopenTask(studentId);
  const done = tasks
    .filter((task) => task.is_done)
    .sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));

  if (!done.length) return <span className="text-xs text-hint">{t('tasksTab.noDone')}</span>;

  return (
    <div className="flex flex-col gap-2">
      {done.map((task) => {
        const Icon = KIND_ICON[task.kind] ?? BellRing;
        return (
          <div
            key={task.id}
            className="group/task relative overflow-hidden rounded-xl border border-line bg-generic/30 py-2 ps-3 pe-1.5"
          >
            <span className="absolute inset-y-0 start-0 w-1 bg-line-hover" aria-hidden />
            <div className="flex items-start gap-2">
              <span className="mt-1 flex size-[18px] shrink-0 items-center justify-center rounded-full bg-tone-success-bg text-text-positive">
                <Check size={11} strokeWidth={3} />
              </span>
              <div className="flex min-w-0 grow flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span
                    className="flex size-[22px] shrink-0 items-center justify-center rounded-lg bg-generic text-secondary"
                    title={kindLabel(task.kind)}
                  >
                    <Icon size={13} />
                  </span>
                  <span className="shrink-0 text-[13px] font-semibold text-secondary">
                    {fmtDate(task.due_at)} {hhmm(new Date(task.due_at))}
                  </span>
                </div>
                {task.text && (
                  <p className="m-0 text-[13px] leading-[18px] break-words whitespace-pre-wrap text-secondary line-through">
                    {task.text}
                  </p>
                )}
                {task.result && (
                  <p className="m-0 text-[13px] leading-[18px] break-words whitespace-pre-wrap">
                    {t('tasksTab.result')}: {task.result}
                  </p>
                )}
                <span className="truncate text-xs text-hint">
                  {t('tasksTab.closedBy', {
                    name: task.completed_by?.full_name ?? '—',
                    date: task.completed_at
                      ? `${fmtDate(task.completed_at)} ${hhmm(new Date(task.completed_at))}`
                      : '',
                  })}
                </span>
              </div>
              {task.can_complete && (
                <div className="-me-1 flex shrink-0 items-center opacity-0 transition-opacity duration-150 group-focus-within/task:opacity-100 group-hover/task:opacity-100 max-sm:opacity-100">
                  <Button
                    variant="flat"
                    size="s"
                    iconOnly
                    title={t('tasksTab.reopen')}
                    aria-label={t('tasksTab.reopen')}
                    loading={reopen.isPending}
                    onClick={() =>
                      reopen.mutate(task.id, {
                        onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
                      })
                    }
                  >
                    <RotateCcw size={13} />
                  </Button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** "Eslatmalar" tabi (prod mo) */
export function TasksTab({ student }) {
  const { t } = useTranslation(NS);
  const [adding, setAdding] = useState(false);
  return (
    <section className="sh-card flex flex-col rounded-2xl p-4 md:p-6">
      <div className="mb-4 flex items-center justify-between md:mb-6">
        <div className="flex items-center gap-2">
          <ClipboardList size={16} className="text-secondary" />
          <h2 className="m-0 text-[15px] leading-5 font-semibold">{t('tasksTab.title')}</h2>
        </div>
        {!adding && (
          <Button variant="action" size="m" onClick={() => setAdding(true)}>
            <Plus size={14} />
            {t('detailSidebar.tasks.add')}
          </Button>
        )}
      </div>
      {adding && (
        <div className="mb-5 rounded-xl border border-line bg-inset p-4 md:p-5">
          <TaskForm
            studentId={student.id}
            layout="wide"
            onDone={() => setAdding(false)}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}
      <div className="mb-5 flex flex-col gap-2">
        <h3 className="m-0 text-[13px] font-semibold">{t('tasksTab.open')}</h3>
        <OpenTasks
          studentId={student.id}
          empty={<span className="text-xs text-hint">{t('tasksTab.noOpen')}</span>}
        />
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-[13px] font-semibold">{t('tasksTab.done')}</h3>
        <DoneTasks studentId={student.id} />
      </div>
    </section>
  );
}

/** Yon paneldagi eslatmalar bloki (prod _o) */
export function SidebarTasks({ student }) {
  const { t } = useTranslation(NS);
  const [adding, setAdding] = useState(false);
  return (
    <section className="flex flex-col gap-2 rounded-xl bg-inset p-2.5 md:p-3">
      <div className="flex items-center gap-1.5">
        <ClipboardList size={14} className="text-secondary" />
        <h3 className="m-0 text-[13px] font-semibold">{t('detailSidebar.tasks.title')}</h3>
        <Button
          variant="flat"
          size="s"
          iconOnly
          className="ms-auto"
          title={t(adding ? 'detailSidebar.tasks.cancel' : 'detailSidebar.tasks.add')}
          aria-label={t(adding ? 'detailSidebar.tasks.cancel' : 'detailSidebar.tasks.add')}
          onClick={() => setAdding((value) => !value)}
        >
          {adding ? <X size={14} /> : <Plus size={14} />}
        </Button>
      </div>
      {adding && (
        <div className="rounded-lg bg-canvas p-2">
          <TaskForm studentId={student.id} onDone={() => setAdding(false)} />
        </div>
      )}
      <OpenTasks
        studentId={student.id}
        empty={
          !adding && <span className="text-xs text-hint">{t('detailSidebar.tasks.empty')}</span>
        }
      />
    </section>
  );
}
