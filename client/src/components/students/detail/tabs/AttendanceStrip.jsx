import { Check, ChevronLeft, ChevronRight, Clock, ShieldCheck, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Popover } from '@/components/ui/Popover';
import { toast } from '@/components/ui/toast';
import {
  useDeleteAttendance,
  useMarkAttendance,
  useStudentAttendance,
  useUpdateAttendance,
} from '@/hooks/useStudentDetail';
import { useToday } from '@/hooks/useToday';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { monthName } from '@/utils/date';

/** Prod davomat kodlari: "+" keldi, "1" kechikdi, "-" kelmadi, "0" sababli */
const CODES = ['+', '1', '-', '0'];
const LABEL_KEY = {
  '+': 'groupsTab.attendance_present',
  1: 'groupsTab.attendance_late',
  '-': 'groupsTab.attendance_absent',
  0: 'groupsTab.attendance_excused',
};
const ICON = { '+': Check, 1: Clock, '-': X, 0: ShieldCheck };
const TONE = {
  '+': 'bg-tone-success-bg text-tone-success-fg',
  1: 'bg-tone-warning-bg text-tone-warning-fg',
  '-': 'bg-tone-danger-bg text-tone-danger-fg',
  0: 'bg-tone-info-bg text-tone-info-fg',
};
const MENU_COLOR = {
  '+': 'text-text-positive',
  1: 'text-text-warning',
  '-': 'text-text-danger',
  0: 'text-text-info',
};
const SUMMARY_TONE = {
  '+': 'bg-text-positive',
  1: 'bg-text-warning',
  '-': 'bg-text-danger',
  0: 'bg-text-info',
  unmarked: 'bg-generic-hover',
};

