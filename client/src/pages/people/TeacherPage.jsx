import {
  BookOpen,
  CalendarDays,
  CircleCheck,
  Clock,
  Folder,
  GraduationCap,
  MapPin,
  Pencil,
  Phone,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { EmptyText, InfoCard, InfoRow, MonthAttendance } from '@/components/people/ProfileParts';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Label } from '@/components/ui/Label';
import { Notice } from '@/components/ui/Notice';
import { PageLoader } from '@/components/ui/PageLoader';
import { PhoneInput } from '@/components/ui/PhoneInput';
import { Select } from '@/components/ui/Select';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { Tabs } from '@/components/ui/Tabs';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranches } from '@/hooks/useAccount';
import { useBranchId } from '@/hooks/useBranchId';
import { usePeopleMutation, useTeacherProfile } from '@/hooks/usePeople';
import { peopleService } from '@/services/people.service';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

const GROUP_STATUS_THEME = { active: 'success', inactive: 'normal', frozen: 'info' };

function TeacherGroupCard({ group }) {
  const { t } = useTranslation(['teacher', 'group', 'translation']);
  const branchId = useBranchId();
  return (
    <Link
      to={branchPath(branchId, `${BRANCH_PAGES.groups}/${group.id}`)}
      className="flex flex-col gap-2 rounded-2xl border border-line bg-inset p-4 transition-colors hover:border-line-hover"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[15px] font-semibold">{group.name}</span>
          <Label theme={GROUP_STATUS_THEME[group.status] ?? 'normal'} size="xs" dot>
            {t(`group:list.status.${group.status}`)}
          </Label>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-[12px] text-secondary">
          <Users size={13} aria-hidden="true" />
          <b className="text-primary">{group.students}</b> {t('detail.groups.students')}
        </span>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-secondary">
        {group.course && (
          <span className="inline-flex items-center gap-1.5">
            <BookOpen size={13} aria-hidden="true" />
            {group.course}
          </span>
        )}
        {(group.days_display?.length > 0 || group.start_time) && (
          <span className="inline-flex items-center gap-1.5">
            <Clock size={13} aria-hidden="true" />
            {[group.days_display?.join(', '), group.start_time].filter(Boolean).join(' · ')}
          </span>
        )}
        {group.room && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={13} aria-hidden="true" />
            {group.room}
          </span>
        )}
      </div>
      {group.role === 'second' && (
        <span className="text-[12px] text-secondary">
          {t('translation:peopleProfile.secondTeacher')}
        </span>
      )}
    </Link>
  );
}

function EditTeacherModal({ teacher, onClose }) {
  const { t } = useTranslation(['teacher', 'common']);
  const { data: branches = [] } = useBranches();
  const [form, setForm] = useState({
    full_name: teacher.full_name,
    phone_number: teacher.phone ?? '',
    branch: teacher.branch?.id ?? null,
  });
  const save = usePeopleMutation(
    (payload) => peopleService.updateTeacher(teacher.id, payload),
    [['teacher', teacher.id]],
  );
  const submit = (event) => {
    event.preventDefault();
    save.mutate(
      { ...form, phone_number: form.phone_number.length > 4 ? form.phone_number : null },
      {
        onSuccess: ({ data }) => {
          toast.success(data.message);
          onClose();
        },
        onError: (error) => toast.error(error?.response?.data?.message ?? error.message),
      },
    );
  };
  const set = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <FormModal
      title={t('detail.header.editTeacher')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>{t('common:cancel')}</Button>
          <Button
            variant="action"
            type="submit"
            form="teacher-edit"
            loading={save.isPending}
            disabled={!form.full_name.trim()}
          >
            {t('common:save')}
          </Button>
        </div>
      }
    >
      <form id="teacher-edit" onSubmit={submit} className="flex flex-col gap-4">
        <FormField label={t('list.columns.fullName')} htmlFor="teacher-name">
          <TextInput
            id="teacher-name"
            size="l"
            value={form.full_name}
            onChange={(event) => set('full_name')(event.target.value)}
          />
        </FormField>
        <FormField label={t('detail.sidebar.phone')}>
          <PhoneInput size="l" value={form.phone_number} onChange={set('phone_number')} />
        </FormField>
        <FormField label={t('detail.sidebar.branch')}>
          <Select
            value={form.branch}
            onChange={set('branch')}
            options={branches.map((b) => ({ value: b.id, label: b.name }))}
          />
        </FormField>
      </form>
    </FormModal>
  );
}

