import { Banknote, CalendarRange, PiggyBank, TrendingUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Spinner } from '@/components/ui/Spinner';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { useStudentLtv } from '@/hooks/useStudentDetail';
import { formatNumber } from '@/utils/number';

/** Ustoz davrlari ranglari (prod Xe) */
const PERIOD_TONES = [
  'sh-tone_info',
  'sh-tone_brand',
  'sh-tone_teal',
  'sh-tone_orange',
  'sh-tone_pink',
];

/** "2026-12" → "Dek 26" */
function useMonthLabel() {
  const { t } = useTranslation('student');
  const short = t('groupsTab.monthsShort', { returnObjects: true });
  return (value) => {
    const [year, month] = value.split('-').map(Number);
    return `${Array.isArray(short) ? short[month - 1] : month} ${String(year).slice(2)}`;
  };
}

/** "LTV" tabi (prod Cr): o'quvchi markazga qancha olib keldi */
export function LtvTab({ student }) {
  const { t } = useTranslation('oquv');
  const monthLabel = useMonthLabel();
  const { data, isLoading } = useStudentLtv(student.id);

  if (isLoading || !data) {
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  }

  const money = Boolean(data.can?.money);
  const months = [
    ...new Set([...(data.charge_months ?? []), ...Object.keys(data.payments_by_month ?? {})]),
  ].sort();
  const periodOf = new Map();
  data.teacher_periods.forEach((period, index) =>
    period.months.forEach((month) => periodOf.set(month, index)),
  );

  if (!months.length) {
    return <div className="py-6 text-center text-secondary">{t('student.noData')}</div>;
  }

  const columns = (money && data.can.net ? 3 : money ? 2 : 1) + (money && data.expected ? 1 : 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col">
        <b>{t('student.title')}</b>
        <span className="text-xs text-secondary">
          {t('student.since', { date: monthLabel(months[0]) })}
        </span>
      </div>

      <StatGrid columns={columns}>
        {money && (
          <StatCard
            icon={Banknote}
            label={t('student.paid')}
            value={formatNumber(data.paid)}
            unit={t('common.som')}
            footer={t('student.paidHint', { count: data.months_count })}
          />
        )}
        {money && data.can.net && (
          <StatCard
            icon={PiggyBank}
            tone="positive"
            label={t('student.net')}
            value={formatNumber(data.net ?? 0)}
            unit={t('common.som')}
            footer={data.net_exact ? t('student.netHint') : t('student.netApprox')}
          />
        )}
        <StatCard
          icon={CalendarRange}
          tone="info"
          label={t('student.months')}
          value={data.months_count}
          unit={t('common.monthsUnit')}
          footer={t('student.monthsHint')}
        />
        {money && data.expected && (
          <StatCard
            icon={TrendingUp}
            tone="utility"
            label={t('student.expected')}
            value={data.expected.value === null ? '—' : `≈ ${formatNumber(data.expected.value)}`}
            unit={data.expected.value === null ? undefined : t('common.som')}
            footer={
              data.expected.value === null
                ? t('student.expectedNone', { value: data.expected.half_life_min })
                : t('student.expectedHint', { months: data.expected.remaining_months })
            }
          />
        )}
      </StatGrid>

      <div className="flex flex-col gap-2">
        <span className="text-xs text-secondary">{t('student.byMonth')}</span>
        <div className="flex flex-wrap gap-1.5">
          {months.map((month) => {
            const amount = data.payments_by_month?.[month];
            const index = periodOf.get(month);
            return (
              <div
                key={month}
                className={`sh-tone ${index === undefined ? 'sh-tone_neutral' : PERIOD_TONES[index % PERIOD_TONES.length]} flex min-w-[64px] flex-col items-center rounded-lg bg-[var(--tone-soft)] px-2 py-1.5`}
                title={
                  index === undefined
                    ? undefined
                    : (data.teacher_periods[index].teacher_name ?? undefined)
                }
              >
                <b className="text-[var(--tone)] tabular-nums">
                  {money ? (amount ? formatNumber(Math.round(amount / 1000)) : '—') : '✓'}
                </b>
                <span className="text-[11px] text-secondary">{monthLabel(month)}</span>
              </div>
            );
          })}
        </div>
        {money && <span className="text-[11px] text-secondary">× 1 000 {t('common.som')}</span>}
      </div>

      {data.teacher_periods.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-secondary">{t('student.periods')}</span>
          {data.teacher_periods.map((period, index) => (
            <div
              key={`${period.teacher_id}-${period.group_id}`}
              className="flex flex-wrap items-center gap-2 text-[13px]"
            >
              <i
                className={`sh-tone ${PERIOD_TONES[index % PERIOD_TONES.length]} inline-block size-3 rounded bg-[var(--tone)]`}
              />
              <b>{period.teacher_name ?? '—'}</b>
              <span className="text-secondary">
                {period.group_name} · {monthLabel(period.months[0])}
                {period.months.length > 1
                  ? ` – ${monthLabel(period.months[period.months.length - 1])}`
                  : ''}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
