import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';

import { FilterBar } from '@/components/filters/FilterBar';
import { FilterPanel } from '@/components/filters/FilterPanel';
import { SearchBar } from '@/components/list/SearchBar';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { toast } from '@/components/ui/toast';
import { useFilterPanel } from '@/hooks/useFilterPanel';
import { useFilterFacets, useFilterSchema } from '@/hooks/useFilters';
import { useFilterState } from '@/hooks/useFilterState';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import {
  salesKeys,
  useBoard,
  useDeleteSection,
  useDeleteStage,
  useMoveLead,
} from '@/hooks/useSales';
import { salesService } from '@/services/sales.service';
import { cn } from '@/utils/cn';

import { errorText, parseDropId } from '../salesUtils';
import { BoardColumn } from './BoardColumn';
import { BoardList } from './BoardList';
import { AddLeadModal, LostReasonModal, SectionFormModal, StageFormModal } from './BoardModals';
import { BulkBar } from './BulkBar';
import { CardAccent, LeadCardBody } from './LeadCard';
import { cardClass } from './stageStyle';

/** Prod `Bc`: eslatma chiplari (muddat bo'yicha) */
const TASK_CHIPS = [
  { key: 'overdue', dot: 'bg-danger' },
  { key: 'today', dot: 'bg-positive' },
  { key: 'tomorrow', dot: 'bg-[var(--sh-text-info)]' },
  { key: 'future', dot: 'bg-warning' },
  { key: 'none', dot: 'bg-hint' },
];

