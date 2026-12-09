import { CircleCheck, Calculator, MapPin, Pencil, Percent, Phone, Wallet } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { EmptyText, InfoCard, InfoRow, MonthAttendance } from '@/components/people/ProfileParts';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { FormModal } from '@/components/ui/FormModal';
import { Label } from '@/components/ui/Label';
import { Notice } from '@/components/ui/Notice';
import { PageLoader } from '@/components/ui/PageLoader';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { Tabs } from '@/components/ui/Tabs';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { usePeopleMutation, useStaffProfile } from '@/hooks/usePeople';
import { peopleService } from '@/services/people.service';
import { formatPhone } from '@/utils/phone';

const DEPARTMENT_THEME = { leadership: 'utility', sales: 'warning', branch: 'normal' };

function EditStaffModal({ staff, onClose }) {
  const { t } = useTranslation(['common', 'translation']);
  const [form, setForm] = useState({
    first_name: staff.first_name ?? '',
    last_name: staff.last_name ?? '',
  });
  const save = usePeopleMutation(
    (payload) => peopleService.updateStaff(staff.id, payload),
    [['staff', staff.id]],
  );
  const submit = (event) => {
    event.preventDefault();
    save.mutate(form, {
      onSuccess: ({ data }) => {
        toast.success(data.message);
        onClose();
      },
      onError: (error) => toast.error(error?.response?.data?.message ?? error.message),
    });
  };
  const field = (key, id) => (
    <FormField
      label={t(`translation:peopleProfile.${key === 'first_name' ? 'firstName' : 'lastName'}`)}
      htmlFor={id}
    >
      <TextInput
        id={id}
        size="l"
        value={form[key]}
        onChange={(event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))}
      />
    </FormField>
  );

  return (
    <FormModal
      title={t('staff.editStaff')}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button onClick={onClose}>{t('cancel')}</Button>
          <Button
            variant="action"
            type="submit"
            form="staff-edit"
            loading={save.isPending}
            disabled={!form.first_name.trim()}
          >
            {t('save')}
          </Button>
        </div>
      }
    >
      <form id="staff-edit" onSubmit={submit} className="flex flex-col gap-4">
        {field('first_name', 'staff-first-name')}
        {field('last_name', 'staff-last-name')}
      </form>
    </FormModal>
  );
}

/** Xodim sahifasi (prod `/staff/:id`): rol, bo'lim, filiallar, oylik va davomat */
export default function StaffPage() {
  const { t } = useTranslation(['common', 'davomat', 'translation']);
  const { staffId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(false);
  const { data: staff, isLoading, isError } = useStaffProfile(staffId);
  const tab = params.get('tab') ?? 'salary';

  if (isLoading) return <PageLoader />;
  if (isError || !staff) {
    return (
      <div className="flex flex-col items-start gap-3 p-6">
        <Notice theme="warning" message={t('translation:peopleProfile.notFound')} />
        <Button onClick={() => navigate(-1)}>{t('back')}</Button>
      </div>
    );
  }

  const phone = staff.phone ? formatPhone(staff.phone) : null;
  const role = t(`translation:davomatPage.roles.${staff.role}`, { defaultValue: staff.role });
  const department = t(`staff.types.${staff.department}`);
  const salary = 'finance.staffSalary';
  const box = 'flex flex-col gap-1 rounded-2xl border border-line bg-inset p-4';

  return (
    <div className="flex min-h-full min-w-0 flex-col gap-4 p-4 md:p-6">
      <PageHead
        onBack={() => navigate(-1)}
        backLabel={t('back')}
        avatar={<Avatar name={staff.full_name} size="l" className="size-11" />}
        title={staff.full_name}
        tags={
          <>
            <Label theme="info" size="s" dot>
              {role}
            </Label>
            <Label theme={DEPARTMENT_THEME[staff.department] ?? 'normal'} size="s" dot>
              {department}
            </Label>
          </>
        }
        subtitle={
          <>
            {phone && (
              <span className="inline-flex items-center gap-1.5">
                <Phone size={13} aria-hidden="true" />
                {phone}
              </span>
            )}
            {phone && staff.branches.length > 0 && <span>·</span>}
            {staff.branches.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={13} aria-hidden="true" />
                {staff.branches.map((b) => b.name).join(', ')}
              </span>
            )}
          </>
        }
        actions={
          <Button onClick={() => setEditing(true)}>
            <Pencil size={14} />
            {t('staff.actions.edit')}
          </Button>
        }
      />

      {/* Oylik kelishuvlari hali yo'q — hisob 0 (prod ham kelishuvsiz xodimga 0 ko'rsatadi) */}
      <StatGrid>
        <StatCard
          icon={Calculator}
          label={t(`${salary}.totals.calculated`)}
          value="0"
          unit="UZS"
          footer={t(`${salary}.estimatedHint`)}
        />
        <StatCard
          icon={Percent}
          tone="warning"
          label={t(`${salary}.totals.adjustments`)}
          value="+0 / −0"
        />
        <StatCard
          icon={Wallet}
          tone="utility"
          label={t(`${salary}.totals.paid`)}
          value="0"
          unit="UZS"
        />
        <StatCard
          icon={CircleCheck}
          tone="positive"
          colorValue
          label={t(`${salary}.totals.remaining`)}
          value="0"
          unit="UZS"
        />
      </StatGrid>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <InfoCard title={t('staff.sections.info')}>
          <InfoRow label={t('staff.fields.phone')}>{phone ?? '—'}</InfoRow>
          <InfoRow label={t('staff.fields.role')}>{role}</InfoRow>
          <InfoRow label={t('staff.fields.staffType')}>{department}</InfoRow>
          <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3">
            <span className="text-[13px] font-semibold">{t('staff.fields.branches')}</span>
            <div className="flex flex-wrap gap-1.5">
              {staff.branches.map((branch) => (
                <Label key={branch.id} theme="normal" size="xs" dot>
                  {branch.name}
                </Label>
              ))}
            </div>
          </div>
        </InfoCard>

        <section className="sh-card min-w-0">
          <div className="sh-card__tabs overflow-x-auto pt-4">
            <Tabs
              value={tab}
              onChange={(value) =>
                setParams(value === 'salary' ? {} : { tab: value }, { replace: true })
              }
              items={[
                { value: 'salary', label: t('staff.tabs.salary') },
                { value: 'attendance', label: t('davomat:title') },
              ]}
            />
          </div>
          <div className="sh-card__body pt-3">
            {tab === 'salary' && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className={box}>
                    <span className="text-[14px] font-semibold">
                      {t(`${salary}.detail.contracts`)}
                    </span>
                    <span className="text-[13px] text-secondary">
                      {t(`${salary}.form.noContracts`)}
                    </span>
                  </div>
                  <div className={box}>
                    <span className="text-[14px] font-semibold">
                      {t(`${salary}.detail.payouts`)}
                    </span>
                    <span className="text-[13px] text-secondary">
                      {t(`${salary}.detail.noPayouts`)}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-[14px] font-semibold">{t(`${salary}.detail.history`)}</span>
                  <EmptyText>{t(`${salary}.detail.noHistory`)}</EmptyText>
                </div>
              </div>
            )}
            {tab === 'attendance' && <MonthAttendance personKey={`u.${staff.id}`} />}
          </div>
        </section>
      </div>

      {editing && <EditStaffModal staff={staff} onClose={() => setEditing(false)} />}
    </div>
  );
}
