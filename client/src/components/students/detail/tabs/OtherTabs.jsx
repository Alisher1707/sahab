import {
  Archive,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Pencil,
  Percent,
  Plus,
  Receipt,
  Send,
  Snowflake,
  StickyNote,
  Trash2,
  UserRound,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Label } from '@/components/ui/Label';
import { SectionCard } from '@/components/ui/SectionCard';
import { Spinner } from '@/components/ui/Spinner';
import {
  useDeleteNote,
  useStudentActivities,
  useStudentNotes,
  useStudentSms,
} from '@/hooks/useStudentDetail';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

import { fmtDate, fmtDateTime, isFrozenExit, MEMBER_THEME } from '../helpers';
import { useSubmit } from '../hooks';

const NS = ['student', 'common'];

function Loading() {
  return (
    <div className="flex justify-center py-8">
      <Spinner />
    </div>
  );
}

function Empty({ children }) {
  return <p className="m-0 py-8 text-center text-[13px] text-secondary">{children}</p>;
}

/* ---------- Izohlar ---------- */

export function NotesTab({ student, onAdd, onEdit }) {
  const { t } = useTranslation(NS);
  const { data: notes = [], isLoading } = useStudentNotes(student.id);
  const remove = useDeleteNote(student.id);
  const [deleting, setDeleting] = useState(null);
  const removed = useSubmit(remove, { onDone: () => setDeleting(null) });

  return (
    <SectionCard
      title={t('detailContent.tabs.notes')}
      count={notes.length}
      actions={
        <Button size="m" onClick={onAdd}>
          <Plus size={14} aria-hidden="true" />
          {t('notesTab.addNote')}
        </Button>
      }
    >
      {isLoading ? (
        <Loading />
      ) : notes.length === 0 ? (
        <Empty>{t('notesTab.noNotes')}</Empty>
      ) : (
        <ul className="m-0 flex flex-col gap-2.5 p-0">
          {notes.map((note) => (
            <li key={note.id} className="sh-inset-box sh-hover-row flex flex-col gap-2 px-3.5 py-3">
              <div className="flex items-start gap-2">
                <p className="m-0 flex-1 text-[13px] leading-[18px] whitespace-pre-wrap">
                  {note.note}
                </p>
                <span className="sh-row-actions flex shrink-0 gap-1">
                  <Button
                    variant="flat"
                    size="s"
                    iconOnly
                    title={t('notesTab.actions.edit')}
                    aria-label={t('notesTab.actions.edit')}
                    onClick={() => onEdit(note)}
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    variant="flat-danger"
                    size="s"
                    iconOnly
                    title={t('notesTab.actions.delete')}
                    aria-label={t('notesTab.actions.delete')}
                    onClick={() => setDeleting(note)}
                  >
                    <Trash2 size={14} />
                  </Button>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
                <Avatar name={note.author_name || '—'} size="s" />
                <span>{note.author_name || '—'}</span>
                <span>· {fmtDateTime(note.created_at)}</span>
                {note.reminder_at && (
                  <Label theme={note.is_completed ? 'normal' : 'warning'} size="xs">
                    <CalendarClock size={12} aria-hidden="true" />
                    {fmtDate(note.reminder_at)}
                  </Label>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('notesTab.deleteTitle')}
        message={t('notesTab.deleteConfirmation')}
        confirmText={t('notesTab.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => removed(deleting.id)}
      />
    </SectionCard>
  );
}

/* ---------- Eslatmalar (izohlardagi eslatma sanasi borlari) ---------- */

export function TasksTab({ student }) {
  const { t } = useTranslation(NS);
  const { data: notes = [], isLoading } = useStudentNotes(student.id);
  const tasks = notes.filter((note) => note.reminder_at);
  const open = tasks.filter((note) => !note.is_completed);
  const done = tasks.filter((note) => note.is_completed);

  const list = (items, empty) =>
    items.length === 0 ? (
      <Empty>{empty}</Empty>
    ) : (
      <ul className="m-0 flex flex-col gap-2 p-0">
        {items.map((note) => (
          <li key={note.id} className="sh-inset-box flex items-center gap-3 px-3.5 py-2.5">
            <CalendarClock size={16} className="shrink-0 text-text-warning" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-[13px]">{note.note}</span>
            <span className="shrink-0 text-xs text-secondary">{fmtDate(note.reminder_at)}</span>
          </li>
        ))}
      </ul>
    );

  if (isLoading) return <Loading />;
  return (
    <div className="flex flex-col gap-4">
      <SectionCard title={t('tasksTab.open')} count={open.length}>
        {list(open, t('tasksTab.noOpen'))}
      </SectionCard>
      <SectionCard title={t('tasksTab.done')} count={done.length}>
        {list(done, t('tasksTab.noDone'))}
      </SectionCard>
    </div>
  );
}

/* ---------- SMS tarixi ---------- */

const SMS_THEME = { sent: 'info', delivered: 'success', failed: 'danger', queued: 'warning' };

export function SmsTab({ student, onSend }) {
  const { t } = useTranslation(NS);
  const { data: messages = [], isLoading } = useStudentSms(student.id);

  return (
    <SectionCard
      title={t('smsHistoryTab.title')}
      count={messages.length}
      actions={
        <Button size="m" onClick={onSend}>
          <Send size={14} aria-hidden="true" />
          {t('smsHistoryTab.sendSms')}
        </Button>
      }
    >
      {isLoading ? (
        <Loading />
      ) : messages.length === 0 ? (
        <Empty>{t('smsHistoryTab.noSms')}</Empty>
      ) : (
        <ul className="m-0 flex flex-col gap-2.5 p-0">
          {messages.map((sms) => (
            <li key={sms.id} className="sh-inset-box flex flex-col gap-2 px-3.5 py-3">
              <p className="m-0 text-[13px] leading-[18px] whitespace-pre-wrap">{sms.text}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-secondary">
                <Label theme={SMS_THEME[sms.status] ?? 'normal'} size="xs">
                  {t(`smsHistoryTab.status.${SMS_THEME[sms.status] ? sms.status : 'unknown'}`)}
                </Label>
                <span>{formatPhone(sms.phone_number)}</span>
                <span>· {sms.sender_name || t('smsHistoryTab.auto')}</span>
                <span>· {fmtDateTime(sms.created_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

/* ---------- Tarix: guruhlar tarixi + faoliyat ---------- */

/** Faoliyat turi → prod activityHistoryTab.kind va ikonka */
const ACTIVITY_KIND = {
  created: ['card', UserRound],
  edited: ['edit', Pencil],
  archived: ['archive', Archive],
  restored: ['archive', Archive],
  group_added: ['group', UsersRound],
  group_activated: ['group', UsersRound],
  group_unfrozen: ['group', UsersRound],
  group_transferred: ['group', UsersRound],
  enrolled_date_changed: ['group', UsersRound],
  group_frozen: ['freeze', Snowflake],
  group_left: ['left', UsersRound],
  note_added: ['note', StickyNote],
  note_deleted: ['note', StickyNote],
  payment_created: ['payment', Wallet],
  payment_edited: ['payment', Wallet],
  payment_deleted: ['payment', Wallet],
  refund_created: ['payment', Wallet],
  money_transferred_group: ['payment', Wallet],
  money_transferred_student: ['payment', Wallet],
  money_received_student: ['payment', Wallet],
  debt_created: ['charge', Receipt],
  deduction_created: ['charge', Receipt],
  discount_created: ['discount', Percent],
  discount_deleted: ['discount', Percent],
  sms_sent: ['sms', MessageSquare],
};

function ActivityList({ student }) {
  const { t } = useTranslation(NS);
  const [page, setPage] = useState(1);
  const { data, isLoading } = useStudentActivities(student.id, page);
  const items = data?.results ?? [];
  const pages = Math.max(1, Math.ceil((data?.count ?? 0) / 30));

  return (
    <SectionCard
      title={t('activityHistoryTab.title')}
      count={data?.count}
      actions={
        pages > 1 && (
          <span className="flex items-center gap-1 text-xs text-secondary">
            <Button
              variant="flat"
              size="s"
              iconOnly
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="prev"
            >
              <ChevronLeft size={14} />
            </Button>
            {page} / {pages}
            <Button
              variant="flat"
              size="s"
              iconOnly
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              aria-label="next"
            >
              <ChevronRight size={14} />
            </Button>
          </span>
        )
      }
    >
      {isLoading ? (
        <Loading />
      ) : items.length === 0 ? (
        <Empty>{t('activityHistoryTab.noActivity')}</Empty>
      ) : (
        <ol className="m-0 flex flex-col p-0">
          {items.map((item) => {
            const [kind, Icon] = ACTIVITY_KIND[item.action] ?? ['other', UserRound];
            const payload = item.payload ?? {};
            const details = [
              item.group_name,
              payload.amount ? `${formatNumber(payload.amount)} UZS` : null,
              payload.date ? fmtDate(payload.date) : null,
              payload.note,
            ].filter(Boolean);
            return (
              <li key={item.id} className="flex gap-3 border-b border-line py-2.5 last:border-b-0">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-selection text-text-brand">
                  <Icon size={15} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-[550]">
                      {t(`translation:studentDetail.activity.${item.action}`, {
                        defaultValue: t(`activityHistoryTab.kind.${kind}`),
                      })}
                    </span>
                    <Label size="xs">{t(`activityHistoryTab.kind.${kind}`)}</Label>
                  </div>
                  {details.length > 0 && (
                    <p className="m-0 mt-0.5 truncate text-xs text-secondary">
                      {details.join(' · ')}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-end text-xs text-secondary">
                  <div>{fmtDateTime(item.created_at)}</div>
                  <div>{item.actor_name || t('activityHistoryTab.system')}</div>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </SectionCard>
  );
}

function GroupsHistory({ student }) {
  const { t } = useTranslation(NS);
  const groups = student.groups_data ?? [];
  const columns = ['group', 'course', 'teacher', 'joined', 'left', 'status', 'reason'];

  return (
    <SectionCard title={t('groupsHistoryTab.title')} count={groups.length} flush>
      {groups.length === 0 ? (
        <Empty>{t('groupsHistoryTab.empty')}</Empty>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="sh-table min-w-[760px]">
            <thead>
              <tr>
                {columns.map((key) => (
                  <th key={key}>{t(`groupsHistoryTab.columns.${key}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((member) => {
                const status = isFrozenExit(member) ? 'frozen' : member.status;
                return (
                  <tr key={member.id}>
                    <td className="font-[550]">{member.group_name}</td>
                    <td>{member.course?.name || '—'}</td>
                    <td>{member.teacher?.name || '—'}</td>
                    <td className="whitespace-nowrap">{fmtDate(member.enrolled_date)}</td>
                    <td className="whitespace-nowrap">
                      {member.left_date ? (
                        fmtDate(member.left_date)
                      ) : (
                        <span className="text-secondary">{t('groupsHistoryTab.stillMember')}</span>
                      )}
                    </td>
                    <td>
                      <Label theme={MEMBER_THEME[status] ?? 'normal'} size="xs" dot>
                        {t(`groupsTab.statuses.${status}`)}
                      </Label>
                    </td>
                    <td className="text-secondary">
                      {[member.exit_reason, member.exit_note].filter(Boolean).join(' · ') || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

export function HistoryTab({ student }) {
  return (
    <div className="flex flex-col gap-4">
      <GroupsHistory student={student} />
      <ActivityList student={student} />
    </div>
  );
}

/** Hali ulanmagan bo'limlar (qo'ng'iroqlar) — bo'sh holat */
export function EmptyTab({ title, text }) {
  return (
    <SectionCard title={title}>
      <Empty>{text}</Empty>
    </SectionCard>
  );
}
