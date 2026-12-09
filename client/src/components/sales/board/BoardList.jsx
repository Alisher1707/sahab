import { useTranslation } from 'react-i18next';

import { Avatar } from '@/components/ui/Avatar';
import { formatPhone } from '@/utils/phone';

import { dueState, shortDate } from '../salesUtils';
import { alpha } from './stageStyle';

const DUE_TEXT = {
  overdue: 'text-text-danger',
  today: 'text-text-positive',
  tomorrow: 'text-text-warning',
  future: 'text-text-warning',
};

/** Doskaning "Ro'yxat" ko'rinishi (prod `Nd`): barcha ustunlar lidlari bitta jadvalda */
export function BoardList({ columns, extra, now, onOpen }) {
  const { t } = useTranslation('sales');
  const rows = columns.flatMap((column) => {
    const base = [
      ...column.leads,
      ...column.sections.flatMap((section) => section.leads),
      ...Object.entries(extra)
        .filter(([key]) => key.startsWith(`stage:${column.stage.id}`))
        .flatMap(([, value]) => value.leads),
    ];
    return base.map((lead) => ({ lead, stage: column.stage }));
  });

  const head = 'sticky top-0 z-[1] bg-[var(--sh-base-bg)] px-3 py-2 text-start font-semibold';
  const cell = 'border-t border-line px-3 py-2 align-middle';

  return (
    <div className="min-h-0 flex-1 thin-scrollbar overflow-auto rounded-xl border border-line bg-[var(--sh-base-bg)]">
      <table className="w-full border-collapse text-[13px]">
        <thead className="text-[12px] text-secondary">
          <tr>
            <th className={head}>{t('board.list.lead')}</th>
            <th className={head}>{t('board.list.stage')}</th>
            <th className={head}>{t('board.list.phone')}</th>
            <th className={head}>{t('board.list.source')}</th>
            <th className={head}>{t('board.list.tags')}</th>
            <th className={head}>{t('board.list.responsible')}</th>
            <th className={head}>{t('board.list.task')}</th>
            <th className={head}>{t('board.list.created')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={8} className="py-10 text-center text-secondary">
                {t('board.search.empty')}
              </td>
            </tr>
          )}
          {rows.map(({ lead, stage }) => {
            const due = lead.next_task?.due_at ? dueState(lead.next_task.due_at, now) : null;
            return (
              <tr
                key={lead.id}
                onClick={() => onOpen(lead)}
                className="cursor-pointer transition-colors hover:bg-row-hover"
              >
                <td className={`${cell} font-semibold`}>{lead.full_name}</td>
                <td className={cell}>
                  <span
                    className="inline-flex h-5 items-center rounded-full px-2 text-[12px] whitespace-nowrap"
                    style={{ backgroundColor: alpha(stage.color, '38') }}
                  >
                    {stage.name}
                  </span>
                </td>
                <td className={`${cell} whitespace-nowrap tabular-nums`}>
                  {lead.phone_number ? formatPhone(lead.phone_number) : '—'}
                </td>
                <td className={cell}>{lead.source?.name ?? '—'}</td>
                <td className={cell}>
                  {lead.tags?.length ? lead.tags.map((tag) => tag.name).join(', ') : '—'}
                </td>
                <td className={cell}>
                  {lead.responsible ? (
                    <span className="flex items-center gap-1.5">
                      <Avatar name={lead.responsible.name.charAt(0)} size="xs" />
                      <span className="truncate">{lead.responsible.name}</span>
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className={cell}>
                  {lead.next_task ? (
                    <span className={DUE_TEXT[due] ?? ''} title={lead.next_task.text}>
                      {lead.next_task.due_at
                        ? shortDate(lead.next_task.due_at)
                        : lead.next_task.text}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className={`${cell} whitespace-nowrap text-secondary tabular-nums`}>
                  {shortDate(lead.created_at)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
