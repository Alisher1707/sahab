import { ChartColumn, CircleX, Download, Percent, Trophy, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { errorText } from '@/components/sales/salesUtils';
import { Button } from '@/components/ui/Button';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { FormModal } from '@/components/ui/FormModal';
import { SectionCard } from '@/components/ui/SectionCard';
import { Select } from '@/components/ui/Select';
import { StatCard, StatGrid } from '@/components/ui/StatCard';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { usePipelines, useSalesReport, useSalesReportLeads } from '@/hooks/useSales';
import { useToday } from '@/hooks/useToday';
import { downloadBlob } from '@/services/marketing.service';
import { cn } from '@/utils/cn';
import { formatDateDot, parseIsoDate, toIsoDate } from '@/utils/date';
import { formatNumber } from '@/utils/number';
import { formatPhone } from '@/utils/phone';

/** Katak lidlari: bosilsa lid sahifasi ochiladi */
function CellLeadsModal({ title, params, onClose }) {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const branchId = useBranchId();
  const { data, isLoading } = useSalesReportLeads(params);
  const rows = data?.data?.results ?? [];
  return (
    <FormModal size="m" title={title} onClose={onClose}>
      <span className="mb-2 block text-[12px] text-secondary">
        {t('reports.sales.cellLeads.count', { n: data?.data?.count ?? 0 })}
      </span>
      {isLoading ? (
        <span className="block h-32 animate-pulse rounded-xl bg-generic" />
      ) : rows.length === 0 ? (
        <span className="text-[13px] text-secondary">{t('reports.sales.cellLeads.empty')}</span>
      ) : (
        <div className="flex flex-col divide-y divide-line">
          {rows.map((lead) => (
            <button
              key={lead.id}
              type="button"
              onClick={() =>
                navigate(
                  branchPath(
                    branchId,
                    `${BRANCH_PAGES.salesPipelines}/${lead.pipeline}/leads/${lead.id}`,
                  ),
                )
              }
              className="flex items-center gap-3 py-2 text-start hover:bg-simple-hover"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{lead.full_name}</span>
                <span className="block text-[12px] text-secondary">
                  {lead.phone_number ? formatPhone(lead.phone_number) : ''}
                  {lead.source && ` · ${lead.source.name}`}
                </span>
              </span>
              <span className="text-[12px] text-hint">
                {formatDateDot(new Date(lead.created_at))}
              </span>
            </button>
          ))}
        </div>
      )}
    </FormModal>
  );
}

function Num({ value, onClick }) {
  if (!value) return <span className="text-hint">0</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-text-brand tabular-nums hover:underline"
    >
      {formatNumber(value)}
    </button>
  );
}

