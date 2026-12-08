import { DndContext, DragOverlay, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { useQueryClient } from '@tanstack/react-query';
import { Kanban, Pencil, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMatch, useNavigate, useParams } from 'react-router';

import { PageHead } from '@/components/layout/PageHead';
import { PipelineFormModal } from '@/components/sales/PipelineFormModal';
import { BoardColumn } from '@/components/sales/board/BoardColumn';
import { BulkBar } from '@/components/sales/board/BulkBar';
import {
  AddLeadModal,
  LostReasonModal,
  SectionFormModal,
  StageFormModal,
} from '@/components/sales/board/BoardModals';
import { LeadCardBody } from '@/components/sales/board/LeadCard';
import { errorText, money, parseDropId } from '@/components/sales/salesUtils';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Switch } from '@/components/ui/Switch';
import { TextInput } from '@/components/ui/TextInput';
import { toast } from '@/components/ui/toast';
import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useBranchId } from '@/hooks/useBranchId';
import { useDebouncedValue } from '@/hooks/useGlobalSearch';
import {
  salesKeys,
  useBoard,
  useDeleteSection,
  useDeleteStage,
  useMoveLead,
  usePipeline,
} from '@/hooks/useSales';
import { salesService } from '@/services/sales.service';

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

/** Sotuv → varonka doskasi (prod `/sales/pipelines/:pipelineId`) */
export default function PipelineBoardPage() {
  const { t } = useTranslation(['sales', 'translation']);
  const { pipelineId } = useParams();
  const branchId = useBranchId();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const editing = Boolean(useMatch('/:branchId/sales/pipelines/:pipelineId/edit'));
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const debounced = useDebouncedValue(search.trim(), 300);
  const params = { search: debounced || undefined, only_mine: onlyMine ? 'true' : undefined };
  const { data, isLoading, isError, refetch, isFetching } = useBoard(pipelineId, params);
  const { data: pipelineData } = usePipeline(pipelineId);
  const move = useMoveLead();
  const deleteStage = useDeleteStage();
  const deleteSection = useDeleteSection();
  const [extra, setExtra] = useState({});
  const [extraKey, setExtraKey] = useState('');
  const [loadingKey, setLoadingKey] = useState(null);
  const [dragging, setDragging] = useState(null);
  const [modal, setModal] = useState(null);
  const [now] = useState(() => new Date());
  // Belgilangan lidlar (ommaviy amallar)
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
  const key = `${pipelineId}|${debounced}|${onlyMine}`;
  if (key !== extraKey) {
    setExtraKey(key);
    setExtra({});
    setSelected(new Set());
  }

  const board = data?.data;
  const boardKey = [...salesKeys.board(pipelineId), params];
  const openLead = (lead) =>
    navigate(branchPath(branchId, `${BRANCH_PAGES.salesPipelines}/${pipelineId}/leads/${lead.id}`));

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

  const pipeline = pipelineData?.data ?? board?.pipeline;

  let body;
  if (isLoading) {
    body = (
      <div className="flex gap-3">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-96 w-[272px] shrink-0 animate-pulse rounded-2xl bg-generic" />
        ))}
      </div>
    );
  } else if (isError || !board) {
    body = (
      <div className="flex flex-col items-center gap-2 py-16 text-center">
        <span className="text-[15px] font-semibold">{t('board.loadError')}</span>
        <span className="text-[13px] text-secondary">{t('board.loadErrorHint')}</span>
        <Button size="m" loading={isFetching} onClick={() => refetch()}>
          {t('board.retry')}
        </Button>
      </div>
    );
  } else {
    body = (
      <DndContext
        sensors={sensors}
        onDragStart={({ active }) => setDragging(active.data.current.lead)}
        onDragCancel={() => setDragging(null)}
        onDragEnd={onDragEnd}
      >
        <div className="flex min-h-0 flex-1 thin-scrollbar items-stretch gap-3 overflow-x-auto pb-2">
          {board.columns.length === 0 && (
            <span className="py-10 text-[13px] text-secondary">{t('board.emptyPipeline')}</span>
          )}
          {board.columns.map((column) => (
            <BoardColumn
              key={column.stage.id}
              column={column}
              extra={extra}
              loadingKey={loadingKey}
              now={now}
              onMore={loadMore}
              onOpen={openLead}
              onAddLead={(stage) => setModal({ type: 'lead', stage })}
              onEditStage={(stage) => setModal({ type: 'stage', stage })}
              onDeleteStage={(stage) => setModal({ type: 'deleteStage', stage })}
              onAddStageAfter={(stage) => setModal({ type: 'stage', afterId: stage.id })}
              onAddSection={(stage) => setModal({ type: 'section', stage })}
              onEditSection={(stage, section) => setModal({ type: 'section', stage, section })}
              onDeleteSection={(section) => setModal({ type: 'deleteSection', section })}
              selection={selection}
            />
          ))}
          <button
            type="button"
            onClick={() => setModal({ type: 'stage' })}
            className="flex h-12 w-[200px] shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line-hover text-[13px] text-secondary hover:bg-hover"
          >
            <Plus size={14} />
            {t('actions.addStage')}
          </button>
        </div>
        <DragOverlay>
          {dragging && (
            <div className="flex w-[256px] rotate-2 cursor-grabbing flex-col gap-1.5 rounded-xl bg-[var(--sh-float)] p-2.5 shadow-lg">
              <LeadCardBody lead={dragging} now={now} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    );
  }

  const closeModal = () => setModal(null);

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <PageHead
        icon={Kanban}
        title={
          <span className="inline-flex items-center gap-2">
            {pipeline?.color && (
              <span className="size-2.5 rounded-full" style={{ backgroundColor: pipeline.color }} />
            )}
            {pipeline?.name ?? '…'}
          </span>
        }
        subtitle={
          board
            ? `${t('board.total', { count: board.total })} · ${t('board.totalOpen', { count: board.total_open })} · ${money(board.total_budget)}`
            : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-[220px]">
              <TextInput
                size="m"
                value={search}
                startIcon={<Search size={14} />}
                placeholder={t('board.searchPlaceholder')}
                onChange={(event) => setSearch(event.target.value)}
              />
            </span>
            <label className="flex items-center gap-2 text-[13px] text-secondary">
              <Switch checked={onlyMine} onChange={setOnlyMine} />
              {t('board.onlyMine')}
            </label>
            <Button
              size="m"
              iconOnly
              title={t('pipelineForm.edit')}
              aria-label={t('pipelineForm.edit')}
              onClick={() =>
                navigate(branchPath(branchId, `${BRANCH_PAGES.salesPipelines}/${pipelineId}/edit`))
              }
            >
              <Pencil size={14} />
            </Button>
            <Button
              variant="action"
              size="m"
              disabled={!board?.columns.some((column) => column.stage.kind === 'open')}
              onClick={() =>
                setModal({
                  type: 'lead',
                  stage: board.columns.find((c) => c.stage.kind === 'open').stage,
                })
              }
            >
              <Plus size={14} />
              {t('actions.addLead')}
            </Button>
          </div>
        }
      />
      {body}

      {selected.size > 0 && board && (
        <BulkBar
          ids={[...selected]}
          stages={board.columns.map((column) => column.stage)}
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
        confirmText={t('pipelineForm.deleteConfirm')}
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
        confirmText={t('pipelineForm.deleteConfirm')}
        loading={deleteSection.isPending}
        onClose={closeModal}
        onConfirm={() =>
          deleteSection
            .mutateAsync(modal.section.id)
            .then(() => closeModal())
            .catch((error) => toast.error(errorText(error)))
        }
      />
      {editing && pipeline && (
        <PipelineFormModal
          pipeline={pipeline}
          onClose={() =>
            navigate(branchPath(branchId, `${BRANCH_PAGES.salesPipelines}/${pipelineId}`))
          }
        />
      )}
    </div>
  );
}
