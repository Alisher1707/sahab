import {
  ArrowRightLeft,
  CalendarDays,
  LogOut,
  Pencil,
  Play,
  Plus,
  Snowflake,
  UsersRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Label } from '@/components/ui/Label';
import { SectionCard } from '@/components/ui/SectionCard';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';
import { useCancelScheduledExit } from '@/hooks/useStudentDetail';

import { fmtDate, fmtDateTime, isEnded, isFrozenExit, MEMBER_THEME, signedMoney } from '../helpers';
import { useDayShort, useSubmit } from '../hooks';
import { AttendanceStrip } from './AttendanceStrip';
import { PaymentsHistory } from './PaymentsHistory';
import { UngroupedPaymentsAlert } from './UngroupedPayments';

const NS = ['student', 'common', 'group'];

function Row({ label, children }) {
  return (
    <div className="sh-info__row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * Rejalashtirilgan muzlatish / chiqish belgisi (prod bn): sana, sabab, muallif — ustida;
 * x tugmasi rejani bekor qiladi.
 */
function ScheduledExitBadge({ studentId, plan }) {
  const { t } = useTranslation(NS);
  const [confirm, setConfirm] = useState(false);
  const cancel = useCancelScheduledExit(studentId);
  const submit = useSubmit(cancel, { onDone: () => setConfirm(false) });
  if (!plan) return null;
  const kind = plan.kind === 'freeze' ? 'freeze' : 'leave';
  const date = fmtDate(plan.date);
  const hint = [
    t(`scheduledExit.hint.${kind}`, { date }),
    plan.reason && t('scheduledExit.reason', { reason: plan.reason }),
    plan.come_back_date && t('scheduledExit.comeBack', { date: fmtDate(plan.come_back_date) }),
    plan.note,
    plan.author_name &&
      t('scheduledExit.author', { name: plan.author_name, at: fmtDateTime(plan.created_at) }),
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <>
      <Label theme={kind === 'freeze' ? 'info' : 'danger'} size="s" title={hint} className="gap-1">
        {t(`scheduledExit.badge.${kind}`, { date })}
        <button
          type="button"
          onClick={() => setConfirm(true)}
          aria-label={t('scheduledExit.cancelTitle')}
          title={t('scheduledExit.cancelTitle')}
          className="-me-1 flex size-4 cursor-pointer items-center justify-center rounded-full opacity-70 hover:opacity-100"
        >
          <X size={11} />
        </button>
      </Label>
      <ConfirmDialog
        open={confirm}
        title={t('scheduledExit.cancelTitle')}
        message={t(`scheduledExit.cancelConfirm.${kind}`, { date })}
        confirmText={t('scheduledExit.cancelYes')}
        cancelText={t('scheduledExit.cancelNo')}
        loading={cancel.isPending}
        onConfirm={() => submit(plan.id)}
        onClose={() => setConfirm(false)}
      />
    </>
  );
}

/** Bitta guruh kartasi (prod sh-gc): ma'lumotlar va holatga qarab amallar */
function GroupCard({ studentId, member, onAction }) {
  const { t } = useTranslation(NS);
  const dayShort = useDayShort();
  const status = isFrozenExit(member) ? 'frozen' : member.status;
  const ended = isEnded(member) && !isFrozenExit(member);
  const balance = member.balance ?? 0;
  const discount = member.discount;
  const days = member.custom_days?.length ? member.custom_days : (member.days ?? []);
  const time =
    member.start_time && `${member.start_time.slice(0, 5)}–${member.end_time?.slice(0, 5) ?? ''}`;

  const actions = [];
  if (member.status === 'trial') {
    actions.push({
      key: 'activate',
      icon: Play,
      label: t('group:detail.students.actions.activate'),
    });
  }
  if (member.status === 'frozen' || isFrozenExit(member)) {
    actions.push({
      key: 'activate',
      icon: Play,
      label: t('group:detail.students.actions.activate'),
    });
  }
  if (member.status === 'studying') {
    actions.push({ key: 'freeze', icon: Snowflake, label: t('groupsTab.freeze') });
  }
  if (['trial', 'studying'].includes(member.status)) {
    actions.push({ key: 'transfer', icon: ArrowRightLeft, label: t('groupsTab.transfer') });
    if (member.days?.length > 1) {
      actions.push({ key: 'customDays', icon: CalendarDays, label: t('customDays.edit') });
    }
  }
  if (!isEnded(member)) {
    actions.push({ key: 'remove', icon: LogOut, label: t('groupsTab.remove'), danger: true });
  }

  return (
    <article
      className={cn(
        'sh-inset-box sh-hover-row flex flex-col gap-3 rounded-[16px] p-4',
        ended && 'opacity-70',
      )}
    >
      <header className="flex flex-wrap items-center gap-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-selection text-text-brand">
          <UsersRound size={16} aria-hidden="true" />
        </span>
        <h3 className="m-0 min-w-0 flex-1 truncate text-[15px] leading-5 font-semibold">
          {member.group_name}
        </h3>
        <Label theme={MEMBER_THEME[status] ?? 'normal'} size="s" dot>
          {t(`groupsTab.statuses.${status}`)}
        </Label>
        <Label theme={balance < 0 ? 'danger' : balance > 0 ? 'success' : 'normal'} size="s">
          {signedMoney(balance)} UZS
        </Label>
        <ScheduledExitBadge studentId={studentId} plan={member.scheduled_exit} />
      </header>

      <dl className="sh-info">
        {member.course?.name && <Row label={t('groupsTab.course')}>{member.course.name}</Row>}
        {member.teacher?.name && <Row label={t('groupsTab.teacher')}>{member.teacher.name}</Row>}
        {(days.length > 0 || time) && (
          <Row label={t('groupsTab.schedule')}>
            {[days.map(dayShort).join(', '), time].filter(Boolean).join(' · ')}
          </Row>
        )}
        {member.room && <Row label={t('groupsTab.room')}>{member.room}</Row>}
        <Row label={t('groupsTab.price')}>
          {discount?.is_current ? (
            <span className="inline-flex flex-wrap items-baseline justify-end gap-1.5">
              <s className="font-normal text-hint">{formatNumber(member.price ?? 0)}</s>
              <span className="text-text-positive">
                {t('groupsTab.perMonth', { amount: formatNumber(discount.discounted_price ?? 0) })}
              </span>
            </span>
          ) : (
            t('groupsTab.perMonth', { amount: formatNumber(member.price ?? 0) })
          )}
        </Row>
        {discount && (
          <Row label={t('groupsTab.discountInfo.title')}>
            {discount.discount_type === 'percentage'
              ? t('discount.discountValuePercent', { value: discount.value })
              : t('discount.discountValueFixed', { value: formatNumber(discount.value) })}
            <span className="font-normal text-secondary">
              {' · '}
              {discount.is_current
                ? discount.end_date
                  ? t('translation:studentDetail.until', { date: fmtDate(discount.end_date) })
                  : t('discount.unlimited')
                : t('groupsTab.discountInfo.notStarted')}
            </span>
          </Row>
        )}
        <Row label={t('groupsTab.enrolledDate')}>
          <span className="inline-flex items-center gap-1">
            {fmtDate(member.enrolled_date)}
            {!ended && (
              <button
                type="button"
                onClick={() => onAction('enrolledDate', member)}
                title={t('groupsTab.editEnrolledDateTitle')}
                aria-label={t('groupsTab.editEnrolledDateTitle')}
                className="sh-row-actions rounded p-0.5 text-secondary hover:text-primary"
              >
                <Pencil size={12} />
              </button>
            )}
          </span>
        </Row>
        {member.activated_date && (
          <Row label={t('groupsTab.activeFrom')}>{fmtDate(member.activated_date)}</Row>
        )}
        {status === 'frozen' && member.frozen_date && (
          <Row label={t('groupsTab.freezeFrom')}>
            {fmtDate(member.frozen_date)}
            {member.frozen_until ? ` — ${fmtDate(member.frozen_until)}` : ''}
          </Row>
        )}
        {member.status === 'left' && !isFrozenExit(member) && (
          <Row label={t('groupsTab.leftDate')}>{fmtDate(member.left_date)}</Row>
        )}
        {member.status === 'transferred' && (
          <Row label={t('groupsTab.transferredDate')}>{fmtDate(member.left_date)}</Row>
        )}
        {(member.exit_reason || member.exit_note) && (
          <Row label={t('groupsHistoryTab.columns.reason')}>
            {[member.exit_reason, member.exit_note].filter(Boolean).join(' · ')}
          </Row>
        )}
      </dl>

      {member.enrolled_date && <AttendanceStrip studentId={studentId} member={member} />}

      {actions.length > 0 && (
        <footer className="flex flex-wrap gap-2 border-t border-line pt-3">
          {actions.map((action) => (
            <Button
              key={action.key}
              size="m"
              variant={action.danger ? 'outlined-danger' : 'outlined'}
              onClick={() => onAction(action.key, member)}
            >
              <action.icon size={14} aria-hidden="true" />
              {action.label}
            </Button>
          ))}
        </footer>
      )}
    </article>
  );
}

/** "Guruhlar" tabi: joriy guruhlar kartalari va to'lovlar tarixi (prod groupsTab) */
export function GroupsTab({ student, onAction, onAddToGroup, onEditPayment }) {
  const { t } = useTranslation(NS);
  const groups = student.groups_data ?? [];
  const sorted = [...groups].sort((a, b) => Number(isEnded(a)) - Number(isEnded(b)));

  return (
    <div className="flex flex-col gap-4">
      <UngroupedPaymentsAlert student={student} />
      <SectionCard
        title={t('groupsTab.currentGroups')}
        count={groups.filter((m) => !isEnded(m)).length}
        actions={
          <Button size="m" onClick={onAddToGroup}>
            <Plus size={14} aria-hidden="true" />
            {t('groupsTab.addToGroup')}
          </Button>
        }
      >
        {sorted.length === 0 ? (
          <p className="m-0 py-6 text-center text-[13px] text-secondary">
            {t('groupsTab.noGroups')}
          </p>
        ) : (
          <div className="grid gap-3 xl:grid-cols-2">
            {sorted.map((member) => (
              <GroupCard
                key={member.id}
                studentId={student.id}
                member={member}
                onAction={onAction}
              />
            ))}
          </div>
        )}
      </SectionCard>
      <PaymentsHistory student={student} onEdit={onEditPayment} />
    </div>
  );
}
