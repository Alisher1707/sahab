import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { FormModal } from '@/components/ui/FormModal';
import { useReportLeads } from '@/hooks/useMarketing';
import { cn } from '@/utils/cn';
import { formatDateDot } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

import { COLUMNS, money } from './reportUtils';

const HEAD = 'px-3 py-2 text-end text-[11.5px] font-medium whitespace-nowrap text-secondary';
const CELL = 'px-3 py-2 text-end whitespace-nowrap tabular-nums';

function Cell({ column, row, onNumber }) {
  const { t } = useTranslation('marketing-reports');
  const value = row[column.key];
  if (column.key === 'exact_share') {
    return <td className={cn(CELL, 'text-secondary')}>{value === null ? '—' : `${value}%`}</td>;
  }
  if (column.money) {
    return (
      <td className={CELL}>
        {money(value)}
        {column.key === 'spend' && row.unconverted && (
          <span className="ms-1 text-text-warning" title={t('unconverted.cellHint')}>
            *
          </span>
        )}
      </td>
    );
  }
  return (
    <td className={CELL}>
      {onNumber && value > 0 ? (
        <button
          type="button"
          onClick={() => onNumber(row, column.metric)}
          className="text-text-brand hover:underline"
        >
          {formatNumber(value)}
        </button>
      ) : (
        <span className={cn(value === 0 && 'text-hint')}>{formatNumber(value ?? 0)}</span>
      )}
    </td>
  );
}

/**
 * Ko'rsatkichlar jadvali (prod `Ue`): birinchi ustun — nom (bosilsa ichkariga), qolganlari — voronka.
 * `sections`: [{ title?, rows }] — "Reklama" / "Organik" kabi guruhlar.
 */
export function ReportTable({ firstHeader, sections, total, renderName, onNumber, empty }) {
  const { t } = useTranslation('marketing-reports');
  const hasRows = sections.some((section) => section.rows.length > 0);
  if (!hasRows) {
    return <div className="py-10 text-center text-[13px] text-secondary">{empty}</div>;
  }
  return (
    <div className="thin-scrollbar overflow-x-auto">
      <table className="w-full min-w-[980px] border-collapse text-[13px]">
        <thead>
          <tr>
            <th className={cn(HEAD, 'text-start')}>{firstHeader}</th>
            {COLUMNS.map((column) => (
              <th key={column.key} className={HEAD}>
                {t(`col.${column.key}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => (
            <SectionRows
              key={section.title ?? 'rows'}
              section={section}
              renderName={renderName}
              onNumber={onNumber}
            />
          ))}
          {total && (
            <tr className="border-t border-line-hover font-semibold">
              <td className="px-3 py-2">{t('total')}</td>
              {COLUMNS.map((column) => (
                <Cell key={column.key} column={column} row={total} onNumber={null} />
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function SectionRows({ section, renderName, onNumber }) {
  if (!section.rows.length) return null;
  return (
    <>
      {section.title && (
        <tr>
          <td
            colSpan={COLUMNS.length + 1}
            className="px-3 pt-3 pb-1 text-[11.5px] tracking-wide text-hint uppercase"
          >
            {section.title}
          </td>
        </tr>
      )}
      {section.rows.map((row) => (
        <tr key={row.id ?? row.key} className="border-t border-line hover:bg-simple-hover">
          <td className="max-w-[340px] px-3 py-2">{renderName(row)}</td>
          {COLUMNS.map((column) => (
            <Cell key={column.key} column={column} row={row} onNumber={onNumber} />
          ))}
        </tr>
      ))}
    </>
  );
}

/** Raqam bosilganda ochiladigan lidlar ro'yxati */
export function ReportLeadsModal({ title, filter, onClose }) {
  const { t } = useTranslation('marketing-reports');
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useReportLeads(filter);
  const pages = data?.pages ?? [];
  const leads = pages.flatMap((page) => page.data.results);
  const count = pages[0]?.data.count ?? 0;

  return (
    <FormModal size="l" title={title} onClose={onClose}>
      <div className="flex flex-col gap-2">
        <span className="text-[12px] text-secondary">{t('leads.count', { n: count })}</span>
        {isLoading ? (
          <span className="h-40 animate-pulse rounded-xl bg-generic" />
        ) : leads.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-secondary">{t('leads.empty')}</div>
        ) : (
          <div className="flex flex-col divide-y divide-line">
            {leads.map((lead) => (
              <div key={lead.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">{lead.full_name}</span>
                  <span className="block text-[12px] text-secondary">
                    {formatPhone(lead.phone_number)} · {lead.channel_label}
                    {lead.approx && (
                      <span className="ms-1 text-hint" title={t('leads.approxHint')}>
                        ({t('leads.approx')})
                      </span>
                    )}
                  </span>
                </div>
                {lead.stage_name && (
                  <span className="flex items-center gap-1 text-[12px]">
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: lead.stage_color }}
                    />
                    {lead.stage_name}
                  </span>
                )}
                {lead.status === 'won' && <Badge tone="success">{t('leads.flag.paid')}</Badge>}
                <span className="w-20 text-end text-[12px] text-hint tabular-nums">
                  {formatDateDot(new Date(lead.created_at))}
                </span>
              </div>
            ))}
          </div>
        )}
        {hasNextPage && (
          <Button size="m" loading={isFetchingNextPage} onClick={() => fetchNextPage()}>
            {t('leads.more', { n: count - leads.length })}
          </Button>
        )}
      </div>
    </FormModal>
  );
}
