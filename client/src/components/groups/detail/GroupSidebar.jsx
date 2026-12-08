import {
  ArrowRightLeft,
  CalendarClock,
  CircleCheck,
  Clock,
  Download,
  LogOut,
  RotateCcw,
  Snowflake,
  StickyNote,
  Trash2,
  Upload,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { RowMenu } from '@/components/list/RowMenu';
import { Avatar } from '@/components/ui/Avatar';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { ImportStudentsModal } from '@/components/students/list/ImportStudentsModal';
import { Button } from '@/components/ui/Button';
import { toast } from '@/components/ui/toast';
import { useHideGroupNotePreview, useImportGroupStudents } from '@/hooks/useGroupDetail';
import { groupDetailService } from '@/services/groupDetail.service';
import { downloadBlob } from '@/utils/exportCsv';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

import { fmtDate, fmtDateTime } from '@/components/students/detail/helpers';

const ENDED = new Set(['left', 'transferred', 'completed']);

/** O'quvchi holati: muzlatib chiqqan — "frozen" */
const memberStatus = (s) =>
  s.status === 'left' && s.exit_reason_key === 'frozen' ? 'frozen' : s.status;

/** Avatar ustidagi kichik belgi (prod Ws): sinov, muzlatilgan, chiqqan, arxiv */
const BADGE = {
  trial: 'bg-text-warning',
  frozen: 'bg-text-info',
  left: 'bg-text-danger',
  transferred: 'bg-secondary',
  archived: 'bg-text-danger',
};

function StudentRow({ student, index, onAction }) {
  const { t } = useTranslation(['group', 'student', 'oquv']);
  const branchId = useBranchId();
  const status = memberStatus(student);
  const frozenExit = student.status === 'left' && student.exit_reason_key === 'frozen';
  const ended = student.is_archived || ENDED.has(student.status);
  const studying = student.status === 'studying';
  const canActivate = !frozenExit && (status === 'trial' || status === 'frozen');
  const left = student.status === 'transferred' || student.status === 'left';
  const badge = student.is_archived ? 'archived' : status !== 'studying' ? status : null;

  const items = [
    studying && {
      key: 'freeze',
      label: t('detail.students.actions.freeze'),
      icon: Snowflake,
      onSelect: () => onAction('freeze', student),
    },
    canActivate && {
      key: 'activate',
      label: t('detail.students.actions.activateInGroup'),
      icon: CircleCheck,
      onSelect: () => onAction('activate', student),
    },
    {
      key: 'note',
      label: t('detail.students.actions.addNote'),
      icon: StickyNote,
      onSelect: () => onAction('note', student),
    },
    !left && {
      key: 'transfer',
      label: t('detail.students.actions.transfer'),
      icon: ArrowRightLeft,
      onSelect: () => onAction('transfer', student),
    },
    studying && {
      key: 'payment',
      label: t('detail.students.actions.pay'),
      icon: Wallet,
      onSelect: () => onAction('payment', student),
    },
    frozenExit && {
      key: 'return',
      label: t('oquv:frozen.return'),
      icon: RotateCcw,
      onSelect: () => onAction('return', student),
    },
    left &&
      !frozenExit && {
        key: 'reEnroll',
        label: t('detail.students.actions.reEnroll'),
        icon: RotateCcw,
        onSelect: () => onAction('reEnroll', student),
      },
    !left && {
      key: 'remove',
      label: t('detail.students.actions.remove'),
      icon: LogOut,
      danger: true,
      onSelect: () => onAction('remove', student),
    },
  ].filter(Boolean);

  const details = [
    `${t('detail.students.columns.joinDate')}: ${fmtDate(student.enrolled_date)}`,
    student.active_from &&
      `${t('detail.students.columns.activeFrom')}: ${fmtDate(student.active_from)}`,
    status === 'frozen' &&
      (student.freeze_from || student.left_date) &&
      `${t('detail.students.columns.freezeFrom')}: ${fmtDate(student.freeze_from ?? student.left_date)}`,
    student.status === 'left' &&
      !frozenExit &&
      `${t('detail.students.columns.leftDate')}: ${fmtDate(student.left_date)}`,
    `${t('detail.students.columns.groupBalance')}: ${formatNumber(student.balance ?? 0)} UZS`,
    student.last_note?.note && `${t('detail.students.note')}: ${student.last_note.note}`,
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <Link
      to={branchPath(branchId, `${BRANCH_PAGES.students}/${student.id}`)}
      title={details}
      className="sh-hover-row group flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-primary hover:bg-generic"
    >
      <span className="w-5 shrink-0 text-end text-xs text-secondary tabular-nums">{index}</span>
      <span className="relative shrink-0">
        <Avatar
          name={student.full_name}
          src={student.photo}
          size="s"
          className={ended ? 'opacity-55' : undefined}
        />
        {badge && (
          <span
            className={cn(
              'absolute -end-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-[var(--sh-card-bg)]',
              BADGE[badge],
            )}
            title={t(`attendance.memberStatus.hint.${badge}`)}
          />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-[13px] leading-tight font-semibold',
            ended && 'text-secondary',
          )}
        >
          {student.full_name}
        </span>
        <span className="block truncate text-xs text-secondary">
          {formatPhone(student.phone_number)}
        </span>
      </span>
      {student.balance < 0 && (
        <span title={`${formatNumber(student.balance)} UZS`} className="shrink-0 text-text-danger">
          <Wallet size={14} />
        </span>
      )}
      {status === 'frozen' && student.exit_reason && (
        <span title={student.exit_reason} className="shrink-0 cursor-help text-secondary">
          <Snowflake size={14} />
        </span>
      )}
      {student.scheduled_exit && (
        <span
          title={t(
            `student:scheduledExit.badge.${student.scheduled_exit.kind === 'freeze' ? 'freeze' : 'leave'}`,
            {
              date: fmtDate(student.scheduled_exit.date),
            },
          )}
          className="shrink-0 text-text-warning"
        >
          <Clock size={14} />
        </span>
      )}
      {!student.is_archived && (
        <span
          className="sh-row-actions shrink-0"
          // Menyu tugmasi hodisani to'xtatadi — havolaga o'tish ushlash bosqichida bekor qilinadi
          onClickCapture={(event) => event.preventDefault()}
          onClick={(event) => event.stopPropagation()}
        >
          <RowMenu items={items} />
        </span>
      )}
    </Link>
  );
}

const STATS = [
  ['students_count', 'total', 'text-text-info'],
  ['active_students_count', 'active', 'text-text-positive'],
  ['inactive_students_count', 'trial', 'text-text-warning'],
  ['frozen_students_count', 'frozen', 'text-text-info'],
  ['debtors_students_count', 'debtor', 'text-text-danger'],
  ['left_students_count', 'left', 'text-text-danger'],
  ['transferred_students_count', 'transferred', 'text-secondary'],
];

/** Guruh sahifasining chap ustuni (prod Zr): o'quvchilar, statistika, oxirgi izoh */
export function GroupSidebar({
  group,
  students,
  isLoading,
  ordering,
  onOrderingChange,
  showAll,
  onShowAllChange,
  onAction,
}) {
  const { t } = useTranslation('group');
  const hideNote = useHideGroupNotePreview();
  const importMutation = useImportGroupStudents();
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const exportExcel = async () => {
    setExporting(true);
    try {
      downloadBlob(`${group.name}.xlsx`, await groupDetailService.exportExcel(group.id, showAll));
    } catch {
      toast.error(t('detail.exportExcelError'));
    } finally {
      setExporting(false);
    }
  };
  const schedules = [...(group.day_schedules ?? [])].sort((a, b) => a.day - b.day);
  const perDay =
    schedules.length > 0 &&
    new Set(schedules.map((s) => `${s.start_time}|${s.room_name ?? s.room}`)).size > 1;

  return (
    <section className="sh-card flex flex-col gap-3 p-4">
      {(group.second_teacher || perDay) && (
        <>
          <div className="flex flex-col gap-2">
            {group.second_teacher && (
              <div className="flex items-center gap-1.5">
                <UserRound size={14} className="shrink-0 text-secondary" />
                <div className="flex min-w-0 flex-col text-xs">
                  <span className="text-secondary">{t('detail.sidebar.secondTeacher')}</span>
                  <span>{group.second_teacher_name}</span>
                </div>
              </div>
            )}
            {perDay && (
              <div className="flex items-start gap-1.5">
                <CalendarClock size={14} className="mt-0.5 shrink-0 text-secondary" />
                <div className="flex min-w-0 flex-col gap-1 text-xs">
                  <span className="text-secondary">{t('detail.sidebar.schedule')}</span>
                  {schedules.map((s) => (
                    <div key={s.day} className="flex flex-wrap items-center gap-1.5">
                      <span className="min-w-8 shrink-0 font-semibold">
                        {t(`translation:weekdaysShort.${s.day}`)}
                      </span>
                      <span>{s.start_time}</span>
                      {s.room_name && <span className="text-secondary">· {s.room_name}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <hr className="m-0 border-line" />
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 px-1 pb-1">
          <span className="sh-card__title shrink-0">
            {t('detail.tabs.students')}
            <span className="sh-card__count">{students.length}</span>
          </span>
          <div className="flex items-center gap-1">
            <div className="w-32">
              <Select
                size="s"
                value={ordering || null}
                onChange={(value) => onOrderingChange(value ?? '')}
                placeholder={t('detail.sidebar.filters.ordering')}
                options={[
                  { value: 'a_z', label: 'A → Z' },
                  { value: 'z_a', label: 'Z → A' },
                  { value: 'newest', label: t('detail.sidebar.filters.newest') },
                  { value: 'oldest', label: t('detail.sidebar.filters.oldest') },
                ]}
              />
            </div>
            <Button
              variant="flat"
              size="s"
              iconOnly
              loading={exporting}
              title={t('detail.header.exportExcel')}
              aria-label={t('detail.header.exportExcel')}
              onClick={exportExcel}
            >
              {!exporting && <Download size={14} />}
            </Button>
            <Button
              variant="flat"
              size="s"
              iconOnly
              title={t('detail.header.importExcel')}
              aria-label={t('detail.header.importExcel')}
              onClick={() => setImporting(true)}
            >
              <Upload size={14} />
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-0.5">
          {isLoading
            ? [0, 1].map((key) => (
                <div key={key} className="flex items-center gap-2 rounded-lg px-2 py-1.5">
                  <span className="h-3 w-5 animate-pulse rounded bg-generic" />
                  <span className="size-8 animate-pulse rounded-full bg-generic" />
                  <span className="h-3.5 flex-1 animate-pulse rounded bg-generic" />
                </div>
              ))
            : students.map((student, index) => (
                <StudentRow
                  key={student.student_group_id}
                  student={student}
                  index={index + 1}
                  onAction={onAction}
                />
              ))}
          {!isLoading && students.length === 0 && (
            <span className="px-2 py-2 text-center text-xs text-secondary">—</span>
          )}
        </div>
        <Checkbox
          checked={showAll}
          onChange={onShowAllChange}
          className="p-1"
          label={
            <span className="text-xs text-text-danger">
              {t('detail.sidebar.filters.showTransferred')}
            </span>
          }
        />
      </div>

      <hr className="m-0 border-line" />

      {group.statistics && (
        <div className="flex flex-col gap-2 rounded-xl bg-inset p-3">
          <span className="text-[13px]">{t('detail.sidebar.statistics')}</span>
          <div className="grid grid-cols-2 gap-2">
            {STATS.map(([key, label, color]) => (
              <div key={key} className="flex items-center gap-1">
                <span className={cn('text-[15px] font-semibold', color)}>
                  {group.statistics[key] ?? 0}
                </span>
                <span className="text-xs text-secondary">{t(`detail.sidebar.${label}`)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {group.last_note && (
        <div className="flex overflow-hidden rounded-2xl bg-inset">
          <div className="w-1 bg-text-warning" />
          <div className="flex w-full flex-col gap-2 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-tone-warning-bg p-1 text-text-warning">
                  <StickyNote size={13} />
                </span>
                <span className="text-[15px] font-semibold">{t('detail.sidebar.lastNote')}</span>
              </div>
              <button
                type="button"
                title={t('notes.delete')}
                aria-label={t('notes.delete')}
                onClick={() => hideNote.mutate(group.last_note.id)}
                className="rounded p-1 text-text-danger hover:bg-generic"
              >
                <Trash2 size={13} />
              </button>
            </div>
            <div className="rounded-lg bg-canvas p-2 text-[13px] whitespace-pre-wrap">
              {group.last_note.note}
            </div>
            <div className="flex items-center gap-3 text-xs text-secondary">
              {group.last_note.created_by && (
                <span className="flex items-center gap-1">
                  <UserRound size={12} />
                  {group.last_note.created_by}
                </span>
              )}
              <span className="flex items-center gap-1">
                <CalendarClock size={12} />
                {fmtDateTime(group.last_note.created_at)}
              </span>
            </div>
          </div>
        </div>
      )}
      {importing && (
        <ImportStudentsModal
          onClose={() => setImporting(false)}
          fetchTemplate={groupDetailService.downloadImportTemplate}
          mutation={{
            ...importMutation,
            mutate: (vars, options) =>
              importMutation.mutate({ groupId: group.id, file: vars.file }, options),
          }}
        />
      )}
    </section>
  );
}
