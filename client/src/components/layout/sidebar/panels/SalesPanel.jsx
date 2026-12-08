import { closestCenter, DndContext, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Ellipsis,
  FileSpreadsheet,
  GripVertical,
  History,
  MessagesSquare,
  Pencil,
  Plug,
  Plus,
  Trash2,
  UserMinus,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';

import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { useProfile } from '@/hooks/useAccount';
import {
  useDaftarlar,
  useDeletePipeline,
  usePipelines,
  useReorderPipeline,
} from '@/hooks/useSales';
import { cn } from '@/utils/cn';

import { can, salesReportsMenu } from './menuConfig';
import { PanelItem, PanelSection } from './PanelParts';

function PipelineRow({ pipeline, active, canReorder, canManage, onOpen, onEdit, onDelete }) {
  const { t } = useTranslation('sales');
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({
    id: pipeline.id,
    disabled: !canReorder,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...listeners}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        'group flex h-10 cursor-pointer items-center gap-2 ps-4 pe-2 text-[13px] transition-colors select-none',
        active ? 'bg-selection text-text-brand' : 'hover:bg-hover',
        isDragging && 'relative z-10 bg-float shadow-md',
      )}
    >
      <span className="relative flex w-4 shrink-0 items-center justify-center">
        <span
          className={cn(
            'size-1.5 rounded-full transition-opacity',
            canReorder && 'group-hover:opacity-0',
          )}
          style={{ backgroundColor: pipeline.color }}
        />
        {canReorder && (
          <GripVertical
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute text-secondary opacity-0 transition-opacity group-hover:opacity-100"
          />
        )}
      </span>
      <span className="grow truncate">{pipeline.name}</span>
      <span className="relative flex w-7 shrink-0 items-center justify-end">
        <span
          className={cn(
            'text-hint transition-opacity',
            canManage && 'group-focus-within:opacity-0 group-hover:opacity-0',
          )}
        >
          {pipeline.lead_count}
        </span>
        {canManage && !pipeline.is_locked && (
          <span
            className="absolute end-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
            onClick={(event) => event.stopPropagation()}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <DropdownMenu
              align="end"
              className="min-w-[170px] rounded-xl border border-line"
              items={[
                {
                  key: 'edit',
                  label: t('pipelineForm.edit'),
                  icon: <Pencil size={14} />,
                  onSelect: onEdit,
                },
                {
                  key: 'delete',
                  label: t('pipelineForm.deleteConfirm'),
                  icon: <Trash2 size={14} className="text-danger" />,
                  onSelect: onDelete,
                },
              ]}
              renderTrigger={({ toggle, triggerProps }) => (
                <Button variant="flat" size="s" iconOnly onClick={toggle} {...triggerProps}>
                  <Ellipsis size={14} />
                </Button>
              )}
            />
          </span>
        )}
      </span>
    </div>
  );
}

