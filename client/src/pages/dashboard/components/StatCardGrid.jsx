import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { useRef } from 'react';

import { BRANCH_PAGES, branchPath } from '@/config/routes';
import { useElementWidth } from '@/hooks/useElementWidth';

import { StatCard } from './StatCard';

const MIN_CARD_WIDTH = 140;
const GAP = 8;
const MAX_COLUMNS = 8;

/** Kartalar to'ri: kenglikka qarab 2..8 ustun, sudrab tartiblanadi. */
export function StatCardGrid({ cards, stats, branchId, helpMode, onHelp, onReorder }) {
  const [ref, width] = useElementWidth();
  const lastDragEnd = useRef(0);

  const columns = Math.max(
    2,
    Math.min(MAX_COLUMNS, Math.floor((width + GAP) / (MIN_CARD_WIDTH + GAP)) || MAX_COLUMNS),
  );

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }) => {
    lastDragEnd.current = Date.now();
    if (over && active.id !== over.id) onReorder(active.id, over.id);
  };

  return (
    <div ref={ref}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={cards.map((card) => card.key)} strategy={rectSortingStrategy}>
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {cards.map((card) => (
              <StatCard
                key={card.key}
                card={card}
                value={stats?.[card.key]}
                href={branchPath(branchId, card.link.page, card.link.search)}
                debtorsBoardHref={branchPath(branchId, BRANCH_PAGES.debtorsBoard)}
                helpMode={helpMode}
                onHelp={onHelp}
                shouldSuppressClick={() => Date.now() - lastDragEnd.current < 250}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}
