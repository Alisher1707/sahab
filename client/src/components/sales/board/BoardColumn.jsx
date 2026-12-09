import { useDroppable } from '@dnd-kit/core';
import { Ellipsis, Lock, Pencil, Plus, Rows3, SquarePlus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { cn } from '@/utils/cn';

import { dropId } from '../salesUtils';
import { LeadCard } from './LeadCard';
import { alpha, stageBodyStyle, stageHeaderStyle } from './stageStyle';

/** Lidlar tushadigan joy: ustunning o'zi yoki undagi bo'lim */
function DropArea({
  id,
  leads,
  nextCursor,
  loading,
  onMore,
  onOpen,
  now,
  accent,
  empty,
  selection,
}) {
  const { t } = useTranslation(['sales', 'translation']);
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'relative flex flex-col gap-1.5 rounded-lg transition-colors duration-150 ease-out',
        leads.length === 0 && (empty ? 'min-h-16 grow' : 'min-h-9'),
        isOver && 'bg-selection',
      )}
    >
      {leads.map((lead) => (
        <LeadCard
          key={lead.id}
          lead={lead}
          now={now}
          accent={accent}
          onOpen={onOpen}
          selection={selection}
        />
      ))}
      {leads.length === 0 && empty && (
        <span className="flex grow items-center justify-center text-[12px] text-hint">
          {t('board.emptyColumn')}
        </span>
      )}
      {nextCursor && (
        <Button variant="flat" size="s" loading={loading} onClick={onMore}>
          {t('translation:salesBoard.loadMore')}
        </Button>
      )}
    </div>
  );
}

/**
 * Doska ustuni (prod `Yl`): chevron sarlavha (nomi, qulf, soni; hover'da "+" va menyu),
 * rangli chegara bilan tana, bo'limlar.
 */
