import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PlainDialog } from '@/components/ui/PlainDialog';
import { Spinner } from '@/components/ui/Spinner';
import { TextArea } from '@/components/ui/TextArea';
import { toast } from '@/components/ui/toast';
import { useProfile } from '@/hooks/useAccount';
import {
  useAttendanceHistory,
  useCreateGroupNote,
  useDeleteGroupNote,
  useGroupActivities,
  useGroupNotes,
  useUpdateGroupNote,
} from '@/hooks/useGroupDetail';
import { getErrorMessage } from '@/services/api';

import { fmtDateTime } from '@/components/students/detail/helpers';

/** Izoh matni oynasi (prod Ss): yangi yoki tahrir */
function NoteDialog({ title, initialValue = '', saveText, loading, onClose, onSave }) {
  const { t } = useTranslation(['group', 'common']);
  const [text, setText] = useState(initialValue);
  return (
    <PlainDialog
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button size="l" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            loading={loading}
            disabled={!text.trim()}
            onClick={() => onSave(text.trim())}
          >
            {saveText}
          </Button>
        </>
      }
    >
      <TextArea
        autoFocus
        rows={5}
        value={text}
        placeholder={t('notes.enterNoteText')}
        onChange={(event) => setText(event.target.value)}
      />
    </PlainDialog>
  );
}

/** "Izohlar" tabi (prod po) */
export function GroupNotesTab({ groupId }) {
  const { t } = useTranslation(['group', 'common']);
  const { data: me } = useProfile();
  const { data: notes = [], isLoading } = useGroupNotes(groupId);
  const create = useCreateGroupNote();
  const update = useUpdateGroupNote();
  const remove = useDeleteGroupNote();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const onError = (error) => toast.error(getErrorMessage(error, t('common:error')));

  return (
    <div className="flex flex-col">
      <div className="mb-4 flex flex-row items-center justify-between sm:mb-6">
        <span className="text-[15px] font-semibold">{t('detail.tabs.notes')}</span>
        <Button variant="action" size="m" onClick={() => setAdding(true)}>
          <Plus size={14} />
          {t('notes.newNote')}
        </Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {notes.map((note) => (
            <div key={note.id} className="rounded-xl bg-inset p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2 text-xs text-secondary">
                    <span>{fmtDateTime(note.created_at)}</span>
                    {note.created_by && <span>· {note.created_by}</span>}
                  </div>
                  <p className="m-0 text-[13px] whitespace-pre-wrap">{note.note}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {(note.can_edit || note.author_id === me?.id) && (
                    <Button
                      variant="flat"
                      size="s"
                      iconOnly
                      title={t('notes.editNote')}
                      aria-label={t('notes.editNote')}
                      onClick={() => setEditing(note)}
                    >
                      <Pencil size={16} />
                    </Button>
                  )}
                  <Button
                    variant="flat-danger"
                    size="s"
                    iconOnly
                    title={t('notes.deleteTitle')}
                    aria-label={t('notes.deleteTitle')}
                    onClick={() => setDeleting(note)}
                  >
                    <Trash2 size={16} />
                  </Button>
                </div>
              </div>
            </div>
          ))}
          {notes.length === 0 && (
            <div className="py-8 text-center text-[13px] text-secondary">{t('notes.noNotes')}</div>
          )}
        </div>
      )}

      {adding && (
        <NoteDialog
          title={t('notes.addNewNote')}
          saveText={t('common.add')}
          loading={create.isPending}
          onClose={() => setAdding(false)}
          onSave={(note) =>
            create.mutate({ groupId, note }, { onSuccess: () => setAdding(false), onError })
          }
        />
      )}
      {editing && (
        <NoteDialog
          title={t('notes.editNote')}
          initialValue={editing.note}
          saveText={t('common.save')}
          loading={update.isPending}
          onClose={() => setEditing(null)}
          onSave={(note) =>
            update.mutate({ id: editing.id, note }, { onSuccess: () => setEditing(null), onError })
          }
        />
      )}
      <ConfirmDialog
        open={Boolean(deleting)}
        danger
        title={t('notes.deleteTitle')}
        message={t('notes.deleteConfirmation')}
        confirmText={t('notes.delete')}
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() =>
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null), onError })
        }
      />
    </div>
  );
}

const PAGE_SIZE = 20;
const MARK_KEY = { '+': 'present', 1: 'late', '-': 'absent', 0: 'excused' };

