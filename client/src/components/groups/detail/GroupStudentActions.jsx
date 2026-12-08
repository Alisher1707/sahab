import { Check, Search, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AddStudentModal } from '@/components/students/addStudent/AddStudentModal';
import {
  ActivateModal,
  FreezeModal,
  RemoveModal,
  ReturnModal,
  TransferGroupModal,
} from '@/components/students/detail/modals/MemberModals';
import { NoteModal } from '@/components/students/detail/modals/MiscModals';
import { PaymentModal } from '@/components/students/detail/modals/FinanceModals';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DatePicker } from '@/components/ui/DatePicker';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Spinner } from '@/components/ui/Spinner';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { useEnrollToGroup } from '@/hooks/useGroupDetail';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import { useStudent, useStudentSearch } from '@/hooks/useStudentDetail';
import { useToday } from '@/hooks/useToday';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

import { fmtDate } from '@/components/students/detail/helpers';

const MEMBER_MODALS = {
  activate: ActivateModal,
  freeze: FreezeModal,
  remove: RemoveModal,
  return: ReturnModal,
  transfer: TransferGroupModal,
};

/**
 * Guruh sahifasidagi o'quvchi amallari: talaba to'liq yuklanib, talaba sahifasidagi oynalar
 * shu guruhdagi a'zolik bilan ochiladi (faollashtirish, muzlatish, chiqarish, o'tkazish ...).
 */
export function StudentActionHost({ action, groupId, onClose }) {
  const { t } = useTranslation(['group', 'common']);
  const today = useToday();
  const { data: student, isLoading } = useStudent(action.student.id);
  const enroll = useEnrollToGroup();

  if (isLoading || !student) {
    return (
      <FormModal onClose={onClose} title="…">
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      </FormModal>
    );
  }
  const member = (student.groups_data ?? []).find((m) => m.group === groupId);

  if (action.type === 'reEnroll') {
    return (
      <ConfirmDialog
        open
        title={t('addStudent.reEnrollTitle')}
        message={[
          student.full_name,
          action.student.left_date &&
            `${t('addStudent.reEnrollLeftDate')}: ${fmtDate(action.student.left_date)}`,
          action.student.transferred_date &&
            `${t('addStudent.reEnrollTransferredDate')}: ${fmtDate(action.student.transferred_date)}`,
        ]
          .filter(Boolean)
          .join(' · ')}
        confirmText={t('addStudent.reEnrollConfirm')}
        loading={enroll.isPending}
        onClose={onClose}
        onConfirm={() =>
          enroll.mutate(
            { studentIds: [student.id], groupIds: [groupId], enrolledDate: toIsoDate(today) },
            {
              onSuccess: () => {
                toast.success(t('common:success'));
                onClose();
              },
              onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
            },
          )
        }
      />
    );
  }
  if (action.type === 'note') return <NoteModal student={student} onClose={onClose} />;
  if (action.type === 'payment') {
    return <PaymentModal student={student} defaultGroupId={groupId} onClose={onClose} />;
  }
  const Modal = MEMBER_MODALS[action.type];
  if (!Modal || !member) return null;
  return <Modal student={student} member={member} onClose={onClose} />;
}

