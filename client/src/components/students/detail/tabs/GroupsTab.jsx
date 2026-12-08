import {
  ArrowRightLeft,
  BookOpen,
  CalendarDays,
  CalendarPlus,
  CircleCheck,
  Clock,
  DoorOpen,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Snowflake,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Label } from '@/components/ui/Label';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useCancelScheduledExit } from '@/hooks/useStudentDetail';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

import { fmtDate, fmtDateTime, isEnded, isFrozenExit, MEMBER_THEME } from '../helpers';
import { useDayShort, useSubmit } from '../hooks';
import { AttendanceStrip } from './AttendanceStrip';
import { PaymentsHistory } from './PaymentsHistory';
import { UngroupedPaymentsAlert } from './UngroupedPayments';

const NS = ['student', 'common', 'group', 'oquv'];

/** Karta ichidagi tugma bosilganda karta (guruhga o'tish) ishlamasin */
const stop = (handler) => (event) => {
  event.stopPropagation();
  event.preventDefault();
  handler?.();
};

/** Ikonkali ma'lumot (prod xe): ixtiyoriy havola, rang va izoh */
function Fact({ icon: Icon, tone, hint, onClick, children }) {
  return (
    <span
      title={hint || undefined}
      onClick={onClick ? stop(onClick) : undefined}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap',
        tone && `text-text-${tone}`,
        onClick && 'cursor-pointer hover:underline',
      )}
    >
      <Icon size={14} className={cn('shrink-0', !tone && 'text-secondary')} aria-hidden="true" />
      {children}
    </span>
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
      <Label theme={kind === 'freeze' ? 'info' : 'danger'} size="xs" title={hint} className="gap-1">
        {t(`scheduledExit.badge.${kind}`, { date })}
        <button
          type="button"
          onClick={stop(() => setConfirm(true))}
          aria-label={t('scheduledExit.cancelTitle')}
          title={t('scheduledExit.cancelTitle')}
          className="-me-0.5 flex size-4 cursor-pointer items-center justify-center rounded-full opacity-70 hover:opacity-100"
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

/** Narx: chegirma bo'lsa — yorliq + chizilgan narx, ustida tafsilot (prod) */
function PriceFact({ member }) {
  const { t } = useTranslation(NS);
  const discount = member.discount;
  const price = member.course?.price ?? member.price ?? 0;
  if (!discount) {
    return <Fact icon={Wallet}>{t('groupsTab.perMonth', { amount: formatNumber(price) })}</Fact>;
  }
  const value =
    discount.discount_type === 'percentage'
      ? `${discount.value}%`
      : `${formatNumber(Number(discount.value))} UZS`;
  const hint = [
    `${t('groupsTab.discountInfo.title')}: ${value}`,
    discount.discount_amount != null &&
      `${t('groupsTab.discountInfo.amount')}: −${formatNumber(discount.discount_amount)} UZS`,
    discount.discounted_price != null &&
      `${t('groupsTab.discountInfo.newPrice')}: ${formatNumber(discount.discounted_price)} UZS`,
    `${t('groupsTab.discountInfo.period')}: ${fmtDate(discount.start_date)} — ${fmtDate(discount.end_date)}`,
    discount.is_current === false && `⏳ ${t('groupsTab.discountInfo.notStarted')}`,
    discount.comment,
  ]
    .filter(Boolean)
    .join('\n');
  return (
    <Fact icon={Wallet}>
      <span className="inline-flex cursor-help items-center gap-1.5" title={hint}>
        <Label theme={discount.is_current === false ? 'info' : 'warning'} size="xs">
          {value}
        </Label>
        <span className={discount.is_current === false ? undefined : 'line-through'}>
          {formatNumber(price)} UZS
        </span>
      </span>
    </Fact>
  );
}

