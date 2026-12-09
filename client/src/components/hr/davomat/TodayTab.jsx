import { PenLine, Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { TextInput } from '@/components/ui/TextInput';
import { useDavomatToday } from '@/hooks/useDavomat';
import { cn } from '@/utils/cn';

import { ManualModal } from './ManualModal';
import { Dot, PersonCell, StatusBadge } from './parts';
import { td, th, timeOf } from './davomatUtils';

const CARDS = [
  { key: 'in_work', tone: 'ok' },
  { key: 'late', tone: 'wr' },
  { key: 'not_yet', tone: 'nm' },
  { key: 'absent', tone: 'er' },
  { key: 'excused', tone: 'in' },
  { key: 'suspicious', tone: 'ut' },
];

/** Karta bosilganda ro'yxat filtri (prod `da`) */
function matches(row, card) {
  if (!card) return true;
  const status = row.summary.status;
  switch (card) {
    case 'in_work':
      return ['present', 'late', 'extra'].includes(status);
    case 'late':
      return row.summary.late_minutes > 0;
    case 'not_yet':
      return status === 'not_yet' || status === 'recheck';
    case 'absent':
      return status === 'absent';
    case 'excused':
      return status === 'excused' || status === 'outside';
    case 'suspicious':
      return row.trust?.trust === 'suspicious';
    default:
      return true;
  }
}

/** Kutilgan vaqt matni: jadval, erkin vaqt, soat normasi yoki darslar */
function Expected({ summary }) {
  const { t } = useTranslation('davomat');
  if (summary.mode === 'free') return <span className="text-secondary">{t('today.free')}</span>;
  if (summary.mode === 'hours')
    return <span className="text-secondary">{t('today.hours', { h: summary.hours })}</span>;
  return (
    <span className="flex flex-col">
      <span className="tabular-nums">
        {summary.expected_start}–{summary.expected_end}
      </span>
      {summary.mode === 'lessons' && summary.blocks[0] && (
        <span className="text-[12px] text-secondary">
          {t('today.lessonFirst', { t: summary.blocks[0].start })}
        </span>
      )}
    </span>
  );
}

/** "Bugun" tabi (prod `xa`): holat kartalari, kutilganlar ro'yxati, qo'lda belgilash */
export function TodayTab({ filter }) {
  const { t } = useTranslation('davomat');
  const { data, isLoading } = useDavomatToday(filter);
  const [card, setCard] = useState(null);
  const [search, setSearch] = useState('');
  const [manual, setManual] = useState(null);
  const today = data?.data;
  if (isLoading && !today) return <Spinner className="m-auto block size-6" />;
  const cards = today?.cards ?? {};
  const needle = search.trim().toLowerCase();
  const rows = (today?.rows ?? []).filter(
    (row) =>
      matches(row, card) &&
      (!needle ||
        `${row.person.name} ${row.branch ?? ''} ${row.person.role}`.toLowerCase().includes(needle)),
  );
  const sub = (key) =>
    key === 'in_work'
      ? cards.avg_arrival
        ? t('cards.in_workSub', { t: cards.avg_arrival })
        : ''
      : key === 'late'
        ? t('cards.lateSub', { m: cards.late_minutes ?? 0 })
        : t(`cards.${key}Sub`);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
        {CARDS.map(({ key, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => setCard(card === key ? null : key)}
            className={cn(
              'flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2.5 text-start transition-colors hover:bg-simple-hover',
              card === key && 'border-line-brand shadow-[inset_0_0_0_1px_var(--sh-line-brand)]',
            )}
          >
            <span className="flex items-center gap-1.5 text-[13px] font-medium">
              <Dot tone={tone} />
              {t(`cards.${key}`)}
            </span>
            <span className="text-2xl leading-[30px] font-semibold tabular-nums">
              {cards[key] ?? 0}
            </span>
            <span className="truncate text-xs text-secondary">{sub(key)}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[15px] font-semibold">
          {t('today.expected', { n: today?.expected_count ?? 0 })}
        </span>
        <span className="text-[13px] text-secondary">{t('today.expectedHint')}</span>
        <div className="ms-auto flex items-center gap-2">
          <span className="w-60 shrink-0">
            <TextInput
              size="l"
              value={search}
              startIcon={<Search size={14} />}
              placeholder={t('filters.search')}
              onChange={(event) => setSearch(event.target.value)}
            />
          </span>
          <Button size="l" onClick={() => setManual('')}>
            <PenLine size={14} />
            {t('today.manual')}
          </Button>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="py-10 text-center text-[13px] text-secondary">{t('today.empty')}</div>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {[
                  'colPerson',
                  'colBranch',
                  'colExpected',
                  'colIn',
                  'colOut',
                  'colStatus',
                  'colCheck',
                  'colNote',
                ].map((key) => (
                  <th key={key} className={th}>
                    {t(`today.${key}`)}
                  </th>
                ))}
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.person.user_id} className="hover:bg-row-hover">
                  <td className={td}>
                    <PersonCell person={row.person} />
                  </td>
                  <td className={cn(td, 'text-secondary')}>{row.branch ?? '—'}</td>
                  <td className={td}>
                    <Expected summary={row.summary} />
                  </td>
                  <td className={cn(td, 'tabular-nums')}>
                    {row.in ? (
                      <span title={row.in.by ?? undefined}>
                        {timeOf(row.in.at)}
                        {row.in.source === 'manual' && (
                          <span className="ms-1 text-[11px] text-hint">({t('trust.manual')})</span>
                        )}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={cn(td, 'tabular-nums')}>{row.out ? timeOf(row.out.at) : '—'}</td>
                  <td className={td}>
                    <StatusBadge status={row.summary.status} late={row.summary.late_minutes} />
                  </td>
                  <td className={td}>
                    {row.in ? (
                      <span
                        className={cn(
                          'text-[12px] font-medium',
                          row.trust.trust === 'suspicious'
                            ? 'text-text-utility'
                            : 'text-text-positive',
                        )}
                      >
                        {row.trust.manual ? t('trust.manual') : t(`trust.${row.trust.trust}`)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className={cn(td, 'max-w-[220px] truncate text-secondary')}>
                    {row.note || '—'}
                  </td>
                  <td className={cn(td, 'text-end')}>
                    <Button
                      variant="flat"
                      size="s"
                      iconOnly
                      title={t('today.manual')}
                      aria-label={t('today.manual')}
                      onClick={() => setManual(row.person.user_id)}
                    >
                      <PenLine size={14} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {manual !== null && (
        <ManualModal userId={manual || undefined} onClose={() => setManual(null)} />
      )}
    </div>
  );
}