/** Kesim jadvali: qatorlar — manba / sotuvchi / filial, ustunlar — bosqichlar */
function DimTable({ dim, title, info, rows, stages, open }) {
  const { t } = useTranslation('common');
  const head = 'px-3 py-2 text-end text-[11.5px] font-medium whitespace-nowrap text-secondary';
  const cell = 'px-3 py-2 text-end whitespace-nowrap tabular-nums';
  return (
    <SectionCard title={title} subtitle={info} flush>
      {rows.length === 0 ? (
        <span className="block px-5 pb-5 text-[13px] text-hint">{t('reports.sales.empty')}</span>
      ) : (
        <div className="thin-scrollbar overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={cn(head, 'text-start')}>
                  {t(
                    `reports.sales.columns.${dim === 'source' ? 'source' : dim === 'staff' ? 'staff' : 'branch'}`,
                  )}
                </th>
                <th className={head}>{t('reports.sales.columns.leads')}</th>
                <th className={head}>{t('reports.sales.columns.share')}</th>
                {stages.map((stage) => (
                  <th key={stage.id} className={head}>
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: stage.color }}
                      />
                      {stage.name}
                    </span>
                  </th>
                ))}
                <th className={head}>{t('reports.sales.columns.conversion')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key} className="border-t border-line hover:bg-simple-hover">
                  <td className="max-w-[260px] truncate px-3 py-2 font-medium">{row.label}</td>
                  <td className={cell}>
                    <Num value={row.total} onClick={() => open(row.label, { dim, key: row.key })} />
                  </td>
                  <td className={cn(cell, 'text-secondary')}>{row.share}%</td>
                  {stages.map((stage) => (
                    <td key={stage.id} className={cell}>
                      <Num
                        value={row.cells[stage.id] ?? 0}
                        onClick={() =>
                          open(`${row.label} · ${stage.name}`, {
                            dim,
                            key: row.key,
                            stage: stage.id,
                          })
                        }
                      />
                    </td>
                  ))}
                  <td className={cn(cell, 'font-semibold')}>{row.conversion}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

/** Hisobotlar → Sotuv hisoboti (prod `reports/sales`) */
export default function SalesReportPage() {
  const { t } = useTranslation(['common', 'sales']);
  const today = useToday();
  const { data: pipelines } = usePipelines();
  const [pipeline, setPipeline] = useState('');
  const [range, setRange] = useState(() => ({
    from: new Date(today.getFullYear(), today.getMonth(), 1),
    to: today,
  }));
  const [cell, setCell] = useState(null);
  const [exporting, setExporting] = useState(false);
  const period = {
    pipeline: pipeline || undefined,
    date_from: toIsoDate(range.from),
    date_to: toIsoDate(range.to),
  };
  const { data, isLoading } = useSalesReport(period);
  const info = data?.data;
  const selected = pipeline || info?.pipeline?.id || '';
  const open = (title, extra) =>
    setCell({ title, params: { ...period, pipeline: selected, ...extra } });

  const exportExcel = async () => {
    setExporting(true);
    try {
      await downloadBlob(
        '/sales/report/export.xlsx',
        `sales-report-${period.date_from}-${period.date_to}.xlsx`,
        {
          ...period,
          pipeline: selected,
        },
      );
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setExporting(false);
    }
  };

  const max = Math.max(1, ...(info?.funnel ?? []).map((row) => row.count));

  return (
    <div className="flex flex-col gap-4">
      <PageHead
        icon={ChartColumn}
        title={t('reports.sales.title')}
        subtitle={
          info?.period
            ? `${formatDateDot(parseIsoDate(info.period.from))} — ${formatDateDot(parseIsoDate(info.period.to))}`
            : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-[200px]">
              <Select
                size="m"
                value={selected}
                onChange={setPipeline}
                options={(pipelines?.data ?? []).map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
              />
            </span>
            <DateRangePicker
              size="m"
              value={range}
              onChange={(value) => value?.from && value?.to && setRange(value)}
            />
            <Button size="m" loading={exporting} disabled={!info?.pipeline} onClick={exportExcel}>
              <Download size={14} />
              {t('reports.sales.exportExcel')}
            </Button>
          </div>
        }
      />
      {isLoading || !info ? (
        <span className="h-64 animate-pulse rounded-2xl bg-generic" />
      ) : !info.pipeline ? (
        <div className="rounded-2xl bg-glass p-8 text-center text-[13px] text-secondary">
          {t('reports.sales.empty')}
        </div>
      ) : (
        <>
          <StatGrid columns={4}>
            <StatCard
              icon={UsersRound}
              tone="brand"
              label={t('reports.sales.columns.leads')}
              value={formatNumber(info.total)}
            />
            <StatCard
              icon={Trophy}
              tone="positive"
              label={t('sales:stageKinds.won')}
              value={formatNumber(info.won)}
            />
            <StatCard
              icon={CircleX}
              tone="danger"
              label={t('reports.sales.kpi.lost')}
              value={formatNumber(info.lost)}
            />
            <StatCard
              icon={Percent}
              tone="info"
              label={t('reports.sales.columns.conversion')}
              value={`${info.total ? Math.round((info.won / info.total) * 100) : 0}%`}
            />
          </StatGrid>

          <SectionCard
            title={t('reports.sales.blocks.funnels')}
            subtitle={t('reports.sales.info.funnels')}
          >
            <div className="flex flex-col gap-2">
              {info.funnel.map((row) => (
                <button
                  key={row.stage?.id ?? 'all'}
                  type="button"
                  disabled={!row.count}
                  onClick={() =>
                    open(
                      row.stage?.name ?? t('reports.sales.funnel.allLeads'),
                      row.stage ? { reached: row.stage.id } : {},
                    )
                  }
                  className="grid grid-cols-[180px_minmax(0,1fr)_150px] items-center gap-3 rounded-lg px-1 py-1 text-start hover:bg-simple-hover"
                >
                  <span className="flex items-center gap-1.5 truncate text-[13px]">
                    {row.stage && (
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: row.stage.color }}
                      />
                    )}
                    {row.stage?.name ?? t('reports.sales.funnel.allLeads')}
                  </span>
                  <span className="h-6 overflow-hidden rounded-md bg-generic">
                    <span
                      className="block h-full rounded-md bg-brand/70"
                      style={{
                        width: `${(row.count / max) * 100}%`,
                        backgroundColor: row.stage?.color,
                      }}
                    />
                  </span>
                  <span className="text-end text-[12px] text-secondary tabular-nums">
                    <b className="text-[13px] text-primary">{formatNumber(row.count)}</b> ·{' '}
                    {row.pct_of_base}%{row.pct_of_prev !== null && ` · ${row.pct_of_prev}%`}
                  </span>
                </button>
              ))}
            </div>
          </SectionCard>

          {['source', 'staff', 'branch'].map((dim) => (
            <DimTable
              key={dim}
              dim={dim}
              title={t(
                `reports.sales.blocks.${dim === 'source' ? 'sources' : dim === 'staff' ? 'staff' : 'branches'}`,
              )}
              info={t(
                `reports.sales.info.${dim === 'source' ? 'sources' : dim === 'staff' ? 'staff' : 'branches'}`,
              )}
              rows={info.blocks[dim] ?? []}
              stages={info.stages}
              open={open}
            />
          ))}

          {info.lost_reasons.length > 0 && (
            <SectionCard
              title={`${t('reports.sales.kpi.lost')} · ${t('reports.sales.columns.reason')}`}
            >
              <div className="flex flex-col gap-2">
                {info.lost_reasons.map((row) => (
                  <div key={row.reason} className="flex flex-col gap-1">
                    <span className="flex justify-between text-[13px]">
                      <span>{row.reason}</span>
                      <b className="tabular-nums">{row.n}</b>
                    </span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-generic">
                      <span
                        className="block h-full rounded-full bg-text-danger"
                        style={{ width: `${(row.n / info.lost_reasons[0].n) * 100}%` }}
                      />
                    </span>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
        </>
      )}
      {cell && (
        <CellLeadsModal title={cell.title} params={cell.params} onClose={() => setCell(null)} />
      )}
    </div>
  );
}
