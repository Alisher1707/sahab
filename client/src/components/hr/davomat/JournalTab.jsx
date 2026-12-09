import { useTranslation } from 'react-i18next';

import { MonthPicker } from '@/components/ui/MonthPicker';
import { Spinner } from '@/components/ui/Spinner';
import { useDavomatJournal } from '@/hooks/useDavomat';
import { cn } from '@/utils/cn';

import { PersonCell } from './parts';
import { TONE_CELL, useDuration } from './davomatUtils';

const ATTENDED = new Set(['present', 'late', 'left', 'no_out', 'recheck', 'extra']);

/** Katak ko'rinishi (prod `Bt`): butun katak yoki ikkiga bo'lingan (tepasi — kelish, pasti — ketish) */
function cellView(cell, t) {
  if (!cell || cell.s === 'future' || cell.s === 'waiting') return { kind: 'empty' };
  if (cell.s === 'off')
    return {
      kind: 'whole',
      text: cell.r === 'holiday' ? t('journal.holidayShort') : t('journal.offShort'),
      tone: 'nm',
    };
  if (cell.s === 'absent') return { kind: 'whole', text: '×', tone: 'er' };
  if (cell.s === 'excused') return { kind: 'whole', text: 'S', tone: 'in' };
  if (cell.s === 'not_yet') return { kind: 'whole', text: '', tone: 'nm' };
  if (!ATTENDED.has(cell.s)) return { kind: 'whole', text: '', tone: 'nm' };
  const late = cell.l > 0;
  return {
    kind: 'split',
    arrive: { text: late ? String(cell.l) : '✓', tone: cell.x ? 'ut' : late ? 'wr' : 'ok' },
    leave:
      cell.s === 'no_out'
        ? { text: '?', tone: 'wr' }
        : cell.o
          ? cell.e > 0
            ? { text: String(cell.e), tone: 'wr' }
            : { text: '✓', tone: 'ok' }
          : { text: '', tone: null },
  };
}

export function JournalCell({ cell, date }) {
  const { t } = useTranslation('davomat');
  const view = cellView(cell, t);
  const tip =
    cell && cell.in
      ? [
          t('journal.tip', {
            date: date.split('-').reverse().join('.'),
            in: cell.in,
            out: cell.out ?? '—',
          }),
          cell.l ? t('journal.tipLate', { n: cell.l }) : '',
          cell.e ? t('journal.tipEarly', { n: cell.e }) : '',
        ]
          .filter(Boolean)
          .join(' · ')
      : cell?.s === 'off'
        ? t(`journal.offReason.${cell.r ?? 'rest'}`)
        : undefined;
  if (view.kind === 'empty') return <span className="block h-9 w-8" />;
  if (view.kind === 'whole')
    return (
      <span
        title={tip}
        className={cn(
          'flex h-9 w-8 items-center justify-center rounded-md text-[12px] font-semibold',
          TONE_CELL[view.tone],
        )}
      >
        {view.text}
      </span>
    );
  return (
    <span
      title={tip}
      className="flex h-9 w-8 flex-col overflow-hidden rounded-md text-[11px] font-semibold"
    >
      <span className={cn('flex flex-1 items-center justify-center', TONE_CELL[view.arrive.tone])}>
        {view.arrive.text}
      </span>
      <span
        className={cn(
          'flex flex-1 items-center justify-center border-t border-[var(--sh-base-bg)]',
          view.leave.tone ? TONE_CELL[view.leave.tone] : 'bg-generic',
        )}
      >
        {view.leave.text}
      </span>
    </span>
  );
}

const LEGEND = [
  ['ok', 'legendOk'],
  ['wr', 'legendLate'],
  ['er', 'legendAbsent'],
  ['in', 'legendExcused'],
  ['ut', 'legendSuspicious'],
  ['nm', 'legendOff'],
];

/** "Jurnal" tabi (prod `Ft`): oy bo'yicha xodimlar × kunlar jadvali */
export function JournalTab({ filter, month, onMonth }) {
  const { t } = useTranslation('davomat');
  const duration = useDuration();
  const { data, isLoading } = useDavomatJournal(month, filter);
  const journal = data?.data;
  const [year, monthNo] = month.split('-').map(Number);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <MonthPicker
          value={{ year, month: monthNo - 1 }}
          onChange={(value) => onMonth(`${value.year}-${String(value.month + 1).padStart(2, '0')}`)}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-secondary">
          {LEGEND.map(([tone, key]) => (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span className={cn('size-3 rounded-sm', TONE_CELL[tone])} />
              {t(`journal.${key}`)}
            </span>
          ))}
          <span>{t('journal.legendSplit')}</span>
        </div>
      </div>
      {isLoading && !journal ? (
        <Spinner className="m-auto block size-6" />
      ) : !journal?.rows.length ? (
        <div className="py-10 text-center text-[13px] text-secondary">{t('journal.empty')}</div>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="border-separate border-spacing-0.5">
            <thead>
              <tr className="text-[11px] text-secondary">
                <th className="sticky start-0 z-[1] min-w-[200px] bg-[var(--sh-base-bg)] px-2 text-start font-medium">
                  {t('journal.colPerson')}
                </th>
                {journal.dates.map((date) => (
                  <th key={date} className="w-8 text-center font-medium tabular-nums">
                    {date.slice(8, 10)}
                  </th>
                ))}
                <th className="px-2 text-end font-medium">{t('journal.came')}</th>
                <th className="px-2 text-end font-medium">{t('journal.late')}</th>
                <th className="px-2 text-end font-medium">{t('journal.worked')}</th>
              </tr>
            </thead>
            <tbody>
              {journal.rows.map((row) => (
                <tr key={row.person.user_id}>
                  <td className="sticky start-0 z-[1] bg-[var(--sh-base-bg)] px-2 py-1 text-[13px]">
                    <PersonCell person={row.person} />
                  </td>
                  {journal.dates.map((date) => (
                    <td key={date}>
                      <JournalCell cell={row.days[date]} date={date} />
                    </td>
                  ))}
                  <td className="px-2 text-end text-[13px] font-semibold tabular-nums">
                    {row.totals.came}
                  </td>
                  <td className="px-2 text-end text-[13px] tabular-nums">
                    {row.totals.late ? (
                      <span className="text-text-warning">
                        {row.totals.late} · {duration(row.totals.late_minutes)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-2 text-end text-[13px] whitespace-nowrap tabular-nums">
                    {duration(row.totals.worked)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