function TaskChips({ data, value, onChange }) {
  const { t } = useTranslation('sales');
  return (
    <div
      role="group"
      aria-label={t('board.taskChips.hint')}
      title={t('board.taskChips.hint')}
      className="inline-flex h-7 shrink-0 items-center overflow-hidden rounded-full border border-line"
    >
      <span className="flex h-full items-center ps-2 pe-1 text-hint">
        <Bell size={13} />
      </span>
      {TASK_CHIPS.map(({ key, dot }) => {
        const active = value === key;
        const label = t(`board.taskChips.${key}`);
        return (
          <button
            key={key}
            type="button"
            aria-pressed={active}
            aria-label={label}
            title={label}
            onClick={() => onChange(active ? null : key)}
            className={cn(
              'inline-flex h-full shrink-0 cursor-pointer items-center gap-1 px-2 transition-colors duration-100',
              active ? 'bg-selection text-text-brand-heavy' : 'hover:bg-generic',
            )}
          >
            <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', dot)} />
            <span className="text-[12px] leading-4 font-semibold tabular-nums">
              {data ? data[key] : '…'}
            </span>
            {active && <Check size={10} className="shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}

/** Kesh ichida lidni bir ustundan boshqasiga o'tkazish (optimistik) */
function moveInBoard(board, leadId, target) {
  let moved = null;
  const strip = (area) => {
    const lead = area.leads.find((item) => item.id === leadId);
    if (!lead) return area;
    moved = lead;
    return {
      ...area,
      leads: area.leads.filter((item) => item.id !== leadId),
      lead_count: area.lead_count - 1,
    };
  };
  let columns = board.columns.map((column) => {
    const next = strip(column);
    const sections = column.sections.map(strip);
    const changed =
      next !== column || sections.some((section, i) => section !== column.sections[i]);
    return changed
      ? {
          ...next,
          sections,
          lead_count: column.lead_count - 1,
          total_budget: column.total_budget - (moved?.budget ?? 0),
        }
      : column;
  });
  if (!moved) return board;
  const lead = { ...moved, stage: target.stage, section: target.section };
  const add = (area) => ({
    ...area,
    leads: [lead, ...area.leads],
    lead_count: area.lead_count + 1,
  });
  columns = columns.map((column) => {
    if (column.stage.id !== target.stage) return column;
    const base = target.section ? column : add(column);
    return {
      ...base,
      sections: column.sections.map((section) =>
        section.id === target.section ? add(section) : section,
      ),
      lead_count: column.lead_count + 1,
      total_budget: column.total_budget + (lead.budget ?? 0),
    };
  });
  return { ...board, columns };
}

/**
 * Sotuv doskasi (prod `SalesBoard`): sarlavha (nomi, soni, qidiruv va filtr, eslatma chiplari,
 * amallar), ustunlar yoki ro'yxat. Oddiy varonka va "Ijtimoiy tarmoqlar" doskasi shuni ishlatadi.
 */
export function SalesBoard({
  pipelineId,
  pipeline,
  view = 'board',
  headerActions,
  titleExtra,
  subHeader,
  extraFilters,
  onLeadClick,
  allowAddLead = true,
  allowManage = true,
}) {
  const { t } = useTranslation(['sales', 'filters', 'translation']);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('q') ?? '';
  const taskDue = searchParams.get('task') ?? null;
  const setParam = (key, value) =>
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  const debounced = useDebouncedValue(search.trim(), 300);
  const filter = useFilterState('f');
  const panel = useFilterPanel();
  const searchRef = useRef(null);
  const moduleExtra = { pipeline: pipelineId };
  const { data: schema } = useFilterSchema('leads', moduleExtra);
  const { data: facets } = useFilterFacets(
    'leads',
    null,
    { search: debounced, f: filter.raw },
    panel.open || filter.count > 0,
    moduleExtra,
  );

  const params = {
    ...extraFilters,
    search: debounced || undefined,
    f: filter.raw || undefined,
    task_due: taskDue || undefined,
  };
  const { data, isLoading, isError, refetch, isFetching } = useBoard(pipelineId, params);
  const move = useMoveLead();
  const deleteStage = useDeleteStage();
  const deleteSection = useDeleteSection();
  const [extra, setExtra] = useState({});
  const [extraKey, setExtraKey] = useState('');
  const [loadingKey, setLoadingKey] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [modal, setModal] = useState(null);
  const [now] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Set());
  const selection = {
    ids: selected,
    toggle: (lead) =>
      setSelected((current) => {
        const next = new Set(current);
        if (next.has(lead.id)) next.delete(lead.id);
        else next.add(lead.id);
        return next;
      }),
  };
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  // Filtr yoki varonka almashsa "Yana yuklash" bilan olingan lidlar tozalanadi
  const key = `${pipelineId}|${JSON.stringify(params)}|${view}`;
  if (key !== extraKey) {
    setExtraKey(key);
    setExtra({});
    setSelected(new Set());
  }

  const board = data?.data;
  const boardKey = [...salesKeys.board(pipelineId), params];

  const loadMore = async (stage, sectionId, cursor) => {
    const areaKey = sectionId ? `stage:${stage.id}:section:${sectionId}` : `stage:${stage.id}`;
    setLoadingKey(areaKey);
    try {
      const response = await salesService.stageLeads(stage.id, {
        ...params,
        cursor,
        section:
          sectionId ??
          (board.columns.find((c) => c.stage.id === stage.id)?.sections.length
            ? 'none'
            : undefined),
      });
      setExtra((current) => ({
        ...current,
        [areaKey]: {
          leads: [...(current[areaKey]?.leads ?? []), ...response.data.leads],
          next_cursor: response.data.next_cursor,
        },
      }));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setLoadingKey(null);
    }
  };

  const doMove = (lead, target, reason) => {
    queryClient.setQueryData(boardKey, (current) =>
      current ? { ...current, data: moveInBoard(current.data, lead.id, target) } : current,
    );
    setExtra({});
    return move
      .mutateAsync({
        id: lead.id,
        stage: target.stage,
        section: target.section,
        ...(reason ? { reason } : {}),
      })
      .catch((error) => {
        toast.error(t('board.moveError'), errorText(error));
        queryClient.invalidateQueries({ queryKey: salesKeys.board(pipelineId) });
      });
  };

  const onDragEnd = ({ active, over }) => {
    setDragging(null);
    if (!over) return;
    const lead = active.data.current.lead;
    const target = parseDropId(over.id);
    if (lead.stage === target.stage && (lead.section ?? null) === target.section) return;
    const stage = board.columns.find((column) => column.stage.id === target.stage)?.stage;
    if (stage?.kind === 'lost' && lead.status !== 'lost') {
      setModal({ type: 'lost', lead, target });
      return;
    }
    doMove(lead, target);
  };

  const columns = board?.columns ?? [];
  const accentOf = (stageId) => columns.find((c) => c.stage.id === stageId)?.stage.color;
  const totalText = board
    ? `${t('board.total', { count: board.total })}${
        board.total_open !== board.total
          ? ` (${t('board.totalOpen', { count: board.total_open })})`
          : ''
      }`
    : '';

  let body;
  if (isLoading && !board) {
    body = (
      <div className="flex gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className="h-80 w-60 shrink-0 animate-pulse bg-generic" />
        ))}
      </div>
    );
  } else if (isError && !board) {
    body = (
      <div className="flex grow flex-col items-center justify-center gap-3 rounded-xl border border-[var(--sh-tone-danger-fg)] bg-tone-danger-bg p-6 text-center">
        <span className="text-[15px] font-semibold">{t('board.loadError')}</span>
        <span className="text-[12px] text-secondary">{t('board.loadErrorHint')}</span>
        <Button size="m" loading={isFetching} onClick={() => refetch()}>
          {t('board.retry')}
        </Button>
      </div>
    );
  } else if (columns.length === 0) {
    body = (
      <div className="flex grow flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-generic/40">
        <span className="text-[13px] text-secondary">{t('board.emptyPipeline')}</span>
        {allowManage && (
          <Button variant="action" size="m" onClick={() => setModal({ type: 'stage' })}>
            <Plus size={14} />
            {t('actions.addStage')}
          </Button>
        )}
      </div>
    );
  } else if (view === 'list') {
    body = <BoardList columns={columns} extra={extra} now={now} onOpen={onLeadClick} />;
  } else {
    body = (
      <DndContext
        sensors={sensors}
        onDragStart={({ active }) => setDragging(active.data.current.lead)}
        onDragCancel={() => setDragging(null)}
        onDragEnd={onDragEnd}
      >
        <div className="flex min-h-0 grow thin-scrollbar gap-2 overflow-x-auto pb-1">
          {columns.map((column, index) => (
            <div key={column.stage.id} className="relative flex h-full shrink-0">
              <BoardColumn
                column={column}
                isFirst={index === 0}
                isLast={index === columns.length - 1}
                extra={extra}
                loadingKey={loadingKey}
                now={now}
                onMore={loadMore}
                onOpen={onLeadClick}
                onAddLead={allowAddLead ? (stage) => setModal({ type: 'lead', stage }) : undefined}
                onEditStage={
                  allowManage ? (stage) => setModal({ type: 'stage', stage }) : undefined
                }
                onDeleteStage={
                  allowManage ? (stage) => setModal({ type: 'deleteStage', stage }) : undefined
                }
                onAddStageAfter={
                  allowManage
                    ? (stage) => setModal({ type: 'stage', afterId: stage.id })
                    : undefined
                }
                onAddSection={
                  allowManage ? (stage) => setModal({ type: 'section', stage }) : undefined
                }
                onEditSection={(stage, section) => setModal({ type: 'section', stage, section })}
                onDeleteSection={(section) => setModal({ type: 'deleteSection', section })}
                manage={allowManage}
                selection={selection}
              />
            </div>
          ))}
        </div>
        <DragOverlay>
          {dragging && (
            <div className={cn(cardClass({ overlay: true }), 'w-[228px]')}>
              <CardAccent color={accentOf(dragging.stage)} />
              <LeadCardBody lead={dragging} now={now} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    );
  }

  const closeModal = () => setModal(null);

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-2">
      <header className="relative z-[1] flex flex-wrap items-center gap-x-3 gap-y-1.5 px-1 pt-0.5">
        <div className="flex min-w-0 basis-full flex-wrap items-center gap-x-3 gap-y-1.5">
          <div className="flex min-w-0 shrink items-baseline gap-2">
            <h1 className="truncate font-display text-[20px] leading-7 font-semibold">
              {pipeline?.name ?? board?.pipeline.name ?? '…'}
            </h1>
            {titleExtra}
            <span
              className="min-w-0 shrink-[10] truncate text-[12px] leading-4 text-secondary"
              title={totalText}
            >
              {totalText}
            </span>
          </div>
          <div className="flex flex-1 basis-0 items-center justify-center gap-x-3 gap-y-1.5">
            <SearchBar
              barRef={searchRef}
              ai
              value={search}
              onChange={(value) => setParam('q', value)}
              placeholder={t('filters:board.searchAi')}
              filterCount={filter.count}
              filterOpen={panel.open}
              onFilterClick={panel.toggle}
              className="md:w-[420px]"
            />
            <TaskChips
              data={board?.task_buckets}
              value={taskDue}
              onChange={(value) => setParam('task', value)}
            />
          </div>
          <div className="ms-auto flex shrink-0 items-center gap-1.5 rounded-lg px-1 py-0.5">
            {headerActions}
          </div>
        </div>
        {filter.count > 0 && (
          <div className="flex basis-full flex-col gap-1.5 px-1 py-0.5">
            <FilterBar
              filter={filter}
              schema={schema}
              panel={panel}
              total={board?.total ?? 0}
              noun={(n) => t('board.total', { count: n })}
            />
          </div>
        )}
        {subHeader && (
          <div className="flex basis-full flex-wrap items-center gap-1.5 px-1">
            {subHeader(board)}
          </div>
        )}
      </header>

      <FilterPanel
        panel={panel}
        anchorRef={searchRef}
        schema={schema}
        filter={filter}
        facets={facets}
        noun={(n) => t('board.total', { count: n })}
      />

      <div className="relative z-[1] flex min-h-0 grow flex-col">{body}</div>

      {selected.size > 0 && board && (
        <BulkBar
          ids={[...selected]}
          stages={columns.map((column) => column.stage)}
          onDone={() => {
            setSelected(new Set());
            setExtra({});
          }}
          onClear={() => setSelected(new Set())}
        />
      )}
      {modal?.type === 'lead' && (
        <AddLeadModal pipelineId={pipelineId} stage={modal.stage} onClose={closeModal} />
      )}
      {modal?.type === 'stage' && (
        <StageFormModal
          pipelineId={pipelineId}
          stage={modal.stage}
          afterId={modal.afterId}
          onClose={closeModal}
        />
      )}
      {modal?.type === 'section' && (
        <SectionFormModal stage={modal.stage} section={modal.section} onClose={closeModal} />
      )}
      {modal?.type === 'lost' && (
        <LostReasonModal
          lead={modal.lead}
          loading={move.isPending}
          onClose={closeModal}
          onConfirm={(reason) => doMove(modal.lead, modal.target, reason).then(closeModal)}
        />
      )}
      <ConfirmDialog
        open={modal?.type === 'deleteStage'}
        danger
        title={t('stageForm.deleteTitle')}
        message={modal?.stage ? t('stageForm.deleteMessage', { name: modal.stage.name }) : ''}
        confirmText={t('actions.deleteStage')}
        loading={deleteStage.isPending}
        onClose={closeModal}
        onConfirm={() =>
          deleteStage
            .mutateAsync(modal.stage.id)
            .then((response) => {
              toast.success(response.message);
              closeModal();
            })
            .catch((error) => toast.error(errorText(error)))
        }
      />
      <ConfirmDialog
        open={modal?.type === 'deleteSection'}
        danger
        title={t('sectionForm.deleteTitle')}
        message={modal?.section ? t('sectionForm.deleteMessage', { name: modal.section.name }) : ''}
        confirmText={t('actions.deleteSection')}
        loading={deleteSection.isPending}
        onClose={closeModal}
        onConfirm={() =>
          deleteSection
            .mutateAsync(modal.section.id)
            .then(() => closeModal())
            .catch((error) => toast.error(errorText(error)))
        }
      />
    </div>
  );
}
