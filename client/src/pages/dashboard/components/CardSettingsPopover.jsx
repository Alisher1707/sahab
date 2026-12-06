import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Pin, PinOff, Settings } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Popover } from '@/components/ui/Popover';
import { cn } from '@/utils/cn';

function SortableRow({ card, onTogglePin }) {
  const { t } = useTranslation();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.key,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex h-6 items-center justify-between rounded-md',
        isDragging && 'relative z-10 bg-ctl-hover',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span
          {...attributes}
          {...listeners}
          aria-label={t('dashboard.cardSettings.drag')}
          className="flex cursor-grab touch-none text-secondary active:cursor-grabbing"
        >
          <GripVertical size={12} aria-hidden="true" />
        </span>
        <span
          className={cn(
            'truncate text-[15px] leading-5',
            card.hidden ? 'text-secondary' : 'text-primary',
          )}
        >
          {t(`dashboard.cards.${card.key}`)}
        </span>
      </div>
      <Button
        variant={card.hidden ? 'flat' : 'flat-action'}
        size="s"
        iconOnly
        aria-pressed={!card.hidden}
        aria-label={
          card.hidden ? t('dashboard.cardSettings.pin') : t('dashboard.cardSettings.unpin')
        }
        onClick={() => onTogglePin(card.key)}
      >
        {card.hidden ? <PinOff size={16} /> : <Pin size={16} className="fill-current" />}
      </Button>
    </div>
  );
}

/** "Kartalarni sozlash": sudrab tartiblash, ko'rsatish/yashirish, hammasini ko'rsatish, qayta o'rnatish. */
export function CardSettingsPopover({ cards, onReorder, onTogglePin, onShowAll, onReset }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }) => {
    if (over && active.id !== over.id) onReorder(active.id, over.id);
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      placement="bottom-end"
      className="w-[288px] rounded-2xl border border-line"
      trigger={
        <Button
          variant={open ? 'selected' : 'outlined'}
          size="m"
          iconOnly
          aria-label={t('dashboard.settingsToggle')}
          aria-expanded={open}
          title={t('dashboard.settingsToggle')}
          onClick={() => setOpen((value) => !value)}
        >
          <Settings size={16} />
        </Button>
      }
    >
      <div className="flex flex-col">
        <div className="border-b border-line p-3">
          <span className="text-[17px] leading-6 font-semibold">
            {t('dashboard.cardSettings.title')}
          </span>
        </div>

        <div className="max-h-96 thin-scrollbar space-y-2 overflow-y-auto p-3">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={cards.map((card) => card.key)}
              strategy={verticalListSortingStrategy}
            >
              {cards.map((card) => (
                <SortableRow key={card.key} card={card} onTogglePin={onTogglePin} />
              ))}
            </SortableContext>
          </DndContext>
        </div>

        <div className="flex gap-2 border-t border-line p-3">
          <Button variant="flat" size="s" fullWidth className="text-primary" onClick={onShowAll}>
            {t('dashboard.cardSettings.showAll')}
          </Button>
          <Button variant="flat" size="s" fullWidth className="text-primary" onClick={onReset}>
            {t('dashboard.cardSettings.reset')}
          </Button>
        </div>
      </div>
    </Popover>
  );
}
