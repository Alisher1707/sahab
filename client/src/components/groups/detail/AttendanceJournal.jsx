import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Maximize2,
  Minimize2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Popover } from '@/components/ui/Popover';
import { Spinner } from '@/components/ui/Spinner';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import {
  useDeleteGroupAttendance,
  useGroupAttendance,
  useMarkGroupAttendance,
  useUpdateGroupAttendance,
} from '@/hooks/useGroupDetail';
import { useToday } from '@/hooks/useToday';
import { getErrorMessage } from '@/services/api';
import { cn } from '@/utils/cn';
import { monthName } from '@/utils/date';

/** Prod kodlari: "+" keldi, "-" kelmadi, "0" sababli, "1" kechikdi */
const OPTIONS = [
  { code: '+', key: 'attendance.present', icon: Check, color: 'text-text-positive' },
  { code: '-', key: 'attendance.absent', icon: X, color: 'text-text-danger' },
  { code: '0', key: 'attendance.excusedShort', icon: ShieldCheck, color: 'text-text-info' },
  { code: '1', key: 'attendance.late', icon: Clock, color: 'text-text-warning' },
];
const BY_CODE = Object.fromEntries(OPTIONS.map((o) => [o.code, o]));
const CELL_TONE = {
  '+': 'bg-tone-success-bg/50',
  '-': 'bg-tone-danger-bg/50',
  0: 'bg-tone-info-bg/50',
  1: 'bg-tone-warning-bg/50',
};

