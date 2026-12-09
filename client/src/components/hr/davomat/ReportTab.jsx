import { useTranslation } from 'react-i18next';

import { DateRangeSwitcher } from '@/components/ui/DateRangeSwitcher';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Spinner } from '@/components/ui/Spinner';
import { useDavomatReport } from '@/hooks/useDavomat';
import { cn } from '@/utils/cn';
import { parseIsoDate, toIsoDate } from '@/utils/date';

import { td, th } from './davomatUtils';

const Kpi = ({ label, value, sub, tone }) => (
  <div className="flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2.5">
    <span className="text-[13px] text-secondary">{label}</span>
    <span className={cn('text-2xl leading-[30px] font-semibold tabular-nums', tone)}>
      {value ?? '—'}
    </span>
    {sub && <span className="truncate text-xs text-secondary">{sub}</span>}
  </div>
);

const pct = (value) => (value === null || value === undefined ? '—' : `${value}%`);

/** "Hisobot" tabi (prod `zt`): davr, kesim, ko'rsatkichlar, jadval, eng intizomli / ko'p kechikkanlar */
export function ReportTab({ filter, from, to, groupBy, onRange, onGroupBy }) {
  const { t } = useTranslation('davomat');
  const params = { ...filter, date_from: from, date_to: to, group_by: groupBy };
  const { data, isLoading } = useDavomatReport(params);
  const report = data?.data;
  const s = report?.summary;
  const roleLabel = (key) =>
    ({
      teacher: t('filters.teachers'),
      leadership: t('filters.leadership'),
      sales: t('filters.sales'),
      branch: t('filters.branch'),
    })[key] ?? key;
  const maxLate = Math.max(1, ...(report?.late_by_day ?? []).map((d) => d.count));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-[13px] text-secondary">{t('report.period')}</span>
        <DateRangeSwitcher
          value={{ from: parseIsoDate(from), to: parseIsoDate(to) }}
          onChange={(range) => onRange(toIsoDate(range.from), toIsoDate(range.to))}
        />
        <span className="ms-2 text-[13px] text-secondary">{t('report.groupBy')}</span>
        <SegmentedControl
          value={groupBy}
          onChange={onGroupBy}
          options={[
            { value: 'branch', label: t('report.byBranch') },
            { value: 'staff', label: t('report.byStaff') },
            { value: 'role', label: t('report.byRole') },
          ]}
        />
      </div>
      {isLoading && !report ? (
        <Spinner className="m-auto block size-6" />
      ) : !s?.expected ? (
        <div className="py-10 text-center text-[13px] text-secondary">{t('report.empty')}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
            <Kpi
              label={t('report.rate')}
              value={pct(s.rate)}
              sub={`${s.came} / ${s.expected}`}
              tone="text-text-positive"
            />
            <Kpi
              label={t('report.lateCount')}
              value={s.late_count}
              sub={t('units.min', { n: s.late_minutes })}
              tone={s.late_count ? 'text-text-warning' : undefined}
            />
            <Kpi label={t('report.avgArrival')} value={s.avg_arrival} />
            <Kpi label={t('report.early')} value={s.early} />
            <Kpi label={t('report.worked')} value={s.worked_hours} sub={t('units.hours')} />
            <Kpi
              label={t('report.absent')}
              value={s.absent}
              tone={s.absent ? 'text-text-danger' : undefined}
            />
            <Kpi label={t('report.noOut')} value={s.no_out} />
            <Kpi
              label={t('report.suspicious')}
              value={s.suspicious}
              tone={s.suspicious ? 'text-text-utility' : undefined}
            />
            <Kpi label={t('report.corrected')} value={s.corrected} />
          </div>
          <div className="thin-scrollbar overflow-x-auto rounded-xl border border-line">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  {[
                    'colLabel',
                    'colPeople',
                    'colRate',
                    'colLate',
                    'colAvg',
                    'colSuspicious',
                    'colWorked',
                  ].map((key) => (
                    <th key={key} className={th}>
                      {t(`report.${key}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {report.rows.map((row) => (
                  <tr key={row.key} className="hover:bg-row-hover">
                    <td className={cn(td, 'font-semibold')}>
                      {groupBy === 'role' ? roleLabel(row.label) : row.label}
                    </td>
                    <td className={cn(td, 'tabular-nums')}>{row.people}</td>
                    <td className={cn(td, 'tabular-nums')}>{pct(row.rate)}</td>
                    <td className={cn(td, 'tabular-nums')}>
                      {row.late_count
                        ? `${row.late_count} · ${t('units.min', { n: row.late_minutes })}`
                        : '—'}
                    </td>
                    <td className={cn(td, 'tabular-nums')}>{row.avg_arrival ?? '—'}</td>
                    <td className={cn(td, 'tabular-nums')}>{row.suspicious || '—'}</td>
                    <td className={cn(td, 'tabular-nums')}>{row.worked_hours}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
              <span className="text-[14px] font-semibold">{t('report.lateByDay')}</span>
              <div className="flex h-32 items-end gap-1">
                {report.late_by_day.map((day) => (
                  <span
                    key={day.date}
                    title={`${day.date.split('-').reverse().join('.')} · ${day.count}`}
                    className="flex-1 rounded-t-sm bg-warning"
                    style={{
                      height: `${(day.count / maxLate) * 100}%`,
                      minHeight: day.count ? 4 : 1,
                    }}
                  />
                ))}
              </div>
            </div>
            {[
              ['best', report.best],
              ['worst', report.worst],
            ].map(([key, list]) => (
              <div key={key} className="flex flex-col gap-2 rounded-xl border border-line p-3">
                <span className="text-[14px] font-semibold">{t(`report.${key}`)}</span>
                {list.length === 0 ? (
                  <span className="text-[13px] text-secondary">—</span>
                ) : (
                  list.map((row) => (
                    <div key={row.person.user_id} className="flex items-center gap-2 text-[13px]">
                      <span className="grow truncate">{row.person.name}</span>
                      <span className="text-secondary tabular-nums">{pct(row.rate)}</span>
                      <span
                        className={cn(
                          'w-16 text-end tabular-nums',
                          row.late_count ? 'text-text-warning' : 'text-text-positive',
                        )}
                      >
                        {row.late_count ? `${row.late_count} ×` : '0'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