/** Sotuv bo'limi paneli: varonkalar, yozishmalar, hisobotlar, jadval daftarlari, sozlamalar. */
export function SalesPanel({ onNavigate }) {
  const { t } = useTranslation(['sales', 'common', 'lead-chat', 'marketing', 'translation']);
  const location = useLocation();
  const { data: profile } = useProfile();
  const permissions = profile?.permissions;
  const canSales = can(permissions, 'sales_view');

  const { data, isLoading } = usePipelines(canSales);
  const reorder = useReorderPipeline();
  const remove = useDeletePipeline();
  const { daftarlar, add } = useDaftarlar();

  const pipelines = (data?.data ?? []).filter((p) => !p.is_auto_filled);
  const canEdit = can(permissions, 'pipeline_edit');
  const canDelete = can(permissions, 'pipeline_delete');
  const canReorder = canEdit && pipelines.length > 1;
  const reports = salesReportsMenu(t, permissions);
  const isActive = (path) => location.pathname.includes(path);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = pipelines.findIndex((p) => p.id === active.id);
    const to = pipelines.findIndex((p) => p.id === over.id);
    const next = arrayMove(pipelines, from, to);
    const index = next.findIndex((p) => p.id === active.id);
    reorder.mutate({
      id: active.id,
      before_id: index > 0 ? next[index - 1].id : null,
      after_id: index < next.length - 1 ? next[index + 1].id : null,
    });
  };

  const [confirmDelete, setConfirmDelete] = useState(null);

  return (
    <div className="h-full w-[236px] thin-scrollbar overflow-y-auto pb-3">
      {canSales && (
        <PanelSection title={t('panel.sections.pipelines')} first>
          {isLoading ? (
            <div className="flex flex-col gap-2 px-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-8 animate-pulse rounded-md bg-hover" />
              ))}
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis]}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={pipelines.map((p) => p.id)}
                strategy={verticalListSortingStrategy}
              >
                {pipelines.map((pipeline) => (
                  <PipelineRow
                    key={pipeline.id}
                    pipeline={pipeline}
                    active={isActive(`sales/pipelines/${pipeline.id}`)}
                    canReorder={canReorder}
                    canManage={canEdit || canDelete}
                    onOpen={() => onNavigate(`sales/pipelines/${pipeline.id}`)}
                    onEdit={() => onNavigate(`sales/pipelines/${pipeline.id}/edit`)}
                    onDelete={() => setConfirmDelete(pipeline)}
                  />
                ))}
              </SortableContext>
            </DndContext>
          )}

          {!isLoading && pipelines.length === 0 && (
            <div className="px-4 py-2 text-[13px] text-hint">{t('panel.empty')}</div>
          )}

          {can(permissions, 'pipeline_create') && (
            <PanelItem
              accent
              icon={Plus}
              label={t('panel.create')}
              onClick={() => onNavigate('sales/pipelines/create')}
            />
          )}

          {can(permissions, 'withdrawn_students_view') && (
            <PanelItem
              icon={UserMinus}
              label={t('common:sidebar.settings.items.withdrawnStudents')}
              active={isActive('sales/withdrawn')}
              onClick={() => onNavigate('sales/withdrawn')}
            />
          )}
          {can(permissions, 'marketing_social_view') && (
            <PanelItem
              icon={MessagesSquare}
              label={t('marketing:pages.social')}
              active={isActive('sales/social')}
              onClick={() => onNavigate('sales/social')}
            />
          )}
        </PanelSection>
      )}

      {canSales && (
        <PanelSection title={t('lead-chat:panel.section')}>
          <PanelItem
            icon={MessagesSquare}
            label={t('lead-chat:chats.title')}
            active={isActive('sales/chats')}
            onClick={() => onNavigate('sales/chats')}
          />
        </PanelSection>
      )}

      {reports.length > 0 && (
        <PanelSection title={t('common:sidebar.menu.reports')} first={!canSales}>
          {reports.map((item) => (
            <PanelItem
              key={item.id}
              icon={item.icon}
              label={item.title}
              active={isActive(item.link)}
              onClick={() => onNavigate(item.link)}
            />
          ))}
        </PanelSection>
      )}

      {can(permissions, 'jadval_view') && (
        <PanelSection title={t('panel.sections.jadval')}>
          {daftarlar.length === 0 && (
            <div className="px-4 pb-2 text-[11px] leading-4 text-hint">
              {t('translation:nav.jadvalEmpty')}
            </div>
          )}
          {daftarlar.map((daftar) => (
            <PanelItem
              key={daftar.id}
              icon={FileSpreadsheet}
              label={daftar.nom}
              active={isActive(`sales/jadval/${daftar.id}`)}
              onClick={() => onNavigate(`sales/jadval/${daftar.id}`)}
            />
          ))}
          <PanelItem
            accent
            icon={Plus}
            label={
              daftarlar.length ? t('translation:nav.jadvalAdd') : t('translation:nav.jadvalSample')
            }
            onClick={() => {
              const daftar = add(
                daftarlar.length
                  ? t('translation:nav.jadvalNew')
                  : t('translation:nav.jadvalSampleName'),
              );
              onNavigate(`sales/jadval/${daftar.id}`);
            }}
          />
        </PanelSection>
      )}

      <PanelSection title={t('panel.sections.settings')}>
        {can(permissions, 'lead_integrations_manage') && (
          <PanelItem
            icon={Plug}
            label={t('leadSources.title')}
            active={isActive('sales/lead-sources')}
            onClick={() => onNavigate('sales/lead-sources')}
          />
        )}
        <PanelItem
          icon={History}
          label={t('settingsHistory.title')}
          active={isActive('sales/settings-history')}
          onClick={() => onNavigate('sales/settings-history')}
        />
      </PanelSection>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        danger
        title={t('pipelineForm.deleteTitle')}
        message={confirmDelete && t('pipelineForm.deleteMessage', { name: confirmDelete.name })}
        confirmText={t('pipelineForm.deleteConfirm')}
        loading={remove.isPending}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() =>
          remove.mutate(confirmDelete.id, { onSuccess: () => setConfirmDelete(null) })
        }
      />
    </div>
  );
}
