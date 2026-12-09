import {
  ArrowRight,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  ListChecks,
  Pencil,
  UserX,
  History,
  Upload,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { DateRangeSwitcher } from '@/components/ui/DateRangeSwitcher';
import { SectionCard } from '@/components/ui/SectionCard';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useAttendanceReport, useAttendanceStudents } from '@/hooks/useReports';
import { useUrlParams } from '@/hooks/useUrlParams';
import { reportsService } from '@/services/reports.service';
import { cn } from '@/utils/cn';
import { parseIsoDate, toIsoDate } from '@/utils/date';
import { fmtIsoDate, fmtPct } from '@/utils/oquv';
import { formatPhone } from '@/utils/phone';

const STATUSES = ['present', 'late', 'absent', 'excused', 'unmarked'];
const STATUS_COLOR = {
  present: 'bg-positive',
  late: 'bg-warning',
  absent: 'bg-danger',
  excused: 'bg-[var(--sh-text-info)]',
  unmarked: 'bg-[var(--sh-line-hover)]',
};

const monthRange = () => {
  const now = new Date();
  return {
    date_from: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    date_to: toIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
};

/** Taqsimot qatori: nom, son, foiz va chiziq */
function ShareRow({ label, count, pct, tone }) {
  const { i18n } = useTranslation();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3 text-[13px]">
        <span className="grow font-medium">{label}</span>
        <span className="font-semibold tabular-nums">{count}</span>
        <span className="w-12 text-end text-[12px] text-secondary tabular-nums">
          {fmtPct(pct, i18n.language).replace(',', '.')}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-generic">
        <i
          className={cn('block h-full rounded-full', tone)}
          style={{ width: `${Math.max(pct > 0 ? 1.5 : 0, Math.min(100, pct))}%` }}
        />
      </div>
    </div>
  );
}

/** Kunlik davomat: ustunli diagramma, segment bosilsa — o'quvchilar ro'yxati */
function DailyChart({ daily, onPick }) {
  const { t } = useTranslation('common');
  const max = Math.max(1, ...daily.map((day) => STATUSES.reduce((sum, key) => sum + day[key], 0)));
  const top = Math.ceil(max / 5) * 5;
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round((top / 4) * (4 - i)));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <div className="flex h-[220px] flex-col justify-between pb-6 text-end text-[11px] text-hint tabular-nums">
          {ticks.map((tick) => (
            <span key={tick}>{tick}</span>
          ))}
        </div>
        <div className="flex h-[220px] grow items-end gap-2 overflow-x-auto border-b border-line pb-0">
          {daily.map((day) => (
            <div key={day.date} className="flex h-full min-w-10 flex-1 flex-col items-center">
              <div className="flex w-full max-w-10 grow flex-col-reverse justify-start">
                {STATUSES.map((key) =>
                  day[key] ? (
                    <button
                      key={key}
                      type="button"
                      title={`${fmtIsoDate(day.date)} · ${t(`reports.attendance.status.${key}`)}: ${day[key]}`}
                      onClick={() => onPick({ date: day.date, status: key })}
                      className={cn(
                        'w-full transition-opacity hover:opacity-80',
                        STATUS_COLOR[key],
                      )}
                      style={{ height: `${(day[key] / top) * 100}%` }}
                    />
                  ) : null,
                )}
              </div>
              <span className="mt-1 h-5 text-[10px] whitespace-nowrap text-hint">
                {fmtIsoDate(day.date).slice(0, 5)}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
        {STATUSES.map((key) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span className={cn('size-2.5 rounded-sm', STATUS_COLOR[key])} />
            {t(`reports.attendance.status.${key}`)}
          </span>
        ))}
      </div>
      <span className="text-[12px] text-secondary">{t('reports.attendance.drill.hint')}</span>
    </div>
  );
}

/** Hafta kunlari bo'yicha qatnashganlar foizi */
function WeekdayChart({ weekdays }) {
  const { t, i18n } = useTranslation('common');
  return (
    <div className="flex h-[220px] items-end gap-3 border-b border-line">
      {weekdays.map((row) => (
        <div
          key={row.weekday}
          className="flex h-full flex-1 flex-col items-center justify-end gap-1"
        >
          <span className="text-[11px] font-semibold tabular-nums">
            {fmtPct(row.rate, i18n.language).replace(',', '.')}
          </span>
          <span
            className="block w-full max-w-12 shrink-0 rounded-t-md bg-brand"
            style={{ height: Math.round((Math.max(2, row.rate) / 100) * 160) }}
          />
          <span className="h-5 text-[11px] text-secondary">
            {t(`reports.attendance.weekdayShort.${row.weekday}`)}
          </span>
        </div>
      ))}
    </div>
  );
}

