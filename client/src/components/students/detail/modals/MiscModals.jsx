import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { DatePicker } from '@/components/ui/DatePicker';
import { FormModal } from '@/components/ui/FormModal';
import { Select } from '@/components/ui/Select';
import { TextArea } from '@/components/ui/TextArea';
import {
  useArchiveStudent,
  useCreateNote,
  useSendSms,
  useSmsTemplates,
  useUpdateNote,
} from '@/hooks/useStudentDetail';
import { useSendStudentsSms } from '@/hooks/useStudents';
import { parseIsoDate } from '@/utils/date';

import { useSubmit } from '../hooks';
import { FormField, ModalFooter, ReasonSelect } from './shared';

const NS = ['student', 'common'];

/** Eslatma sanasi → ISO (kun boshi, Toshkent vaqti bo'yicha brauzer mintaqasida) */
const reminderIso = (date) => (date ? new Date(date).toISOString() : null);

/** Izoh qo'shish yoki tahrirlash (prod note / notesTab.editNote) */
export function NoteModal({ student, note, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const create = useCreateNote(student.id);
  const update = useUpdateNote(student.id);
  const editing = Boolean(note);
  const [text, setText] = useState(note?.note ?? '');
  const [reminder, setReminder] = useState(parseIsoDate(note?.reminder_at?.slice(0, 10)));
  const [error, setError] = useState(false);
  const done = useSubmit(editing ? update : create, { onDone: onClose });

  const submit = (event) => {
    event.preventDefault();
    if (!text.trim()) {
      setError(true);
      return;
    }
    const payload = { note: text.trim() };
    if (editing) done({ id: note.id, ...payload, reminder_at: reminderIso(reminder) });
    else done({ studentId: student.id, ...payload, reminderAt: reminderIso(reminder) });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t(editing ? 'notesTab.editNote' : 'note.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          loading={create.isPending || update.isPending}
          submitText={t(editing ? 'notesTab.save' : 'note.save')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <FormField label={t('note.label')} error={error && t('common:required')}>
          <TextArea
            rows={4}
            autoFocus
            value={text}
            invalid={error}
            placeholder={t('note.placeholder')}
            onChange={(event) => {
              setText(event.target.value);
              setError(false);
            }}
          />
        </FormField>
        <FormField label={t('detailSidebar.tasks.title')}>
          <DatePicker value={reminder} onChange={setReminder} />
        </FormField>
      </form>
    </FormModal>
  );
}

/** Talabani arxivlash (prod delete.modal — "o'chirish" aslida arxivga o'tkazadi) */
export function ArchiveModal({ student, onClose, onDone }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const archive = useArchiveStudent(student.id);
  const [reason, setReason] = useState(null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState(false);
  const done = useSubmit(archive, { onDone: onDone ?? onClose });

  const submit = (event) => {
    event.preventDefault();
    if (!reason) {
      setError(true);
      return;
    }
    done({ id: student.id, reasonId: reason, comment: comment.trim() });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('delete.modal.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          danger
          loading={archive.isPending}
          submitText={t('common:delete')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <p className="m-0 text-[13px] leading-[18px] text-secondary">
          {t('delete.modal.confirmation')}
        </p>
        <FormField
          label={t('common:archive.table.reason')}
          error={error && t('delete.modal.reasonRequired')}
        >
          <ReasonSelect
            kind="archive"
            value={reason}
            invalid={error}
            onChange={(id) => {
              setReason(id);
              setError(false);
            }}
            placeholder={t('delete.modal.reasonRequired')}
          />
        </FormField>
        <FormField label={t('common:archive.table.comment')}>
          <TextArea rows={2} value={comment} onChange={(event) => setComment(event.target.value)} />
        </FormField>
      </form>
    </FormModal>
  );
}

/** SMS yuborish (prod common:sms): bitta talabaga yoki ro'yxatda tanlanganlarga (studentIds) */
export function SendSmsModal({ student, studentIds, onClose, onDone }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const { data: templates = [] } = useSmsTemplates();
  const ids = studentIds ?? [student.id];
  const sendOne = useSendSms(student?.id);
  const sendMany = useSendStudentsSms();
  const send = student ? sendOne : sendMany;
  const [templateId, setTemplateId] = useState(null);
  const [message, setMessage] = useState('');
  const done = useSubmit(send, {
    onDone: () => {
      onDone?.();
      onClose();
    },
  });
  const parts = Math.max(1, Math.ceil(message.length / 160));

  return (
    <FormModal
      onClose={onClose}
      title={t('common:sms.sendSms')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          disabled={!message.trim()}
          loading={send.isPending}
          submitText={t('common:sms.sendSmsButton')}
        />
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (message.trim()) done({ studentIds: ids, message: message.trim(), templateId });
        }}
      >
        <FormField label={t('common:sms.template')}>
          <Select
            value={templateId}
            placeholder={t('common:sms.chooseTemplate')}
            emptyText={t('common:sms.noActiveTemplates')}
            options={templates.map((tpl) => ({ value: tpl.id, label: tpl.name }))}
            onChange={(id) => {
              setTemplateId(id);
              const template = templates.find((tpl) => tpl.id === id);
              if (template) {
                setMessage(template.text);
              }
            }}
          />
        </FormField>
        <FormField label={t('common:sms.message')}>
          <TextArea
            rows={5}
            value={message}
            placeholder={t('common:sms.typeMessage')}
            onChange={(event) => setMessage(event.target.value)}
          />
          <span className="mt-1 text-end text-xs text-secondary">
            {message.length} {t('common:sms.characters')} · {parts} {t('common:sms.parts')} ·{' '}
            {ids.length} {t('common:sms.recipients')}
          </span>
        </FormField>
      </form>
    </FormModal>
  );
}
