import { useDroppable } from '@dnd-kit/core';
import { Ellipsis, Pencil, Plus, Rows3, SquarePlus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { DropdownMenu } from '@/components/ui/DropdownMenu';
import { cn } from '@/utils/cn';

import { dropId, money } from '../salesUtils';
import { LeadCard } from './LeadCard';

/** Lidlar tushadigan joy: ustunning o'zi yoki undagi bo'lim */
function DropArea({ id, leads, nextCursor, loading, onMore, onOpen, now, empty, selection }) {
  const { t } = useTranslation(['sales', 'translation']);
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-14 flex-col gap-2 rounded-xl p-1 transition-colors',
        isOver && 'bg-selection',
      )}
    >
      {leads.map((lead) => (
        <LeadCard
          key={lead.id}
          lead={lead}
          now={now}
          onOpen={onOpen}
          selected={selection.ids.has(lead.id)}
          selecting={selection.ids.size > 0}
          onSelect={selection.toggle}
        />
      ))}
      {leads.length === 0 && empty && (
        <span className="py-3 text-center text-[12px] text-hint">{t('board.emptyColumn')}</span>
      )}
      {nextCursor && (
        <Button variant="flat" size="s" loading={loading} onClick={onMore}>
          {t('translation:salesBoard.loadMore')}
        </Button>
      )}
    </div>
  );
}

/** Doska ustuni (bosqich): sarlavha, soni va byudjeti, amallar, bo'limlar */
export function BoardColumn({
  column,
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
}) {
  const { t } = useTranslation('sales');
  const { stage, sections } = column;
  const areaLeads = (key, base) => [...base, ...(extra[key]?.leads ?? [])];
  const areaCursor = (key, base) => (key in extra ? extra[key].next_cursor : base);
  const baseKey = dropId(stage.id, null);

  return (
    <section className="flex w-[272px] shrink-0 flex-col overflow-hidden rounded-2xl bg-glass">
      <span className="h-1 shrink-0" style={{ backgroundColor: stage.color }} />
      <header className="flex items-start gap-1 px-3 pt-2.5 pb-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold">{stage.name}</span>
            <span className="text-[12px] text-hint tabular-nums">{column.lead_count}</span>
          </div>
          <span className="text-[12px] text-secondary tabular-nums">
            {money(column.total_budget)}
          </span>
        </div>
        {stage.kind === 'open' && (
          <Button
            variant="flat"
            size="s"
            iconOnly
            title={t('actions.addLead')}
            aria-label={t('actions.addLead')}
            onClick={() => onAddLead(stage)}
          >
            <Plus size={14} />
          </Button>
        )}
        <DropdownMenu
          align="end"
          className="min-w-[200px] rounded-xl border border-line"
          items={[
            {
              key: 'edit',
              label: t('actions.editStage'),
              icon: <Pencil size={14} />,
              onSelect: () => onEditStage(stage),
            },
            {
              key: 'section',
              label: t('actions.addSection'),
              icon: <Rows3 size={14} />,
              onSelect: () => onAddSection(stage),
            },
            {
              key: 'after',
              label: t('actions.addStageHere'),
              icon: <SquarePlus size={14} />,
              onSelect: () => onAddStageAfter(stage),
            },
            {
              key: 'delete',
              label: t('actions.deleteStage'),
              icon: <Trash2 size={14} className="text-danger" />,
              onSelect: () => onDeleteStage(stage),
            },
          ]}
          renderTrigger={({ toggle, triggerProps }) => (
            <Button
              variant="flat"
              size="s"
              iconOnly
              aria-label={t('actions.stageMenu')}
              onClick={toggle}
              {...triggerProps}
            >
              <Ellipsis size={14} />
            </Button>
          )}
        />
      </header>
      <div className="flex min-h-0 flex-1 thin-scrollbar flex-col gap-2 overflow-y-auto px-2 pb-2">
        <DropArea
          id={baseKey}
          leads={areaLeads(baseKey, column.leads)}
          nextCursor={areaCursor(baseKey, column.next_cursor)}
          loading={loadingKey === baseKey}
          onMore={() => onMore(stage, null, areaCursor(baseKey, column.next_cursor))}
          onOpen={onOpen}
          now={now}
          selection={selection}
          empty={sections.length === 0}
        />
        {sections.map((section) => {
          const key = dropId(stage.id, section.id);
          return (
            <div
              key={section.id}
              className="flex flex-col gap-1 rounded-xl border border-dashed border-line p-1"
            >
              <div className="flex items-center gap-1 px-1.5 pt-1">
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-secondary">
                  {section.name}
                </span>
                <span className="text-[11px] text-hint tabular-nums">{section.lead_count}</span>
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
                      onSelect: () => onDeleteSection(section),
                    },
                  ]}
                  renderTrigger={({ toggle, triggerProps }) => (
                    <Button
                      variant="flat"
                      size="s"
                      iconOnly
                      aria-label={t('actions.sectionMenu')}
                      onClick={toggle}
                      {...triggerProps}
                    >
                      <Ellipsis size={12} />
                    </Button>
                  )}
                />
              </div>
              <DropArea
                id={key}
                leads={areaLeads(key, section.leads)}
                nextCursor={areaCursor(key, section.next_cursor)}
                loading={loadingKey === key}
                onMore={() => onMore(stage, section.id, areaCursor(key, section.next_cursor))}
                onOpen={onOpen}
                now={now}
                selection={selection}
                empty
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