const Rate = ({ value }) => {
  const { i18n } = useTranslation();
  return (
    <span
      className={cn(
        'font-semibold tabular-nums',
        value >= 85 ? 'text-text-positive' : value >= 70 ? 'text-text-warning' : 'text-text-danger',
      )}
    >
      {fmtPct(value, i18n.language).replace(',', '.')}
    </span>
  );
};

/** Oddiy jadval (sarlavha + qatorlar) */
function Table({ head, rows, empty }) {
  if (!rows.length)
    return <div className="py-10 text-center text-[13px] text-secondary">{empty}</div>;
  return (
    <div className="thin-scrollbar overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="text-[12px] text-secondary">
            {head.map((cell, index) => (
              <th
                key={index}
                className={cn(
                  'border-b border-line px-2 py-2 font-semibold whitespace-nowrap',
                  index === 0 ? 'text-start' : 'text-end',
                )}
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="hover:bg-row-hover">
              {row.cells.map((cell, index) => (
                <td
                  key={index}
                  className={cn(
                    'border-b border-line px-2 py-2 align-middle',
                    index === 0 ? 'text-start' : 'text-end tabular-nums',
                  )}
                >
                  {cell ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Hisobotlar → Davomat hisoboti (prod `/reports/attendance`) */
export default function AttendanceReportPage() {
  const { t, i18n } = useTranslation(['common', 'attendance-history']);
  const branchId = useBranchId();
  const defaults = useMemo(() => monthRange(), []);
  const [params, setParams] = useUrlParams(defaults);
  const range = { date_from: params.date_from, date_to: params.date_to };
  const { data, isLoading } = useAttendanceReport(branchId, range);
  const [tab, setTab] = useState('groups');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState([]);
  const [teacherFilter, setTeacherFilter] = useState([]);
  const [drill, setDrill] = useState(null);
  const [exporting, setExporting] = useState(false);
  const drillParams = drill ? { ...drill, date_from: drill.date, date_to: drill.date } : null;
  const { data: drillRows, isLoading: drillLoading } = useAttendanceStudents(branchId, drillParams);
  const summary = data?.summary;
  const pct = (value) => fmtPct(value, i18n.language);
  const a = (key, options) => t(`reports.attendance.${key}`, options);

  const exportExcel = async () => {
    setExporting(true);
    try {
      const blob = await reportsService.exportAttendance(branchId, range);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `davomat-${range.date_from}-${range.date_to}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t('common:error'));
    } finally {
      setExporting(false);
    }
  };

  const needle = search.trim().toLowerCase();
  const has = (value) =>
    !needle ||
    String(value ?? '')
      .toLowerCase()
      .includes(needle);
  const groupOk = (id) => !groupFilter.length || groupFilter.includes(id);
  const teacherOfGroup = useMemo(
    () => Object.fromEntries((data?.groups ?? []).map((g) => [g.id, g.teacher_id])),
    [data],
  );
  const teacherOk = (id) => !teacherFilter.length || teacherFilter.includes(id);

  const groups = (data?.groups ?? []).filter(
    (row) =>
      groupOk(row.id) && teacherOk(row.teacher_id) && (has(row.name) || has(row.teacher_name)),
  );
  const teachers = (data?.teachers ?? []).filter((row) => teacherOk(row.id) && has(row.name));
  const absentees = (data?.absentees ?? []).filter(
    (row) =>
      groupOk(row.group_id) &&
      teacherOk(teacherOfGroup[row.group_id]) &&
      (has(row.student_name) || has(row.group_name) || has(row.phone)),
  );
  const lateMarked = (data?.late_marked ?? []).filter(
    (row) => groupOk(row.group_id) && teacherOk(row.teacher_id) && has(row.group_name),
  );
  const removed = (data?.removed_absent ?? []).filter(
    (row) =>
      groupOk(row.group_id) &&
      teacherOk(row.teacher_id) &&
      (has(row.student_name) || has(row.group_name)),
  );
  const studentLink = (id, name) => (
    <Link
      to={branchPath(branchId, `${BRANCH_PAGES.students}/${id}`)}
      className="font-semibold hover:underline"
    >
      {name}
    </Link>
  );
  const groupLink = (id, name) => (
    <Link to={branchPath(branchId, `${BRANCH_PAGES.groups}/${id}`)} className="hover:underline">
      {name}
    </Link>
  );
  const statusText = (key) => a(`status.${key}`);

  const tabs = [
    ['groups', a('tabs.groups'), data?.groups.length ?? 0],
    ['teachers', a('tabs.teachers'), data?.teachers.length ?? 0],
    ['absentees', a('tabs.absentees'), data?.absentees.length ?? 0],
    ['lateMarked', a('tabs.lateMarked'), summary?.late_marked ?? 0],
    ['removedAbsent', a('tabs.removedAbsent'), data?.removed_absent.length ?? 0],
  ];
  const countHead = [
    a('columns.students'),
    a('columns.lessons'),
    a('status.present'),
    a('status.late'),
    a('status.absent'),
    a('status.excused'),
    a('columns.unmarked'),
    a('status.late_marked'),
    a('columns.markedRate'),
    a('columns.rate'),
  ];
  const countCells = (row) => [
    row.students,
    row.lessons,
    row.present || '—',
    row.late || '—',
    row.absent || '—',
    row.excused || '—',
    row.unmarked || '—',
    row.late_marked || '—',
    <Rate key="m" value={row.marked_rate} />,
    <Rate key="r" value={row.rate} />,
  ];

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        icon={CircleCheck}
        title={a('title')}
        subtitle={`${fmtIsoDate(range.date_from).replaceAll('.', '-')} — ${fmtIsoDate(range.date_to).replaceAll('.', '-')}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeSwitcher
              value={{ from: parseIsoDate(range.date_from), to: parseIsoDate(range.date_to) }}
              onChange={({ from, to }) =>
                setParams({ date_from: toIsoDate(from), date_to: toIsoDate(to) })
              }
            />
            <Button size="head" loading={exporting} onClick={exportExcel}>
              {!exporting && <Upload size={16} />}
              {a('exportExcel')}
            </Button>
          </div>
        }
      />

      {isLoading && !data ? (
        <div className="flex justify-center py-16">
          <Spinner className="size-7" />
        </div>
      ) : !summary || summary.marked + summary.unmarked === 0 ? (
        <div className="rounded-2xl border border-dashed border-line py-16 text-center text-[13px] text-secondary">
          {a('empty')}
        </div>
      ) : (
        <>
          <StatGrid columns={4}>
            <StatCard
              icon={ListChecks}
              tone="utility"
              label={a('summary.cardMarked')}
              value={pct(summary.marked_rate)}
              meter={summary.marked_rate}
              meterTone="utility"
              footer={`${a('summary.markedShort', { n: summary.marked })} · ${a('summary.emptyShort', { n: summary.unmarked })}`}
            />
            <StatCard
              icon={CircleCheck}
              tone="positive"
              colorValue
              label={a('summary.cardAttended')}
              value={pct(summary.rate)}
              meter={summary.rate}
              meterTone="positive"
              footer={`${summary.attended} ${a('summary.marksSuffix')}`}
            />
            <StatCard
              icon={UserX}
              tone="danger"
              colorValue
              label={a('summary.cardMissed')}
              value={pct(summary.missed_rate)}
              meter={summary.missed_rate}
              meterTone="danger"
              footer={`${summary.missed} ${a('summary.marksSuffix')}`}
            />
            <StatCard
              icon={History}
              tone="warning"
              label={a('summary.cardLateMarked')}
              value={pct(summary.late_marked_pct)}
              meter={summary.late_marked_pct}
              meterTone="warning"
              footer={`${summary.late_marked} ${a('summary.marksSuffix')}`}
            />
          </StatGrid>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard
              icon={CircleCheck}
              tone="positive"
              title={a('summary.attended')}
              count={summary.attended}
            >
              <div className="flex flex-col gap-4">
                <ShareRow
                  label={statusText('present')}
                  count={summary.present}
                  pct={summary.present_pct}
                  tone="bg-positive"
                />
                <ShareRow
                  label={statusText('late')}
                  count={summary.late}
                  pct={summary.late_pct}
                  tone="bg-warning"
                />
              </div>
            </SectionCard>
            <SectionCard
              icon={CircleX}
              tone="danger"
              title={a('summary.missed')}
              count={summary.missed}
            >
              <div className="flex flex-col gap-4">
                <ShareRow
                  label={statusText('absent')}
                  count={summary.absent}
                  pct={summary.absent_pct}
                  tone="bg-danger"
                />
                <ShareRow
                  label={statusText('excused')}
                  count={summary.excused}
                  pct={summary.excused_pct}
                  tone="bg-[var(--sh-text-info)]"
                />
              </div>
            </SectionCard>
            <SectionCard
              icon={History}
              tone="warning"
              title={a('lateMarked.title')}
              count={summary.late_marked}
            >
              <div className="flex flex-col gap-4">
                <ShareRow
                  label={a('lateMarked.nextDay')}
                  count={summary.late_marked_split.next_day}
                  pct={
                    summary.marked ? (summary.late_marked_split.next_day / summary.marked) * 100 : 0
                  }
                  tone="bg-[var(--sh-text-utility)]"
                />
                <ShareRow
                  label={a('lateMarked.d2_7')}
                  count={summary.late_marked_split.d2_7}
                  pct={summary.marked ? (summary.late_marked_split.d2_7 / summary.marked) * 100 : 0}
                  tone="bg-[var(--sh-text-utility)]"
                />
                <ShareRow
                  label={a('lateMarked.d8plus')}
                  count={summary.late_marked_split.d8plus}
                  pct={
                    summary.marked ? (summary.late_marked_split.d8plus / summary.marked) * 100 : 0
                  }
                  tone="bg-[var(--sh-text-utility)]"
                />
                <span className="text-[12px] text-secondary">{a('lateMarked.hint')}</span>
              </div>
            </SectionCard>
            <SectionCard
              icon={Pencil}
              title={t('attendance-history:report.title')}
              count={summary.edited_total}
              actions={
                <Link to={branchPath(branchId, `${BRANCH_PAGES.groups}`)}>
                  <Button variant="flat" size="m">
                    <ArrowRight size={14} />
                    {t('attendance-history:report.all')}
                  </Button>
                </Link>
              }
            >
              {summary.edited_by_author.length ? (
                <div className="flex flex-col gap-2">
                  {summary.edited_by_author.map((row) => (
                    <div key={row.author_name} className="flex items-center gap-2 text-[13px]">
                      <Avatar name={row.author_name} size="s" />
                      <span className="grow">{row.author_name}</span>
                      <span className="font-semibold tabular-nums">{row.count}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <span className="text-[13px] text-secondary">{a('noMatch')}</span>
              )}
            </SectionCard>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-secondary">
            <span>
              {a('cards.lessons')}: <b className="text-primary">{summary.lessons_held}</b>
            </span>
            <span>
              {a('cards.groups')}: <b className="text-primary">{summary.groups_count}</b>
            </span>
            <span>
              {a('cards.students')}: <b className="text-primary">{summary.students_count}</b>
            </span>
            <span>
              {a('cards.marks')}: <b className="text-primary">{summary.total_marks}</b>
            </span>
          </div>

          <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <SectionCard icon={ClipboardCheck} title={a('charts.dailyTitle')}>
              <DailyChart daily={data.daily} onPick={setDrill} />
            </SectionCard>
            <SectionCard icon={CircleCheck} tone="positive" title={a('charts.weekdayTitle')}>
              <WeekdayChart weekdays={data.weekdays} />
            </SectionCard>
          </div>

          {drill && (
            <SectionCard
              title={`${fmtIsoDate(drill.date)} · ${statusText(drill.status)}`}
              count={drillRows?.length}
              actions={
                <Button variant="flat" size="m" onClick={() => setDrill(null)}>
                  {a('drill.close')}
                </Button>
              }
            >
              {drillLoading ? (
                <div className="flex justify-center py-6">
                  <Spinner className="size-5" />
                </div>
              ) : (
                <Table
                  head={[a('columns.student'), a('columns.group'), a('columns.phone')]}
                  empty={a('drill.empty')}
                  rows={(drillRows ?? []).map((row) => ({
                    key: `${row.student_id}-${row.group_id}`,
                    cells: [
                      studentLink(row.student_id, row.student_name),
                      groupLink(row.group_id, row.group_name),
                      formatPhone(row.phone),
                    ],
                  }))}
                />
              )}
            </SectionCard>
          )}

          <SectionCard
            tabs={
              <div className="flex flex-wrap gap-1">
                {tabs.map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={cn(
                      'h-8 rounded-lg px-3 text-[13px] transition-colors',
                      tab === key ? 'bg-selection font-semibold text-text-brand' : 'hover:bg-hover',
                    )}
                  >
                    {label} ({count})
                  </button>
                ))}
              </div>
            }
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="w-[200px]">
                <Select
                  size="m"
                  multiple
                  value={groupFilter}
                  onChange={setGroupFilter}
                  placeholder={a('filters.group')}
                  options={(data.groups ?? []).map((g) => ({ value: g.id, label: g.name }))}
                />
              </span>
              <span className="w-[200px]">
                <Select
                  size="m"
                  multiple
                  value={teacherFilter}
                  onChange={setTeacherFilter}
                  placeholder={a('filters.teacher')}
                  options={(data.teachers ?? []).map((row) => ({ value: row.id, label: row.name }))}
                />
              </span>
              <span className="w-[280px]">
                <TextInput
                  size="m"
                  value={search}
                  placeholder={a('searchPlaceholder')}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </span>
            </div>
            {tab === 'groups' && (
              <Table
                head={[`${a('columns.group')} · ${a('columns.teacher')}`, ...countHead]}
                empty={a('noMatch')}
                rows={groups.map((row) => ({
                  key: row.id,
                  cells: [
                    <span key="n" className="flex flex-col">
                      {groupLink(row.id, row.name)}
                      <span className="text-[12px] text-secondary">{row.teacher_name}</span>
                    </span>,
                    ...countCells(row),
                  ],
                }))}
              />
            )}
            {tab === 'teachers' && (
              <Table
                head={[a('columns.teacher'), a('columns.groupsCount'), ...countHead]}
                empty={a('noMatch')}
                rows={teachers.map((row) => ({
                  key: row.id,
                  cells: [row.name, row.groups_count, ...countCells(row)],
                }))}
              />
            )}
            {tab === 'absentees' && (
              <>
                <span className="mb-2 block text-[12px] text-secondary">{a('absenteesHint')}</span>
                <Table
                  head={[
                    a('columns.student'),
                    a('columns.phone'),
                    a('columns.group'),
                    a('status.absent'),
                    a('columns.streak'),
                    a('columns.lastAbsent'),
                  ]}
                  empty={a('noMatch')}
                  rows={absentees.map((row) => ({
                    key: `${row.student_id}-${row.group_id}`,
                    cells: [
                      studentLink(row.student_id, row.student_name),
                      formatPhone(row.phone),
                      groupLink(row.group_id, row.group_name),
                      row.missed,
                      <span
                        key="s"
                        className={cn('font-semibold', row.streak >= 3 && 'text-text-danger')}
                      >
                        {row.streak}
                      </span>,
                      fmtIsoDate(row.last_absent_date),
                    ],
                  }))}
                />
              </>
            )}
            {tab === 'lateMarked' && (
              <Table
                head={[
                  a('columns.date'),
                  a('columns.group'),
                  a('columns.teacher'),
                  a('columns.marks'),
                  a('columns.markedOn'),
                  a('columns.delayDays'),
                  a('columns.markedBy'),
                ]}
                empty={a('lateMarked.empty')}
                rows={lateMarked.map((row) => ({
                  key: `${row.group_id}-${row.date}-${row.marked_on}`,
                  cells: [
                    fmtIsoDate(row.date),
                    groupLink(row.group_id, row.group_name),
                    row.teacher_name,
                    row.total_marks,
                    fmtIsoDate(row.marked_on),
                    row.delay_days,
                    row.marked_by,
                  ],
                }))}
              />
            )}
            {tab === 'removedAbsent' && (
              <>
                <span className="mb-2 block text-[12px] text-secondary">
                  {a('removedAbsentHint')}
                </span>
                <Table
                  head={[
                    a('columns.student'),
                    a('columns.phone'),
                    a('columns.group'),
                    a('columns.teacher'),
                    a('columns.leftDate'),
                    a('columns.lastMark'),
                  ]}
                  empty={a('noMatch')}
                  rows={removed.map((row) => ({
                    key: `${row.student_id}-${row.group_id}`,
                    cells: [
                      studentLink(row.student_id, row.student_name),
                      formatPhone(row.phone),
                      groupLink(row.group_id, row.group_name),
                      row.teacher_name,
                      fmtIsoDate(row.left_date),
                      `${statusText(row.last_status)} · ${fmtIsoDate(row.last_date)}`,
                    ],
                  }))}
                />
              </>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}