export function BoardColumn({
  column,
  isFirst,
  isLast,
  extra,
  loadingKey,
  now,
  onMore,
  onOpen,
  onAddLead,
  onEditStage,
  onDeleteStage,
  onAddStageAfter,
  onAddSection,
  onEditSection,
  onDeleteSection,
  selection,
  manage = true,
}) {
  const { t } = useTranslation('sales');
  const { stage, sections } = column;
  const areaLeads = (key, base) => [...base, ...(extra[key]?.leads ?? [])];
  const areaCursor = (key, base) => (key in extra ? extra[key].next_cursor : base);
  const baseKey = dropId(stage.id, null);
  const closed = stage.kind !== 'open';
  const canAdd = stage.kind === 'open' && onAddLead;

  const menu = manage
    ? [
        onAddSection && {
          key: 'section',
          label: t('actions.addSection'),
          icon: <Rows3 size={14} />,
          onSelect: () => onAddSection(stage),
        },
        onEditStage && {
          key: 'edit',
          label: t('actions.editStage'),
          icon: <Pencil size={14} />,
          onSelect: () => onEditStage(stage),
        },
        onAddStageAfter && {
          key: 'after',
          label: t('actions.addStageHere'),
          icon: <SquarePlus size={14} />,
          onSelect: () => onAddStageAfter(stage),
        },
        onDeleteStage &&
          !stage.is_locked && {
            key: 'delete',
            label: t('actions.deleteStage'),
            icon: <Trash2 size={14} className="text-danger" />,
            danger: true,
            onSelect: () => onDeleteStage(stage),
          },
      ].filter(Boolean)
    : [];

  return (
    <div className="group/column flex h-full w-[min(82vw,300px)] shrink-0 flex-col md:w-60">
      <header className="relative z-10 flex flex-col pb-1.5">
        <div
          className={cn(
            'flex h-9 items-center gap-1.5 text-primary',
            isFirst ? 'ps-3' : 'ps-[18px]',
            isLast ? 'pe-2' : 'pe-4',
          )}
          style={stageHeaderStyle(stage.color, isFirst, isLast)}
        >
          <span className="truncate text-[12px] leading-4 font-semibold" title={stage.name}>
            {stage.name}
          </span>
          {(closed || stage.is_locked) && (
            <span
              className="flex shrink-0 text-hint"
              title={stage.is_locked ? t('board.lockedStage') : t('board.closedStage')}
            >
              <Lock size={10} />
            </span>
          )}
          <span className="shrink-0 rounded-full bg-generic px-1.5 py-px text-[12px] leading-4 tabular-nums">
            {column.lead_count}
          </span>
          <div className="ms-auto flex shrink-0 items-center transition-opacity md:w-0 md:overflow-hidden md:opacity-0 md:group-focus-within/column:w-auto md:group-focus-within/column:overflow-visible md:group-focus-within/column:opacity-100 md:group-hover/column:w-auto md:group-hover/column:overflow-visible md:group-hover/column:opacity-100">
            {canAdd && (
              <Button
                variant="flat"
                size="xs"
                iconOnly
                title={t('actions.addLead')}
                aria-label={t('actions.addLead')}
                onClick={() => onAddLead(stage)}
              >
                <Plus size={12} />
              </Button>
            )}
            {menu.length > 0 && (
              <DropdownMenu
                align="end"
                className="min-w-[160px] rounded-xl border border-line"
                items={menu}
                renderTrigger={({ toggle, triggerProps }) => (
                  <Button
                    variant="flat"
                    size="xs"
                    iconOnly
                    title={t('actions.stageMenu')}
                    aria-label={t('actions.stageMenu')}
                    onClick={toggle}
                    {...triggerProps}
                  >
                    <Ellipsis size={12} />
                  </Button>
                )}
              />
            )}
          </div>
        </div>
      </header>
      <div
        className="flex min-h-0 flex-col overflow-hidden transition-[background-color,border-color] duration-200"
        style={stageBodyStyle(stage.color)}
      >
        <div className="min-h-0 thin-scrollbar overflow-x-hidden overflow-y-auto">
          <div className="flex flex-col gap-1.5 p-1.5">
            {(sections.length === 0 || column.leads.length > 0 || column.next_cursor) && (
              <DropArea
                id={baseKey}
                leads={areaLeads(baseKey, column.leads)}
                nextCursor={areaCursor(baseKey, column.next_cursor)}
                loading={loadingKey === baseKey}
                onMore={() => onMore(stage, null, areaCursor(baseKey, column.next_cursor))}
                onOpen={onOpen}
                now={now}
                accent={stage.color}
                selection={selection}
                empty={sections.length === 0}
              />
            )}
            {sections.map((section) => {
              const key = dropId(stage.id, section.id);
              return (
                <div
                  key={section.id}
                  className="flex flex-col gap-1 p-1"
                  style={{ backgroundColor: alpha(stage.color, '14') }}
                >
                  <div className="flex items-center gap-1 px-1.5 pt-0.5">
                    <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-secondary">
                      {section.name}
                    </span>
                    <span className="text-[11px] text-hint tabular-nums">{section.lead_count}</span>
                    {manage && (
                      <DropdownMenu
                        align="end"
                        className="min-w-[180px] rounded-xl border border-line"
                        items={[
                          {
                            key: 'edit',
                            label: t('actions.editSection'),
                            icon: <Pencil size={14} />,
                            onSelect: () => onEditSection(stage, section),
                          },
                          {
                            key: 'delete',
                            label: t('actions.deleteSection'),
                            icon: <Trash2 size={14} className="text-danger" />,
                            danger: true,
                            onSelect: () => onDeleteSection(section),
                          },
                        ]}
                        renderTrigger={({ toggle, triggerProps }) => (
                          <Button
                            variant="flat"
                            size="xs"
                            iconOnly
                            aria-label={t('actions.sectionMenu')}
                            onClick={toggle}
                            {...triggerProps}
                          >
                            <Ellipsis size={12} />
                          </Button>
                        )}
                      />
                    )}
                  </div>
                  <DropArea
                    id={key}
                    leads={areaLeads(key, section.leads)}
                    nextCursor={areaCursor(key, section.next_cursor)}
                    loading={loadingKey === key}
                    onMore={() => onMore(stage, section.id, areaCursor(key, section.next_cursor))}
                    onOpen={onOpen}
                    now={now}
                    accent={stage.color}
                    selection={selection}
                    empty
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
