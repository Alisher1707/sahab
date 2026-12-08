import { Check, Search } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ActivationChargeNote } from '@/components/students/ActivationChargeNote';
import { Checkbox } from '@/components/ui/Checkbox';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormModal } from '@/components/ui/FormModal';
import { Notice } from '@/components/ui/Notice';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Spinner } from '@/components/ui/Spinner';
import { TextArea } from '@/components/ui/TextArea';
import { TextInput } from '@/components/ui/TextInput';
import { useBranchId } from '@/hooks/useBranchId';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import {
  useActivateInGroup,
  useActivatePreview,
  useEditStudent,
  useEnroll,
  useFreezeInGroup,
  useRecalcPreview,
  useReturnPreview,
  useReturnToGroup,
  useSetEnrolledDate,
  useTransferStudent,
  useUnenroll,
} from '@/hooks/useStudentDetail';
import { useAssignGroups } from '@/hooks/useStudents';
import { useToday } from '@/hooks/useToday';
import { cn } from '@/utils/cn';
import { parseIsoDate, toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';

import { fmtDate, isEnded } from '../helpers';
import { useDayShort, useSubmit } from '../hooks';
import { FormField, ModalFooter, ReasonSelect } from './shared';

const NS = ['student', 'common', 'group'];

/** Filial guruhlari ro'yxati (qidiruv + tanlash), qo'shish va o'tkazish oynalari uchun */
function GroupPicker({ excludeIds, selected, onToggle, multiple }) {
  const { t } = useTranslation(NS);
  const branchId = useBranchId();
  const dayShort = useDayShort();
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search);
  const { data: groups = [], isLoading } = useAssignGroups(branchId, debounced, true);
  const visible = groups.filter((g) => !excludeIds.includes(g.id));

  return (
    <div className="flex flex-col gap-2">
      <TextInput
        size="l"
        value={search}
        startIcon={<Search size={15} />}
        placeholder={t('group:transfer.searchPlaceholder')}
        onChange={(event) => setSearch(event.target.value)}
      />
      <ul className="m-0 flex max-h-72 thin-scrollbar flex-col gap-1.5 overflow-auto p-0">
        {isLoading && (
          <li className="flex justify-center py-4">
            <Spinner />
          </li>
        )}
        {!isLoading && visible.length === 0 && (
          <li className="py-4 text-center text-[13px] text-hint">
            {t('group:transfer.groupsNotFound')}
          </li>
        )}
        {visible.map((group) => {
          const on = selected.includes(group.id);
          return (
            <li key={group.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(group)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition-colors',
                  on
                    ? 'border-brand bg-selection'
                    : 'border-ctl-line bg-ctl hover:border-line-hover',
                )}
              >
                <span
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center border',
                    multiple ? 'rounded' : 'rounded-full',
                    on ? 'border-brand bg-brand text-white' : 'border-ctl-line',
                  )}
                >
                  {on && <Check size={11} strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-[550]">{group.name}</span>
                  <span className="block truncate text-xs text-secondary">
                    {[
                      group.course,
                      group.teacher,
                      group.days.map(dayShort).join(', '),
                      group.time && `${group.time.slice(0, 5)}–${group.endTime?.slice(0, 5)}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                {group.price ? (
                  <span className="shrink-0 text-xs text-secondary">
                    {formatNumber(group.price)} UZS
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StatusSwitch({ value, onChange }) {
  const { t } = useTranslation(NS);
  return (
    <SegmentedControl
      value={value}
      onChange={onChange}
      className="w-fit"
      options={[
        { value: 'trial', label: t('groupsTab.statuses.trial') },
        { value: 'studying', label: t('groupsTab.statuses.studying') },
      ]}
    />
  );
}

/** Talabani guruh(lar)ga qo'shish (prod addToGroup) */
export function AddToGroupModal({ student, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const enroll = useEnroll(student.id);
  const [selected, setSelected] = useState([]);
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState('trial');
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const current = (student.groups_data ?? []).filter((m) => !isEnded(m)).map((m) => m.group);

  const submit = async (event) => {
    event.preventDefault();
    if (!date) {
      setError('addToGroup.enrolledDateRequired');
      return;
    }
    if (!selected.length) return;
    setPending(true);
    try {
      for (const group of selected) {
        await enroll.mutateAsync({
          student: student.id,
          group,
          enrolled_date: toIsoDate(date),
          status,
        });
      }
      onClose();
    } finally {
      setPending(false);
    }
  };

  return (
    <FormModal
      onClose={onClose}
      size="l"
      title={t('addToGroup.title')}
      footer={
        <div className="flex items-center gap-3">
          <span className="flex-1 text-xs text-secondary">
            {t('addToGroup.selected', { count: selected.length })}
          </span>
          <ModalFooter
            form={formId}
            onCancel={onClose}
            loading={pending}
            disabled={!selected.length}
            submitText={t('addToGroup.addToGroups')}
          />
        </div>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={t('addToGroup.enrolledDate')} error={error && t(error)}>
            <DatePicker value={date} onChange={setDate} invalid={Boolean(error)} />
          </FormField>
          <FormField label={t('groupsTab.status')}>
            <StatusSwitch value={status} onChange={setStatus} />
          </FormField>
        </div>
        <FormField label={t('addToGroup.selectGroups')}>
          <GroupPicker
            multiple
            excludeIds={current}
            selected={selected}
            onToggle={(group) =>
              setSelected((ids) =>
                ids.includes(group.id) ? ids.filter((id) => id !== group.id) : [...ids, group.id],
              )
            }
          />
        </FormField>
        {enroll.isError && (
          <Notice theme="danger" message={enroll.error?.response?.data?.message} />
        )}
      </form>
    </FormModal>
  );
}

/** Boshqa guruhga o'tkazish (prod group:transfer) */
export function TransferGroupModal({ student, member, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const transfer = useTransferStudent(student.id);
  const enroll = useEnroll(student.id);
  const [mode, setMode] = useState('transfer');
  const [target, setTarget] = useState(null);
  const [date, setDate] = useState(today);
  const done = useSubmit(mode === 'transfer' ? transfer : enroll, { onDone: onClose });
  const current = (student.groups_data ?? []).filter((m) => !isEnded(m)).map((m) => m.group);

  const submit = (event) => {
    event.preventDefault();
    if (!target || !date) return;
    const iso = toIsoDate(date);
    if (mode === 'transfer') {
      done({
        student: student.id,
        from_group: member.group,
        to_group: target,
        date: iso,
        status: member.status === 'trial' ? 'trial' : 'studying',
      });
    } else {
      done({ student: student.id, group: target, enrolled_date: iso, status: 'trial' });
    }
  };

  return (
    <FormModal
      onClose={onClose}
      size="l"
      title={t('group:transfer.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          disabled={!target}
          loading={transfer.isPending || enroll.isPending}
          submitText={t(
            `group:transfer.actions.${mode === 'transfer' ? 'transfer' : 'addToGroup'}`,
          )}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <dl className="sh-info sh-inset-box px-3.5 py-3">
          <div className="sh-info__row">
            <dt>{t('group:transfer.currentGroup')}</dt>
            <dd>{member.group_name}</dd>
          </div>
          <div className="sh-info__row">
            <dt>{t('group:transfer.balance')}</dt>
            <dd>{formatNumber(member.balance ?? 0)} UZS</dd>
          </div>
        </dl>
        <FormField label={t('group:transfer.transferType')}>
          <div className="grid grid-cols-2 gap-2">
            {['transfer', 'add'].map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={cn(
                  'flex flex-col items-start gap-0.5 rounded-xl border p-3 text-start transition-colors',
                  mode === value
                    ? 'border-brand bg-selection'
                    : 'border-ctl-line bg-ctl hover:border-line-hover',
                )}
              >
                <span className="text-[13px] font-[550]">{t(`group:transfer.types.${value}`)}</span>
                <span className="text-xs text-secondary">
                  {t(`group:transfer.types.${value}Description`)}
                </span>
              </button>
            ))}
          </div>
        </FormField>
        {mode === 'add' && <Notice theme="warning" message={t('group:transfer.copyWarning')} />}
        <FormField label={t('group:transfer.enrolledDate')}>
          <DatePicker value={date} onChange={setDate} />
          <span className="mt-1 text-xs text-secondary">
            {t('group:transfer.enrolledDateDescription')}
          </span>
        </FormField>
        <FormField label={t('group:transfer.groupSelection')}>
          <GroupPicker
            excludeIds={current}
            selected={target ? [target] : []}
            onToggle={(group) => setTarget(group.id)}
          />
        </FormField>
      </form>
    </FormModal>
  );
}

/** Sinovdan yoki muzlatishdan faollashtirish (prod group:detail.students.activate) */
export function ActivateModal({ student, member, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const activate = useActivateInGroup(student.id);
  const [date, setDate] = useState(today);
  const done = useSubmit(activate, { onDone: onClose });
  const preview = useActivatePreview(member.id, date ? toIsoDate(date) : undefined);

  return (
    <FormModal
      onClose={onClose}
      size="s"
      title={t('group:detail.students.activate.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          loading={activate.isPending}
          submitText={t('group:detail.students.activate.confirm')}
        />
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          done({ studentGroupId: member.id, date: date ? toIsoDate(date) : undefined });
        }}
      >
        <p className="m-0 text-[13px] font-[550]">{member.group_name}</p>
        <FormField label={t('group:detail.students.activate.activeFrom')}>
          <DatePicker value={date} onChange={setDate} />
        </FormField>
        <ActivationChargeNote note={preview.data} loading={preview.isFetching} />
      </form>
    </FormModal>
  );
}

/**
 * Muzlatish / chiqarishdagi qo'shimcha qism (prod RemoveFromGroupModal): kelajak sana bo'lsa —
 * rejalashtirilishi haqida, "balansni qayta hisoblash" belgisi va qaytadigan summa,
 * o'chiriladigan davomatlar ogohlantirishi.
 */
function ExitPreview({ member, date, kind, recalculate, onRecalculate }) {
  const { t } = useTranslation(NS);
  const today = toIsoDate(useToday());
  const iso = date ? toIsoDate(date) : today;
  const canRecalculate = member.status !== 'trial';
  const { data, isFetching } = useRecalcPreview(member.id, iso);
  const scope = kind === 'freeze' ? 'freeze' : 'remove';
  const count = data?.attendance_count ?? 0;

  return (
    <>
      {iso > today && (
        <Notice
          theme="info"
          message={t(`scheduledExit.futureHint.${kind === 'freeze' ? 'freeze' : 'leave'}`, {
            date: fmtDate(iso),
          })}
        />
      )}
      {canRecalculate && (
        <Checkbox
          checked={recalculate}
          onChange={onRecalculate}
          className="items-start"
          label={
            <span className="flex flex-col gap-0.5">
              <span className="text-[13px]">{t(`group:detail.students.${scope}.recalculate`)}</span>
              <span className="text-xs text-secondary">
                {t(`group:detail.students.${scope}.recalculateDescription`)}
              </span>
            </span>
          }
        />
      )}
      {canRecalculate && recalculate && data && !isFetching && (
        <Notice
          theme={data.refund > 0 ? 'success' : 'normal'}
          message={
            data.refund > 0
              ? t('translation:studentDetail.recalcRefund', {
                  lessons: data.lessons,
                  amount: formatNumber(data.refund),
                })
              : t('translation:studentDetail.recalcNothing')
          }
        />
      )}
      {count > 0 && (
        <Notice
          theme="warning"
          message={
            kind === 'freeze'
              ? t('group:detail.students.freeze.attendanceDeleteWarning', { count })
              : t('group:detail.students.remove.attendanceDelete', { count, date: fmtDate(iso) })
          }
        />
      )}
    </>
  );
}

/** Muzlatilib chiqqan o'quvchini guruhga qaytarish (prod ReturnToGroupModal) */
export function ReturnModal({ student, member, onClose }) {
  const { t } = useTranslation(['oquv', 'common']);
  const formId = useId();
  const today = useToday();
  const [date, setDate] = useState(today);
  const iso = toIsoDate(date ?? today);
  const preview = useReturnPreview(member.id, iso);
  const back = useReturnToGroup(student.id);
  const done = useSubmit(back, { success: t('returnModal.done'), onDone: onClose });

  return (
    <FormModal
      onClose={onClose}
      title={t('returnModal.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          disabled={preview.isError}
          loading={back.isPending}
          submitText={t('returnModal.submit')}
        />
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          done({ studentGroupId: member.id, date: iso });
        }}
      >
        <p className="m-0 text-[13px] leading-[18px]">
          {t('returnModal.text', { name: student.full_name, group: member.group_name })}
        </p>
        <FormField label={t('returnModal.date')}>
          <DatePicker value={date} onChange={setDate} />
        </FormField>
        {preview.isError && (
          <Notice
            theme="danger"
            message={preview.error?.response?.data?.message ?? t('common:error')}
          />
        )}
        {preview.data?.has_charges && preview.data.preview_message && (
          <Notice
            theme="info"
            message={<span className="whitespace-pre-line">{preview.data.preview_message}</span>}
          />
        )}
      </form>
    </FormModal>
  );
}

/** Guruhda muzlatish (prod group:detail.students.freeze) */
export function FreezeModal({ student, member, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const freeze = useFreezeInGroup(student.id);
  const [date, setDate] = useState(today);
  const [until, setUntil] = useState(null);
  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');
  const [recalculate, setRecalculate] = useState(true);
  const [error, setError] = useState(null);
  const done = useSubmit(freeze, { onDone: onClose });

  const submit = (event) => {
    event.preventDefault();
    if (!reason) {
      setError('group:detail.students.freeze.reasonRequired');
      return;
    }
    done({
      studentGroupId: member.id,
      date: toIsoDate(date ?? today),
      until: until ? toIsoDate(until) : null,
      reason,
      note: note.trim() || null,
      recalculate: member.status !== 'trial' && recalculate,
    });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('group:detail.students.freeze.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          loading={freeze.isPending}
          submitText={t('group:detail.students.freeze.confirm')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <p className="m-0 text-[13px] font-[550]">{member.group_name}</p>
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('group:detail.students.freeze.freezeFrom')}>
            <DatePicker value={date} onChange={setDate} />
          </FormField>
          <FormField label={t('translation:studentDetail.freezeUntil')}>
            <DatePicker value={until} onChange={setUntil} />
          </FormField>
        </div>
        <FormField
          label={t('group:detail.students.freeze.freezeReasonLabel')}
          error={error && t(error)}
        >
          <ReasonSelect
            kind="freeze"
            value={reason}
            onChange={(id) => {
              setReason(id);
              setError(null);
            }}
            invalid={Boolean(error)}
            placeholder={t('group:detail.students.freeze.freezeReasonPlaceholder')}
          />
        </FormField>
        <TextArea
          rows={2}
          value={note}
          placeholder={t('group:detail.students.freeze.commentPlaceholder')}
          onChange={(event) => setNote(event.target.value)}
        />
        <ExitPreview
          member={member}
          date={date}
          kind="freeze"
          recalculate={recalculate}
          onRecalculate={setRecalculate}
        />
      </form>
    </FormModal>
  );
}

/** Guruhdan chiqarish (prod group:detail.students.remove) */
export function RemoveModal({ student, member, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const today = useToday();
  const unenroll = useUnenroll(student.id);
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState(null);
  const [note, setNote] = useState('');
  const [recalculate, setRecalculate] = useState(true);
  const [error, setError] = useState(null);
  const done = useSubmit(unenroll, { onDone: onClose });

  const submit = (event) => {
    event.preventDefault();
    if (!reason) {
      setError('group:detail.students.remove.reasonRequired');
      return;
    }
    done({
      student: student.id,
      group: member.group,
      date: toIsoDate(date ?? today),
      reason,
      note: note.trim() || null,
      recalculate: member.status !== 'trial' && recalculate,
    });
  };

  return (
    <FormModal
      onClose={onClose}
      title={t('group:detail.students.remove.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          danger
          loading={unenroll.isPending}
          submitText={t('group:detail.students.remove.confirm')}
        />
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Notice theme="warning" message={t('group:detail.students.remove.description')} />
        <p className="m-0 text-[13px] font-[550]">{member.group_name}</p>
        <FormField label={t('group:detail.students.remove.leftDate')}>
          <DatePicker value={date} onChange={setDate} />
        </FormField>
        <FormField label={t('groupsHistoryTab.columns.reason')} error={error && t(error)}>
          <ReasonSelect
            kind="leave"
            value={reason}
            onChange={(id) => {
              setReason(id);
              setError(null);
            }}
            invalid={Boolean(error)}
            placeholder={t('group:detail.students.freeze.freezeReasonPlaceholder')}
          />
        </FormField>
        <TextArea
          rows={2}
          value={note}
          placeholder={t('group:detail.students.remove.reasonPlaceholder')}
          onChange={(event) => setNote(event.target.value)}
        />
        <ExitPreview
          member={member}
          date={date}
          kind="leave"
          recalculate={recalculate}
          onRecalculate={setRecalculate}
        />
      </form>
    </FormModal>
  );
}

/** Guruhga qo'shilgan sanani o'zgartirish (prod groupsTab.editEnrolledDate) */
export function EnrolledDateModal({ student, member, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const update = useSetEnrolledDate(student.id);
  const [date, setDate] = useState(parseIsoDate(member.enrolled_date));
  const done = useSubmit(update, { onDone: onClose });

  return (
    <FormModal
      onClose={onClose}
      size="s"
      title={t('groupsTab.editEnrolledDateTitle')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          disabled={!date}
          loading={update.isPending}
          submitText={t('common:save')}
        />
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (date) done({ studentGroupId: member.id, date: toIsoDate(date) });
        }}
      >
        <Notice theme="warning" message={t('groupsTab.editEnrolledDateHint')} />
        <FormField label={t('groupsTab.enrolledDate')}>
          <DatePicker value={date} onChange={setDate} />
        </FormField>
      </form>
    </FormModal>
  );
}

/** O'quvchi keladigan dars kunlari (prod customDays) */
export function CustomDaysModal({ student, member, onClose }) {
  const { t } = useTranslation(NS);
  const formId = useId();
  const dayShort = useDayShort();
  const edit = useEditStudent(student.id);
  const groupDays = member.days ?? [];
  const [days, setDays] = useState(member.custom_days?.length ? member.custom_days : groupDays);
  const done = useSubmit(edit, { onDone: onClose });
  const clearing = days.length === groupDays.length;

  return (
    <FormModal
      onClose={onClose}
      title={t('customDays.title')}
      footer={
        <ModalFooter
          form={formId}
          onCancel={onClose}
          disabled={!days.length}
          loading={edit.isPending}
          submitText={t('customDays.save')}
        />
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          done({
            student_groups_update: [{ id: member.id, custom_days: clearing ? [] : days }],
          });
        }}
      >
        <p className="m-0 text-[13px] leading-[18px] text-secondary">{t('customDays.hint')}</p>
        <div className="flex flex-wrap gap-2">
          {groupDays.map((day) => {
            const on = days.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  setDays((list) =>
                    on ? list.filter((d) => d !== day) : [...list, day].sort((a, b) => a - b),
                  )
                }
                className={cn(
                  'h-9 min-w-12 rounded-xl border px-3 text-[13px] font-[550] transition-colors',
                  on
                    ? 'border-brand bg-selection text-text-brand'
                    : 'border-ctl-line bg-ctl text-secondary hover:border-line-hover',
                )}
              >
                {dayShort(day)}
              </button>
            );
          })}
        </div>
        <Notice
          theme="info"
          message={t(clearing ? 'customDays.willClear' : 'customDays.willLock')}
        />
      </form>
    </FormModal>
  );
}