/** Ustoz sahifasi (prod `/teacher/:id`): sarlavha, ko'rsatkichlar, ma'lumot va guruhlar */
export default function TeacherPage() {
  const { t } = useTranslation(['teacher', 'davomat', 'common', 'translation']);
  const { teacherId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(false);
  const { data: teacher, isLoading, isError } = useTeacherProfile(teacherId);
  const tab = params.get('tab') ?? 'groups';

  if (isLoading) return <PageLoader />;
  if (isError || !teacher) {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <Notice theme="warning" message={t('translation:peopleProfile.notFound')} />
        <Button onClick={() => navigate(-1)}>{t('common:back')}</Button>
      </div>
    );
  }

  const phone = teacher.phone ? formatPhone(teacher.phone) : null;
  const tabs = [
    { value: 'groups', label: t('detail.tabs.groups'), counter: teacher.groups.length },
    { value: 'history', label: t('detail.tabs.history') },
    { value: 'attendance', label: t('davomat:title') },
  ];

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-4 p-4 md:p-6">
      <PageHead
        onBack={() => navigate(-1)}
        backLabel={t('common:back')}
        avatar={<Avatar name={teacher.full_name} size="l" className="size-11" />}
        title={teacher.full_name}
        tags={
          <Label theme="info" size="s" dot>
            {t('detail.sidebar.teacher')}
          </Label>
        }
        subtitle={
          <>
            {phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone size={13} aria-hidden="true" />
                {phone}
              </span>
            )}
            {phone && teacher.branch && <span>·</span>}
            {teacher.branch && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={13} aria-hidden="true" />
                {teacher.branch.name}
              </span>
            )}
          </>
        }
        actions={
          <Button onClick={() => setEditing(true)}>
            <Pencil size={14} />
            {t('detail.header.editTeacher')}
          </Button>
        }
      />

      <StatGrid>
        <StatCard
          icon={Folder}
          label={t('detail.sidebar.totalGroups')}
          value={teacher.stats.groups_total}
        />
        <StatCard
          icon={CircleCheck}
          tone="positive"
          label={t('detail.sidebar.activeGroups')}
          value={teacher.stats.groups_active}
        />
        <StatCard
          icon={GraduationCap}
          tone="utility"
          label={t('detail.sidebar.students')}
          value={formatNumber(teacher.stats.students)}
        />
        <StatCard
          icon={CalendarDays}
          tone="warning"
          label={t('detail.sidebar.lessons')}
          value={formatNumber(teacher.stats.lessons)}
        />
      </StatGrid>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <InfoCard title={t('detail.sidebar.info')}>
          <InfoRow label={t('detail.sidebar.phone')}>{phone ?? '—'}</InfoRow>
          <InfoRow label={t('detail.sidebar.branch')}>{teacher.branch?.name ?? '—'}</InfoRow>
          <InfoRow label={t('list.columns.contract')}>
            <Label theme="normal" size="xs" dot>
              {t('list.contract.no')}
            </Label>
          </InfoRow>
          <div className="mt-2 flex flex-col gap-1 border-t border-line pt-3">
            <span className="text-[13px] font-semibold">{t('detail.metadata.title')}</span>
            <span className="text-[13px] text-secondary">{t('detail.metadata.empty')}</span>
          </div>
        </InfoCard>

        <section className="sh-card min-w-0">
          <div className="sh-card__tabs overflow-x-auto pt-4">
            <Tabs
              value={tab}
              onChange={(value) =>
                setParams(value === 'groups' ? {} : { tab: value }, { replace: true })
              }
              items={tabs}
            />
          </div>
          <div className="sh-card__body pt-3">
            {tab === 'groups' &&
              (teacher.groups.length ? (
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                  {teacher.groups.map((group) => (
                    <TeacherGroupCard key={group.id} group={group} />
                  ))}
                </div>
              ) : (
                <EmptyText>{t('translation:peopleProfile.noGroups')}</EmptyText>
              ))}
            {tab === 'history' && <EmptyText>{t('detail.history.noHistory')}</EmptyText>}
            {tab === 'attendance' && <MonthAttendance personKey={`t.${teacher.id}`} />}
          </div>
        </section>
      </div>

      {editing && <EditTeacherModal teacher={teacher} onClose={() => setEditing(false)} />}
    </div>
  );
}