/** "Guruhga talaba qo'shish" (prod GroupAddStudent): mavjud talabalarni qidirib qo'shish */
export function AddStudentToGroupModal({ group, onClose }) {
  const { t } = useTranslation(['group', 'common', 'student']);
  const today = useToday();
  const [search, setSearch] = useState('');
  const debounced = useDebouncedValue(search);
  const { data: results = [], isFetching } = useStudentSearch(debounced, true);
  const [selected, setSelected] = useState([]);
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState('trial');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const enroll = useEnrollToGroup();

  const inGroup = (student) =>
    (student.groups_data ?? []).some(
      (m) => m.group === group.id && ['trial', 'studying', 'frozen'].includes(m.status),
    );
  const toggle = (student) =>
    setSelected((list) =>
      list.some((s) => s.id === student.id)
        ? list.filter((s) => s.id !== student.id)
        : [...list, student],
    );

  const submit = () => {
    if (!date) {
      setError(t('addStudent.enrolledDateRequired'));
      return;
    }
    enroll.mutate(
      {
        studentIds: selected.map((s) => s.id),
        groupIds: [group.id],
        enrolledDate: toIsoDate(date),
        status,
      },
      {
        onSuccess: (data) => {
          toast.success(data?.message ?? t('common:success'));
          onClose();
        },
        onError: (err) => toast.error(getErrorMessage(err, t('common:error'))),
      },
    );
  };

  if (creating) return <AddStudentModal open onClose={onClose} />;

  return (
    <FormModal
      onClose={onClose}
      size="l"
      title={t('addStudent.title')}
      footer={
        <div className="flex items-center gap-3">
          <span className="flex-1 text-xs text-secondary">
            {t('addStudent.studentsSelected', { count: selected.length })}
          </span>
          <Button size="l" onClick={onClose}>
            {t('common:cancel')}
          </Button>
          <Button
            variant="action"
            size="l"
            disabled={!selected.length}
            loading={enroll.isPending}
            onClick={submit}
          >
            {t('addStudent.addToGroup')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label={t('addStudent.enrolledDate')} error={error}>
            <DatePicker
              value={date}
              onChange={(value) => {
                setDate(value);
                setError(null);
              }}
              invalid={Boolean(error)}
            />
          </FormField>
          <FormField label={t('student:groupsTab.status')}>
            <SegmentedControl
              value={status}
              onChange={setStatus}
              className="w-fit"
              options={[
                { value: 'trial', label: t('student:groupsTab.statuses.trial') },
                { value: 'studying', label: t('student:groupsTab.statuses.studying') },
              ]}
            />
          </FormField>
        </div>
        <TextInput
          size="l"
          autoFocus
          value={search}
          startIcon={<Search size={15} />}
          placeholder={t('addStudent.searchPlaceholder')}
          onChange={(event) => setSearch(event.target.value)}
        />
        <ul className="m-0 flex max-h-80 thin-scrollbar flex-col gap-1.5 overflow-auto p-0">
          {isFetching && !results.length && (
            <li className="flex justify-center py-4">
              <Spinner />
            </li>
          )}
          {!isFetching && results.length === 0 && (
            <li className="flex flex-col items-center gap-2 py-4 text-[13px] text-secondary">
              {t('addStudent.studentNotFound', { query: debounced })}
            </li>
          )}
          {results.map((student) => {
            const already = inGroup(student);
            const on = selected.some((s) => s.id === student.id);
            return (
              <li key={student.id}>
                <button
                  type="button"
                  disabled={already}
                  aria-pressed={on}
                  onClick={() => toggle(student)}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition-colors',
                    on
                      ? 'border-brand bg-selection'
                      : 'border-ctl-line bg-ctl hover:border-line-hover',
                    already && 'cursor-default opacity-50',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-4 shrink-0 items-center justify-center rounded border',
                      on ? 'border-brand bg-brand text-white' : 'border-ctl-line',
                    )}
                  >
                    {on && <Check size={11} strokeWidth={3} />}
                  </span>
                  <Avatar name={student.full_name} src={student.photo} size="s" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-[550]">
                      {student.full_name}
                    </span>
                    <span className="block truncate text-xs text-secondary">
                      {formatPhone(student.phone_number)}
                    </span>
                  </span>
                  {student.balance < 0 && (
                    <span className="shrink-0 text-xs text-text-danger">
                      {t('addStudent.debtor')}: {formatNumber(student.balance)}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <Button size="l" className="w-fit" onClick={() => setCreating(true)}>
          <UserPlus size={16} />
          {t('addStudent.createNewStudentButton')}
        </Button>
      </div>
    </FormModal>
  );
}
