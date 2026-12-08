import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { EditGroupModal } from '@/components/groups/GroupFormModal';
import { AttendanceJournal } from '@/components/groups/detail/AttendanceJournal';
import { GroupDiscountsTab } from '@/components/groups/detail/GroupDiscountsTab';
import { GroupExamsTab } from '@/components/groups/detail/GroupExamsTab';
import { GroupHeader } from '@/components/groups/detail/GroupHeader';
import { GroupSidebar } from '@/components/groups/detail/GroupSidebar';
import {
  AddStudentToGroupModal,
  StudentActionHost,
} from '@/components/groups/detail/GroupStudentActions';
import { GroupHistoryTab, GroupNotesTab } from '@/components/groups/detail/GroupTabs';
import { SendSmsModal } from '@/components/students/detail/modals/MiscModals';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Notice } from '@/components/ui/Notice';
import { PageLoader } from '@/components/ui/PageLoader';
import { Tabs } from '@/components/ui/Tabs';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useArchiveGroup, useGroup, useGroupStudents } from '@/hooks/useGroupDetail';
import { getErrorMessage } from '@/services/api';

/** Tab qiymati (URL ?tab=) → sarlavha kaliti (prod tartibi) */
const TABS = {
  attendance: 'detail.tabs.attendance',
  discounts: 'detail.tabs.discounts',
  exams: 'detail.tabs.exams',
  notes: 'detail.tabs.notes',
  history: 'detail.tabs.history',
};

const ALERTS = {
  transferred: ['danger', 'detail.transferredAlert'],
  archived: ['danger', 'detail.archivedAlert'],
  finished: ['success', 'detail.finishedAlert'],
};

/** Guruh sahifasi (prod `/:branchId/groups/:groupId`) */
export default function GroupDetailPage() {
  const { t } = useTranslation(['group', 'common']);
  const { groupId } = useParams();
  const branchId = useBranchId();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const ordering = params.get('std_ord') ?? '';
  const showAll = params.get('std_all') === 'true';
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'attendance';
  const { data: group, isLoading, isError } = useGroup(groupId);
  const { data: studentsData, isLoading: studentsLoading } = useGroupStudents(groupId, {
    ordering,
    showAll,
  });
  const archive = useArchiveGroup();
  const [modal, setModal] = useState(null);

  const setParam = (key, value, fallback) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (!value || value === fallback) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  if (isLoading) return <PageLoader />;
  if (isError || !group) {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <Notice theme="warning" message="Group not found" />
        <Button onClick={() => navigate(branchPath(branchId, BRANCH_PAGES.groups))}>
          {t('common:back')}
        </Button>
      </div>
    );
  }

  const students = studentsData?.students ?? [];
  const activeIds = students
    .filter((s) => ['trial', 'studying'].includes(s.status) && !s.is_archived)
    .map((s) => s.id);
  const alert = ALERTS[group.status];
  const close = () => setModal(null);

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-4 p-4 md:p-6">
      <GroupHeader
        group={group}
        studentsCount={activeIds.length}
        onAddStudent={() => setModal({ type: 'addStudent' })}
        onSms={() => setModal({ type: 'sms' })}
        onEdit={() => setModal({ type: 'edit' })}
        onArchive={() => setModal({ type: 'archive' })}
      />
      {alert && <Notice theme={alert[0]} title={t(alert[1])} />}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="min-w-0">
          <GroupSidebar
            group={group}
            students={students}
            isLoading={studentsLoading}
            ordering={ordering}
            onOrderingChange={(value) => setParam('std_ord', value, '')}
            showAll={showAll}
            onShowAllChange={(value) => setParam('std_all', value ? 'true' : '', '')}
            onAction={(type, student) => setModal({ type: 'student', action: { type, student } })}
          />
        </div>
        <section className="sh-card min-w-0">
          <div className="sh-card__tabs overflow-x-auto pt-4">
            <Tabs
              value={tab}
              onChange={(value) => setParam('tab', value, 'attendance')}
              items={Object.entries(TABS).map(([value, label]) => ({ value, label: t(label) }))}
            />
          </div>
          <div className="sh-card__body pt-3">
            {tab === 'attendance' && (
              <AttendanceJournal group={group} ordering={ordering} showAll={showAll} />
            )}
            {tab === 'discounts' && <GroupDiscountsTab group={group} />}
            {tab === 'exams' && <GroupExamsTab groupId={group.id} />}
            {tab === 'notes' && <GroupNotesTab groupId={group.id} />}
            {tab === 'history' && <GroupHistoryTab groupId={group.id} />}
          </div>
        </section>
      </div>

      {modal?.type === 'edit' && <EditGroupModal groupId={group.id} onClose={close} />}
      {modal?.type === 'addStudent' && <AddStudentToGroupModal group={group} onClose={close} />}
      {modal?.type === 'sms' && <SendSmsModal studentIds={activeIds} onClose={close} />}
      {modal?.type === 'student' && (
        <StudentActionHost action={modal.action} groupId={group.id} onClose={close} />
      )}
      <ConfirmDialog
        open={modal?.type === 'archive'}
        danger
        title={group.name}
        message={t('modify.actions.deleteConfirmation')}
        confirmText={t('detail.header.delete')}
        loading={archive.isPending}
        onClose={close}
        onConfirm={() =>
          archive.mutate(group.id, {
            onSuccess: () => {
              toast.success(t('common:success'));
              navigate(branchPath(branchId, BRANCH_PAGES.groups));
            },
            onError: (error) => toast.error(getErrorMessage(error, t('common:error'))),
          })
        }
      />
    </div>
  );
}