/** Bitta guruh kartasi (prod sh-gc): bosilsa guruh sahifasi ochiladi */
function GroupCard({ studentId, member, onAction }) {
  const { t } = useTranslation(NS);
  const navigate = useNavigate();
  const branchId = useBranchId();
  const dayShort = useDayShort();
  const frozenExit = isFrozenExit(member);
  const ended = isEnded(member);
  const balance = member.balance;
  const days = member.custom_days?.length ? member.custom_days : (member.days ?? []);
  const open = (page, id) => navigate(branchPath(branchId, `${page}/${id}`));

  const actions = [
    frozenExit && {
      key: 'return',
      icon: RotateCcw,
      label: t('oquv:frozen.return'),
      variant: 'outlined-action',
    },
    ['trial', 'frozen'].includes(member.status) && {
      key: 'activate',
      icon: CircleCheck,
      label: t('groupsTab.activate'),
    },
    member.status === 'studying' && {
      key: 'freeze',
      icon: Snowflake,
      label: t('groupsTab.freeze'),
    },
    !ended && { key: 'transfer', icon: ArrowRightLeft, label: t('groupsTab.transfer') },
    !ended &&
      (member.days?.length ?? 0) > 1 && {
        key: 'customDays',
        icon: CalendarDays,
        label: t('customDays.edit'),
      },
    !ended && { key: 'remove', icon: LogOut, label: t('groupsTab.remove') },
  ].filter(Boolean);

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={(event) => {
        // Portal orqali chiqqan oynalar (popover, tasdiqlash) bosilganda o'tmaymiz
        if (!event.currentTarget.contains(event.target)) return;
        open(BRANCH_PAGES.groups, member.group);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target === event.currentTarget) {
          open(BRANCH_PAGES.groups, member.group);
        }
      }}
      className="sh-gc sh-gc_click sh-hover-row cursor-pointer"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="truncate text-[15px] leading-5 font-semibold">{member.group_name}</span>
          <Label theme={frozenExit ? 'info' : (MEMBER_THEME[member.status] ?? 'normal')} dot>
            {t(`groupsTab.statuses.${frozenExit ? 'frozen' : member.status}`, {
              defaultValue: member.status,
            })}
          </Label>
          {balance != null && (
            <Label theme={balance > 0 ? 'success' : balance < 0 ? 'danger' : 'normal'} dot>
              {balance > 0 ? '+' : balance < 0 ? '−' : ''}
              {formatNumber(Math.abs(balance))}
            </Label>
          )}
          <ScheduledExitBadge studentId={studentId} plan={member.scheduled_exit} />
        </div>

        <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2 text-[12.5px] text-text-complementary">
          {member.course?.name && (
            <Fact
              icon={BookOpen}
              onClick={member.course.id ? () => open(BRANCH_PAGES.course, member.course.id) : null}
            >
              {member.course.name}
            </Fact>
          )}
          {member.teacher?.name && (
            <Fact
              icon={UserRound}
              onClick={
                member.teacher.id ? () => open(BRANCH_PAGES.teacher, member.teacher.id) : null
              }
            >
              {member.teacher.name}
            </Fact>
          )}
          <Fact icon={Clock}>
            {member.start_time?.slice(0, 5)}
            {member.end_time ? `–${member.end_time.slice(0, 5)}` : ''}
            {days.length ? ` · ${days.map(dayShort).join(', ')}` : ''}
          </Fact>
          {member.room && <Fact icon={DoorOpen}>{member.room}</Fact>}
          <PriceFact member={member} />
          <Fact icon={CalendarPlus}>
            {t('groupsTab.enrolledShort')} {fmtDate(member.enrolled_date)}
            {!ended && (
              <button
                type="button"
                onClick={stop(() => onAction('enrolledDate', member))}
                title={t('groupsTab.editEnrolledDateTitle')}
                aria-label={t('groupsTab.editEnrolledDateTitle')}
                className="sh-row-actions rounded p-0.5 text-secondary hover:text-primary"
              >
                <Pencil size={12} />
              </button>
            )}
          </Fact>
          {member.activated_date && (
            <Fact icon={CircleCheck}>
              {t('groupsTab.activeFromShort')} {fmtDate(member.activated_date)}
            </Fact>
          )}
          {member.status === 'frozen' && member.frozen_date && (
            <Fact icon={Snowflake} tone="info" hint={member.exit_reason}>
              {t('groupsTab.freezeFrom')}: {fmtDate(member.frozen_date)}
            </Fact>
          )}
          {frozenExit && member.left_date && (
            <Fact icon={Snowflake} tone="info" hint={member.exit_reason}>
              {t('groupsTab.freezeFrom')}: {fmtDate(member.left_date)}
              {member.come_back_date ? ` → ${fmtDate(member.come_back_date)}` : ''}
            </Fact>
          )}
          {member.status === 'left' && !frozenExit && member.left_date && (
            <Fact
              icon={LogOut}
              tone="danger"
              hint={[member.exit_reason, member.exit_note].filter(Boolean).join(' · ')}
            >
              {t('groupsTab.leftDate')}: {fmtDate(member.left_date)}
            </Fact>
          )}
          {member.status === 'transferred' && member.left_date && (
            <Fact icon={ArrowRightLeft}>
              {t('groupsTab.transferredDate')}: {fmtDate(member.left_date)}
            </Fact>
          )}
        </div>

        {member.enrolled_date && <AttendanceStrip studentId={studentId} member={member} />}

        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((action) => (
              <Button
                key={action.key}
                size="s"
                variant={action.variant ?? 'outlined'}
                onClick={stop(() => onAction(action.key, member))}
              >
                <action.icon size={14} aria-hidden="true" />
                {action.label}
              </Button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** "Guruhlar" tabi (prod Xr): joriy guruhlar kartalari va to'lovlar tarixi bitta kartada */
export function GroupsTab({ student, onAction, onAddToGroup, onEditPayment }) {
  const { t } = useTranslation(NS);
  const groups = student.groups_data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <UngroupedPaymentsAlert student={student} />
      <section className="sh-card p-4 md:p-6">
        <div className="mb-3 flex flex-row items-center justify-between gap-3">
          <h2 className="m-0 text-[15px] leading-5 font-semibold">
            {t('groupsTab.currentGroups')}
          </h2>
          <Button size="m" onClick={onAddToGroup}>
            <Plus size={14} aria-hidden="true" />
            {t('detailHeader.addToGroup')}
          </Button>
        </div>
        {groups.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-secondary md:py-12 md:text-base">
            {t('groupsTab.noGroups')}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[repeat(auto-fit,minmax(400px,1fr))] md:gap-4">
            {groups.map((member) => (
              <GroupCard
                key={member.id}
                studentId={student.id}
                member={member}
                onAction={onAction}
              />
            ))}
          </div>
        )}
        <div className="mt-4 md:mt-6">
          <PaymentsHistory student={student} onEdit={onEditPayment} />
        </div>
      </section>
    </div>
  );
}
