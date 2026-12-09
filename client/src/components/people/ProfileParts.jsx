import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { JournalCell } from '@/components/hr/davomat/JournalTab';
import { useDuration } from '@/components/hr/davomat/davomatUtils';
import { MonthPicker } from '@/components/ui/MonthPicker';
import { Spinner } from '@/components/ui/Spinner';
import { useMonthAttendance } from '@/hooks/usePeople';
import { useToday } from '@/hooks/useToday';
import { toYearMonth } from '@/utils/date';

/** Profil yon kartasi (prod "Ma'lumot") */
export function InfoCard({ title, children }) {
  return (
    <section className="sh-card min-w-0">
      <div className="sh-card__body flex flex-col gap-3 pt-4">
        <h3 className="m-0 text-[15px] font-semibold">{title}</h3>
        {children}
      </div>
    </section>
  );
}

export function InfoRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[13px]">
      <span className="text-secondary">{label}</span>
      <span className="min-w-0 truncate text-end font-medium">{children}</span>
    </div>
  );
}

export function EmptyText({ children }) {
  return <div className="py-10 text-center text-[13px] text-secondary">{children}</div>;
}

const monthKey = ({ year, month }) => `${year}-${String(month + 1).padStart(2, '0')}`;

/** Bitta odamning oylik davomati (HR → Davomat jurnalidagi qator). `personKey`: t.<id> | u.<id> */
export function MonthAttendance({ personKey }) {
  const { t } = useTranslation('davomat');
  const today = useToday();
  const duration = useDuration();
  const [month, setMonth] = useState(() => toYearMonth(today));
  const { data, isLoading, isError } = useMonthAttendance(personKey, monthKey(month));

  return (
    <div className="flex flex-col gap-3">
      <MonthPicker value={month} onChange={setMonth} className="self-start" />
      {isLoading ? (
        <Spinner className="m-auto block size-6" />
      ) : isError || !data ? (
        <EmptyText>{t('journal.empty')}</EmptyText>
      ) : (
        <>
          <div className="thin-scrollbar overflow-x-auto">
            <table className="border-separate border-spacing-0.5">
              <thead>
                <tr className="text-[11px] text-secondary">
                  {data.dates.map((date) => (
                    <th key={date} className="w-8 text-center font-medium tabular-nums">
                      {date.slice(8, 10)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {data.dates.map((date) => (
                    <td key={date}>
                      <JournalCell cell={data.days[date]} date={date} />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
            <span className="text-secondary">
              {t('journal.came')}: <b className="text-primary">{data.totals.came}</b>
            </span>
            <span className="text-secondary">
              {t('journal.late')}:{' '}
              <b className="text-primary">
                {data.totals.late
                  ? `${data.totals.late} · ${duration(data.totals.late_minutes)}`
                  : '—'}
              </b>
            </span>
            <span className="text-secondary">
              {t('journal.worked')}: <b className="text-primary">{duration(data.totals.worked)}</b>
            </span>
          </div>
        </>
      )}
    </div>
  );
}
