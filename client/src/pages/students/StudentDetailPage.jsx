import {
  ArrowLeftRight,
  ArrowRightLeft,
  HandCoins,
  MessageSquare,
  RotateCcw,
  ScrollText,
  Undo2,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { AddStudentModal } from '@/components/students/addStudent/AddStudentModal';
import { DetailHeader } from '@/components/students/detail/DetailHeader';
import { DetailSidebar } from '@/components/students/detail/DetailSidebar';
import { DetailStats } from '@/components/students/detail/DetailStats';
import { hasOnlyEndedGroups } from '@/components/students/detail/helpers';
import { DiscountModal } from '@/components/students/detail/modals/DiscountModal';
import {
  DebtModal,
  DeductionModal,
  PaymentModal,
  RefundModal,
  TransferToGroupModal,
  TransferToStudentModal,
} from '@/components/students/detail/modals/FinanceModals';
import {
  ActivateModal,
  AddToGroupModal,
  CustomDaysModal,
  EnrolledDateModal,
  FreezeModal,
  RemoveModal,
  ReturnModal,
  TransferGroupModal,
} from '@/components/students/detail/modals/MemberModals';
import {
  ArchiveModal,
  NoteModal,
  SendSmsModal,
} from '@/components/students/detail/modals/MiscModals';
import { GroupsTab } from '@/components/students/detail/tabs/GroupsTab';
import { LtvTab } from '@/components/students/detail/tabs/LtvTab';
import {
  CallsTab,
  HistoryTab,
  NotesTab,
  SmsTab,
} from '@/components/students/detail/tabs/OtherTabs';
import { SidebarTasks, TasksTab } from '@/components/students/detail/tabs/StudentTasks';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { PageLoader } from '@/components/ui/PageLoader';
import { Tabs } from '@/components/ui/Tabs';
import { branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useRestoreStudent, useStudent, useStudentNotes } from '@/hooks/useStudentDetail';
import { cn } from '@/utils/cn';

const NAMESPACES = ['student', 'common', 'group', 'oquv'];
/** Tab qiymati (URL ?tab=) → sarlavha kaliti; prod'dagi tartib va qiymatlar */
const TABS = {
  groups: 'detailContent.tabs.groups',
  notes: 'detailContent.tabs.notes',
  tasks: 'detailContent.tabs.tasks',
  sms: 'detailContent.tabs.smsHistory',
  history: 'detailContent.tabs.activityHistory',
  calls: 'detailContent.tabs.calls',
  ltv: 'oquv:student.tab',
};

/** Modal turi → komponent (hammasi { student, onClose, ...props } oladi) */
const MODALS = {
  payment: PaymentModal,
  refund: RefundModal,
  debt: DebtModal,
  deduction: DeductionModal,
  transferToGroup: TransferToGroupModal,
  transferToStudent: TransferToStudentModal,
  discount: DiscountModal,
  addToGroup: AddToGroupModal,
  activate: ActivateModal,
  freeze: FreezeModal,
  return: ReturnModal,
  remove: RemoveModal,
  transfer: TransferGroupModal,
  enrolledDate: EnrolledDateModal,
  customDays: CustomDaysModal,
  note: NoteModal,
  sms: SendSmsModal,
};

/** Talaba sahifasi (prod `/:branchId/students/:studentId`) */
export default function StudentDetailPage() {
  const { t } = useTranslation(NAMESPACES);
  const { studentId } = useParams();
  const branchId = useBranchId();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { data: student, isLoading, isError } = useStudent(studentId);
  const { data: notes = [] } = useStudentNotes(studentId);
  const restore = useRestoreStudent(studentId);
  const [modal, setModal] = useState(null);

  const tab = TABS[params.get('tab')] ? params.get('tab') : 'groups';
  const open = (type, props = {}) => setModal({ type, props });
  const close = () => setModal(null);

  if (isLoading) return <PageLoader />;
  if (isError || !student) {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <Notice theme="warning" message={t('detail.notFound')} />
        <Button onClick={() => navigate(branchPath(branchId, 'students'))}>
          {t('common:back')}
        </Button>
      </div>
    );
  }

  const financeItems = [
    { key: 'refund', label: t('detailHeader.returnPayment'), icon: Undo2, theme: 'danger' },
    { key: 'deduction', label: t('detailHeader.deduction'), icon: HandCoins, theme: 'warning' },
    { key: 'debt', label: t('detailHeader.addDebt'), icon: ScrollText, theme: 'danger' },
    { key: 'transferToGroup', label: t('detailHeader.transferToGroup'), icon: ArrowRightLeft },
    { key: 'transferToStudent', label: t('detailHeader.transferToStudent'), icon: ArrowLeftRight },
  ].map((item) => ({ ...item, onSelect: () => open(item.key) }));

  const counters = {
    groups: (student.groups_data ?? []).length || undefined,
    notes: notes.length || undefined,
  };

  const ActiveModal = modal && MODALS[modal.type];

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-4 p-4 md:p-6',
        hasOnlyEndedGroups(student) && 'sh-student-ended',
      )}
    >
      <DetailHeader
        student={student}
        financeItems={financeItems}
        onDiscount={() => open('discount')}
        onEdit={() => open('edit')}
        onPayment={() => open('payment')}
        onDelete={() => open('archive')}
      />

      {student.is_archived && (
        <Notice
          theme="warning"
          message={t('detail.archived')}
          actions={
            <Button size="m" loading={restore.isPending} onClick={() => restore.mutate()}>
              <RotateCcw size={14} aria-hidden="true" />
              {t('common:archive.restore')}
            </Button>
          }
        />
      )}

      <DetailStats
        student={student}
        financeItems={financeItems}
        onPayment={() => open('payment')}
      />

      <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <DetailSidebar student={student} onAddNote={() => open('note')} />
          <SidebarTasks student={student} />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={tab}
              onChange={(value) =>
                setParams(
                  (prev) => {
                    const next = new URLSearchParams(prev);
                    if (value === 'groups') next.delete('tab');
                    else next.set('tab', value);
                    return next;
                  },
                  { replace: true },
                )
              }
              items={Object.entries(TABS).map(([value, label]) => ({
                value,
                label: t(label),
                counter: counters[value],
              }))}
              className="flex-1"
            />
            <Button size="m" onClick={() => open('sms')}>
              <MessageSquare size={14} aria-hidden="true" />
              {t('detailHeader.sms')}
            </Button>
          </div>

          {tab === 'groups' && (
            <GroupsTab
              student={student}
              onAction={(type, member) => open(type, { member })}
              onAddToGroup={() => open('addToGroup')}
              onEditPayment={(payment) => open('payment', { payment })}
            />
          )}
          {tab === 'notes' && (
            <NotesTab
              student={student}
              onAdd={() => open('note')}
              onEdit={(note) => open('note', { note })}
            />
          )}
          {tab === 'tasks' && <TasksTab student={student} />}
          {tab === 'sms' && <SmsTab student={student} onSend={() => open('sms')} />}
          {tab === 'history' && <HistoryTab student={student} />}
          {tab === 'calls' && <CallsTab student={student} />}
          {tab === 'ltv' && (
            <section className="sh-card p-4 md:p-6">
              <LtvTab student={student} />
            </section>
          )}
        </div>
      </div>

      {ActiveModal && <ActiveModal student={student} onClose={close} {...modal.props} />}
      {modal?.type === 'edit' && <AddStudentModal open student={student} onClose={close} />}
      {modal?.type === 'archive' && (
        <ArchiveModal
          student={student}
          onClose={close}
          onDone={() => navigate(branchPath(branchId, 'students'))}
        />
      )}
    </div>
  );
}