/** Davomat tarixi (prod Fn): kim, qachon, qaysi o'quvchiga qanday belgi qo'ydi */
function AttendanceHistoryList({ groupId }) {
  const { t } = useTranslation(['attendance-history', 'group']);
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAttendanceHistory(groupId, page);
  const rows = data?.results?.data ?? [];
  const pages = Math.ceil((data?.count ?? 0) / 30);
  const mark = (code) => (code ? t(`marks.${MARK_KEY[code]}`) : '');
  const day = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}`;

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  }
  if (!rows.length) {
    return <div className="py-12 text-center text-[13px] text-secondary">{t('empty')}</div>;
  }
  return (
    <>
      <ol className="m-0 flex list-none flex-col p-0">
        {rows.map((row) => (
          <li key={row.id} className="flex gap-3 border-b border-line py-2.5 last:border-b-0">
            <span className="w-32 shrink-0 text-xs text-secondary tabular-nums">
              {fmtDateTime(row.created_at)}
            </span>
            <span className="min-w-0 flex-1 text-[13px]">
              <b>{row.actor_name ?? t('unknownAuthor')}</b>{' '}
              {t(`actions.${row.action}`, { defaultValue: row.action })}
              {row.student_name ? `: ${row.student_name}` : ` · ${t('wholeGroup')}`}
              <span className="block text-xs text-secondary">
                {day(row.date)}
                {row.from_status && ` · ${mark(row.from_status)}`}
                {row.to_status && ` → ${mark(row.to_status)}`}
                {row.payload?.to && ` → ${day(row.payload.to)}`}
                {row.payload?.name && ` · ${row.payload.name}`}
                {row.payload?.reason && ` · ${row.payload.reason}`}
              </span>
            </span>
          </li>
        ))}
      </ol>
      {pages > 1 && (
        <div className="mt-2 flex items-center justify-end gap-2 border-t border-line pt-4">
          <Button size="s" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ‹
          </Button>
          <span className="text-xs text-secondary">
            {page} / {pages}
          </span>
          <Button size="s" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            ›
          </Button>
        </div>
      )}
    </>
  );
}

/** "Tarix" tabi (prod ho): guruh bo'yicha amallar */
export function GroupHistoryTab({ groupId }) {
  const { t } = useTranslation(['group', 'translation', 'attendance-history']);
  const [page, setPage] = useState(1);
  const [segment, setSegment] = useState('group');
  const { data, isLoading } = useGroupActivities(groupId, page);
  const rows = data?.results?.data ?? [];
  const total = data?.count ?? 0;
  const pages = Math.ceil(total / PAGE_SIZE);

  const textOf = (row) =>
    t(`translation:groupDetail.activity.${row.action}`, {
      ...row.payload,
      defaultValue: row.action,
    });

  return (
    <div className="flex flex-col">
      <div className="mb-4 flex flex-wrap items-center gap-3 sm:mb-6">
        <span className="text-[15px] font-semibold">{t('detail.tabs.history')}</span>
        <SegmentedControl
          size="s"
          value={segment}
          onChange={setSegment}
          options={[
            { value: 'group', label: t('attendance-history:segment.group') },
            { value: 'attendance', label: t('attendance-history:segment.attendance') },
          ]}
        />
      </div>
      {segment === 'attendance' ? (
        <AttendanceHistoryList groupId={groupId} />
      ) : isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      ) : rows.length === 0 ? (
        <div className="py-12 text-center text-[13px] text-secondary">{t('history.noHistory')}</div>
      ) : (
        <>
          <ol className="m-0 flex list-none flex-col p-0">
            {rows.map((row) => (
              <li key={row.id} className="flex gap-3 border-b border-line py-2.5 last:border-b-0">
                <span className="w-32 shrink-0 text-xs text-secondary tabular-nums">
                  {fmtDateTime(row.created_at)}
                </span>
                <span className="min-w-0 flex-1 text-[13px]">
                  {textOf(row)}
                  {row.payload?.note && (
                    <span className="block truncate text-xs text-secondary">
                      {row.payload.note}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-secondary">
                  {row.actor_name ?? t('translation:groupDetail.system')}
                </span>
              </li>
            ))}
          </ol>
          {pages > 1 && (
            <div className="mt-2 flex items-center justify-end gap-2 border-t border-line pt-4">
              <Button size="s" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                ‹
              </Button>
              <span className="text-xs text-secondary">
                {page} / {pages}
              </span>
              <Button size="s" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                ›
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