const pad = (n) => String(n).padStart(2, '0');
const yearMonth = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
const shift = (value, delta) => {
  const [y, m] = value.split('-').map(Number);
  return yearMonth(new Date(y, m - 1 + delta, 1));
};
const stamp = (value) => {
  const date = new Date(value);
  return `${pad(date.getDate())}.${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** Talaba katagi: rasm, ism, guruhdagi holati (prod oo) */
function StudentCell({ student }) {
  const { t } = useTranslation('group');
  const branchId = useBranchId();
  const status = student.student_group_status;
  const hint = student.is_archived
    ? 'archived'
    : student.is_removed_from_group
      ? status === 'transferred'
        ? 'transferred'
        : 'left'
      : status === 'trial' || status === 'frozen'
        ? status
        : null;
  return (
    <Link
      to={branchPath(branchId, `${BRANCH_PAGES.students}/${student.student_id}`)}
      className="flex min-w-0 items-center gap-2 px-2 py-1.5 text-primary hover:underline sm:px-3"
    >
      <Avatar
        name={student.name}
        src={student.photo}
        size="s"
        className={hint && hint !== 'trial' ? 'opacity-55' : undefined}
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] font-semibold">{student.name}</span>
        {hint && (
          <span
            className={cn(
              'truncate text-[11px]',
              hint === 'trial'
                ? 'text-text-warning'
                : hint === 'frozen'
                  ? 'text-text-info'
                  : 'text-text-danger',
            )}
          >
            {t(`attendance.memberStatus.hint.${hint}`)}
          </span>
        )}
      </span>
    </Link>
  );
}

/** Davomat jurnali (prod uo): oy tanlash, sanalar ustunlari, katakni bosib belgilash */
export function AttendanceJournal({ groupId, ordering, showAll }) {
  const { t, i18n } = useTranslation(['group', 'common', 'attendance-history']);
  const now = useToday();
  const [month, setMonth] = useState(() => yearMonth(now));
  const [cell, setCell] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const scrollRef = useRef(null);
  const todayRef = useRef(null);
  const { data, isLoading, isFetching } = useGroupAttendance(groupId, { month, ordering, showAll });
  const mark = useMarkGroupAttendance();
  const update = useUpdateGroupAttendance();
  const remove = useDeleteGroupAttendance();
  const busy = mark.isPending || update.isPending || remove.isPending;

  const todayIso = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const dates = data?.dates ?? [];
  const students = data?.students ?? [];
  const nearest = dates.reduce(
    (best, d, index) =>
      best === -1 ||
      Math.abs(new Date(d.date) - new Date(todayIso)) <
        Math.abs(new Date(dates[best].date) - new Date(todayIso))
        ? index
        : best,
    -1,
  );

  // Bugungi (yoki eng yaqin) dars ustuniga aylantirish
  useEffect(() => {
    const container = scrollRef.current;
    const column = todayRef.current;
    if (!container || !column) return;
    container.scrollLeft = Math.max(0, column.offsetLeft - container.clientWidth / 2);
  }, [data?.period, nearest]);

  const onError = (error) => toast.error(getErrorMessage(error, t('attendance.errorSaving')));
  const choose = (student, day, code) => {
    setCell(null);
    if (day.id) update.mutate({ id: day.id, status: code }, { onError });
    else
      mark.mutate(
        { student_id: student.student_id, group_id: groupId, date: day.date, status: code },
        { onError },
      );
  };
  const clear = (day) => {
    setCell(null);
    remove.mutate(day.id, { onError });
  };

  const lockText = (reason) => {
    if (!reason) return null;
    const key = `common:organizationSettings.attendance.lock.${reason}`;
    const text = t(key);
    return text === key ? null : text;
  };
  const author = (name) => name || t('attendance-history:unknownAuthor');
  const cellTitle = (day) =>
    [
      day.note,
      day.can_edit ? null : lockText(day.lock_reason),
      day.history?.marked_at &&
        `${t('attendance-history:cell.marked')}: ${author(day.history.marked_by)} · ${stamp(day.history.marked_at)}`,
      day.history?.edited_at &&
        `${t('attendance-history:cell.edited')}: ${author(day.history.edited_by)} · ${stamp(day.history.edited_at)}`,
    ]
      .filter(Boolean)
      .join('\n');

  const [year, m] = month.split('-').map(Number);
  const monthLabel = `${monthName(m - 1, i18n.language)} ${year}`;

  return (
    <div
      className={cn(
        'flex flex-col',
        fullscreen && 'fixed inset-0 z-[1000] overflow-auto bg-canvas p-4',
      )}
    >
      <div className="mb-3 flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-[15px] font-semibold">{t('attendance.journal')}</span>
        <div className="flex items-center gap-1">
          <Button variant="flat" size="m" iconOnly onClick={() => setMonth(shift(month, -1))}>
            <ChevronLeft size={16} />
          </Button>
          <span className="min-w-36 text-center text-[13px] font-medium capitalize">
            {monthLabel}
          </span>
          <Button variant="flat" size="m" iconOnly onClick={() => setMonth(shift(month, 1))}>
            <ChevronRight size={16} />
          </Button>
          <Button
            variant="flat"
            size="m"
            iconOnly
            title={t(fullscreen ? 'attendance.exitFullscreen' : 'attendance.fullscreen')}
            aria-label={t(fullscreen ? 'attendance.exitFullscreen' : 'attendance.fullscreen')}
            onClick={() => setFullscreen((v) => !v)}
          >
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Spinner />
        </div>
      ) : (
        <div
          ref={scrollRef}
          className={cn(
            'thin-scrollbar overflow-x-auto transition-opacity',
            isFetching && 'opacity-70',
          )}
          style={fullscreen ? { maxHeight: 'calc(100vh - 120px)' } : undefined}
        >
          <table className="w-full min-w-[600px] border-collapse" style={{ tableLayout: 'fixed' }}>
            <colgroup>
              <col style={{ width: 220 }} />
              {dates.map((d) => (
                <col key={d.date} style={{ width: 76 }} />
              ))}
            </colgroup>
            <thead>
              <tr className="border-b border-line">
                <th className="sticky start-0 z-10 border-b border-line bg-[var(--sh-card-bg)] p-2 text-start sm:px-3">
                  <span className="text-xs font-[550] text-secondary">
                    {t('attendance.student')}
                  </span>
                </th>
                {dates.map((d, index) => {
                  const isToday = d.date === todayIso;
                  const isPast = d.date < todayIso;
                  return (
                    <th
                      key={d.date}
                      ref={index === nearest ? todayRef : undefined}
                      className="border-b border-line p-1 text-center sm:px-2 sm:py-2.5"
                    >
                      <div className="flex flex-col items-center">
                        <span
                          className={cn(
                            'text-xs font-semibold tabular-nums',
                            isToday
                              ? 'text-text-brand'
                              : isPast
                                ? 'text-primary'
                                : 'text-secondary',
                          )}
                        >
                          {d.date.slice(8, 10)}.{d.date.slice(5, 7)}
                        </span>
                        <span
                          className={cn(
                            'text-[11px] leading-4',
                            isToday ? 'text-text-brand' : 'text-secondary',
                          )}
                        >
                          {t(`attendance.weekdayShort.${d.weekday}`, { defaultValue: d.weekday })}
                        </span>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {students.length === 0 && (
                <tr>
                  <td colSpan={100} className="py-10 text-center text-[13px] text-secondary">
                    —
                  </td>
                </tr>
              )}
              {students.map((student) => (
                <tr key={student.student_id} className="border-b border-line hover:bg-generic">
                  <td className="sticky start-0 z-10 border-b border-line bg-[var(--sh-card-bg)] p-0">
                    <StudentCell student={student} />
                  </td>
                  {student.attendances.map((day) => {
                    const option = day.status ? BY_CODE[day.status] : null;
                    const open = cell === `${student.student_id}:${day.date}`;
                    const content = (
                      <>
                        {!day.can_edit && !day.status && (
                          <Lock size={12} className="text-secondary" />
                        )}
                        {option && <option.icon size={18} className={option.color} />}
                      </>
                    );
                    return (
                      <td
                        key={day.date}
                        title={cellTitle(day) || undefined}
                        className={cn(
                          'h-11 border-b border-line p-0 text-center',
                          day.can_edit && day.status && CELL_TONE[day.status],
                        )}
                      >
                        {day.can_edit ? (
                          <Popover
                            open={open}
                            onOpenChange={(value) =>
                              setCell(value ? `${student.student_id}:${day.date}` : null)
                            }
                            placement="bottom-start"
                            wrapperClassName="h-full"
                            className="min-w-[170px]"
                            trigger={
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setCell(open ? null : `${student.student_id}:${day.date}`)
                                }
                                className="flex h-11 w-full cursor-pointer items-center justify-center hover:bg-generic-hover"
                              >
                                {content}
                              </button>
                            }
                          >
                            <div className="flex flex-col gap-0.5 p-1.5">
                              {OPTIONS.map((item) => (
                                <button
                                  key={item.code}
                                  type="button"
                                  onClick={() => choose(student, day, item.code)}
                                  className={cn(
                                    'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-start text-[13px] hover:bg-generic',
                                    day.status === item.code && 'bg-selection',
                                  )}
                                >
                                  <item.icon size={16} className={item.color} />
                                  {t(item.key)}
                                </button>
                              ))}
                              {day.id && (
                                <button
                                  type="button"
                                  onClick={() => clear(day)}
                                  className="mt-0.5 flex cursor-pointer items-center gap-2 rounded-md border-t border-line px-2 py-1.5 text-start text-[13px] text-text-danger hover:bg-generic"
                                >
                                  <Trash2 size={13} />
                                  {t('attendance.clear')}
                                </button>
                              )}
                            </div>
                          </Popover>
                        ) : (
                          <div className="flex h-11 items-center justify-center">{content}</div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