const DOT = 24;
const gapFor = (count) => (count <= 16 ? 5 : count <= 24 ? 3 : 2);
const pad = (n) => String(n).padStart(2, '0');
const yearMonth = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
const shiftMonth = (value, delta) => {
  const [year, month] = value.split('-').map(Number);
  return yearMonth(new Date(year, month - 1 + delta, 1));
};
const stamp = (value) => {
  const date = new Date(value);
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

function MonthButton({ disabled, label, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={cn(
        'flex size-5 items-center justify-center rounded-md transition-colors',
        disabled ? 'cursor-default opacity-30' : 'cursor-pointer hover:bg-generic',
      )}
    >
      {children}
    </button>
  );
}

/** API xato bersa — guruh ma'lumotidagi jami sonlar bo'yicha oddiy chiziq (prod Ir) */
function AttendanceSummary({ member }) {
  const { t } = useTranslation('student');
  const parts = [
    { key: '+', value: member.attendance_present ?? 0 },
    { key: '1', value: member.attendance_late ?? 0 },
    { key: '-', value: member.attendance_absent ?? 0 },
    { key: '0', value: member.attendance_excused ?? 0 },
  ].filter((part) => part.value > 0);
  const total = member.attendance_base ?? 0;
  return (
    <div className="flex items-center gap-3 text-xs text-secondary">
      <span className="whitespace-nowrap">{t('groupsTab.attendance')}</span>
      <div className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-generic">
        {parts.map((part) => (
          <span
            key={part.key}
            title={`${t(LABEL_KEY[part.key])}: ${part.value}`}
            className={SUMMARY_TONE[part.key]}
            style={{ flex: part.value }}
          />
        ))}
      </div>
      <span className="tabular-nums">{t('groupsTab.attendanceCount', { total })}</span>
    </div>
  );
}

/**
 * Guruh kartasidagi davomat (prod Kr): oy bo'yicha har bir dars — rangli katak, ustiga bosib
 * belgi qo'yiladi yoki olib tashlanadi; sichqoncha ustida — sana, holat va kim belgilagani.
 */
export function AttendanceStrip({ studentId, member }) {
  const { t, i18n } = useTranslation(['student', 'attendance-history', 'common']);
  const now = useToday();
  const [month, setMonth] = useState(null);
  const [openDate, setOpenDate] = useState(null);
  const { data, isError, isFetching } = useStudentAttendance(studentId, member.group, month);
  const mark = useMarkAttendance(studentId);
  const update = useUpdateAttendance(studentId);
  const remove = useDeleteAttendance(studentId);
  const busy = mark.isPending || update.isPending || remove.isPending;

  const current = data?.month ?? null;
  const thisMonth = yearMonth(now);
  const firstMonth =
    [data?.available_months?.[0], member.enrolled_date?.slice(0, 7)].filter(Boolean).sort()[0] ??
    thisMonth;
  const canPrev = !!current && current > firstMonth;
  const canNext = !!current && current < thisMonth;
  const monthsShort = t('groupsTab.monthsShort', { returnObjects: true });
  const weekdays = t('groupsTab.weekdaysShort', { returnObjects: true });

  const monthLabel = useMemo(() => {
    if (!current) return '';
    const [year, m] = current.split('-').map(Number);
    if (year === now.getFullYear()) return monthName(m - 1, i18n.language);
    return `${Array.isArray(monthsShort) ? monthsShort[m - 1] : m} ${String(year).slice(2)}`;
  }, [current, i18n.language, monthsShort, now]);

  if (isError) return <AttendanceSummary member={member} />;

  const days = data?.attendances ?? [];
  const total = data?.summary?.total ?? 0;
  const attended = days.filter((day) => day.status === '+' || day.status === '1').length;
  const gap = gapFor(days.length);
  const stripWidth = days.length * DOT + Math.max(days.length - 1, 0) * gap;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const onError = (error) =>
    toast.error(getErrorMessage(error, t('groupsTab.attendanceMarkFailed')));

  const choose = (day, status) => {
    setOpenDate(null);
    if (day.id) update.mutate({ id: day.id, status }, { onError });
    else mark.mutate({ studentId, groupId: member.group, date: day.date, status }, { onError });
  };

  const clear = (day) => {
    setOpenDate(null);
    remove.mutate(day.id, { onError });
  };

  const lockText = (reason) => {
    if (!reason) return null;
    const key = `common:organizationSettings.attendance.lock.${reason}`;
    const text = t(key);
    return text === key ? null : text;
  };

  const tooltip = (day, upcoming) => {
    const [year, m, d] = day.date.split('-').map(Number);
    const weekday = Array.isArray(weekdays) ? weekdays[new Date(year, m - 1, d).getDay()] : '';
    const state = upcoming
      ? t('groupsTab.attendance_upcoming')
      : day.status
        ? t(LABEL_KEY[day.status])
        : t('groupsTab.attendance_unmarked');
    const author = (name) => name || t('attendance-history:unknownAuthor');
    return [
      `${pad(d)}.${pad(m)} · ${weekday}`,
      state,
      day.can_edit ? null : lockText(day.lock_reason),
      day.note,
      day.history?.marked_at
        ? `${t('attendance-history:cell.marked')}: ${author(day.history.marked_by)} · ${stamp(day.history.marked_at)}`
        : null,
      day.history?.edited_at
        ? `${t('attendance-history:cell.edited')}: ${author(day.history.edited_by)} · ${stamp(day.history.edited_at)}`
        : null,
    ]
      .filter(Boolean)
      .join('\n');
  };

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <div className="flex min-w-[150px] shrink-0 items-center gap-0.5 text-xs text-secondary">
        <span className="me-1 whitespace-nowrap">
          {t('groupsTab.attendance')} · {monthLabel}
        </span>
        <span className="flex items-center">
          <MonthButton
            disabled={!canPrev}
            label={t('groupsTab.attendancePrevMonth')}
            onClick={() => current && setMonth(shiftMonth(current, -1))}
          >
            <ChevronLeft size={12} />
          </MonthButton>
          <MonthButton
            disabled={!canNext}
            label={t('groupsTab.attendanceNextMonth')}
            onClick={() => current && setMonth(shiftMonth(current, 1))}
          >
            <ChevronRight size={12} />
          </MonthButton>
        </span>
      </div>

      {days.length > 0 ? (
        <div
          className="flex min-w-0 items-center gap-3"
          style={{ flex: `1 1 ${stripWidth + 92}px` }}
        >
          <div
            className={cn(
              'flex min-w-0 items-center transition-opacity',
              isFetching && 'opacity-60',
            )}
            style={{ flex: `0 1 ${stripWidth}px`, gap }}
          >
            {days.map((day) => {
              const [year, m, d] = day.date.split('-').map(Number);
              const upcoming = !day.status && new Date(year, m - 1, d).getTime() > today;
              const Icon = day.status ? ICON[day.status] : null;
              const className = cn(
                'relative grid h-6 min-w-0 flex-[1_1_0] place-items-center overflow-hidden rounded-[7px] transition-[filter] duration-150',
                day.status
                  ? TONE[day.status]
                  : upcoming
                    ? 'bg-transparent text-hint shadow-[inset_0_0_0_1px_var(--sh-ctl-line)]'
                    : 'bg-generic text-secondary',
              );
              const content = (
                <>
                  {Icon && <Icon size={12} strokeWidth={2.5} className="pointer-events-none" />}
                  {day.history?.edited_at && (
                    <span className="pointer-events-none absolute end-[2px] top-[2px] size-[4px] rounded-full bg-current" />
                  )}
                </>
              );
              if (!day.can_edit) {
                return (
                  <div
                    key={day.date}
                    title={tooltip(day, upcoming)}
                    className={cn(className, 'cursor-default')}
                    style={{ maxWidth: DOT }}
                  >
                    {content}
                  </div>
                );
              }
              return (
                <Popover
                  key={day.date}
                  open={openDate === day.date}
                  onOpenChange={(open) => setOpenDate(open ? day.date : null)}
                  placement="bottom-start"
                  wrapperClassName="flex min-w-0 flex-[1_1_0]"
                  className="min-w-[180px]"
                  trigger={
                    <button
                      type="button"
                      aria-label={t('groupsTab.attendanceMarkTitle')}
                      title={tooltip(day, upcoming)}
                      disabled={busy}
                      onClick={(event) => {
                        event.stopPropagation();
                        setOpenDate(openDate === day.date ? null : day.date);
                      }}
                      className={cn(className, 'w-full cursor-pointer hover:brightness-95')}
                      style={{ maxWidth: DOT }}
                    >
                      {content}
                    </button>
                  }
                >
                  <div className="flex flex-col gap-1 p-2">
                    <span className="px-1 text-[11px] text-secondary">
                      {day.date.slice(8, 10)}.{day.date.slice(5, 7)} ·{' '}
                      {t('groupsTab.attendanceMarkTitle')}
                    </span>
                    {CODES.map((code) => {
                      const CodeIcon = ICON[code];
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => choose(day, code)}
                          className={cn(
                            'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-start text-[13px] transition-colors hover:bg-generic',
                            day.status === code && 'bg-selection',
                          )}
                        >
                          <CodeIcon size={16} className={cn('shrink-0', MENU_COLOR[code])} />
                          {t(LABEL_KEY[code])}
                        </button>
                      );
                    })}
                    {day.id && (
                      <button
                        type="button"
                        onClick={() => clear(day)}
                        className="mt-0.5 flex cursor-pointer items-center gap-2 rounded-md border-t border-line px-2 py-1.5 text-start text-[13px] text-text-danger transition-colors hover:bg-generic"
                      >
                        <Trash2 size={12} className="shrink-0" />
                        {t('groupsTab.attendanceMarkClear')}
                      </button>
                    )}
                  </div>
                </Popover>
              );
            })}
          </div>
          <span className="shrink-0 text-xs text-secondary tabular-nums">
            {t('groupsTab.attendanceMonthRatio', { attended, total })}
          </span>
        </div>
      ) : (
        <div className="min-w-0 flex-1 text-xs text-secondary">—</div>
      )}
    </div>
  );
}
