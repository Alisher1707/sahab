import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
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

function ColumnRow({ column, visible, onToggle }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: column.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
      }}
      className="flex items-center justify-between"
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span
          {...attributes}
          {...listeners}
          className="flex cursor-grab touch-none text-secondary active:cursor-grabbing"
        >
          <GripVertical size={12} aria-hidden="true" />
        </span>
        <span className="truncate text-[15px] leading-5 text-primary">{column.label}</span>
      </div>
      <Button
        variant={visible ? 'flat-action' : 'flat'}
        size="s"
        iconOnly
        disabled={column.required}
        aria-pressed={visible}
        aria-label={column.label}
        onClick={() => !column.required && onToggle()}
      >
        {visible ? <Pin size={16} className="fill-current" /> : <PinOff size={16} />}
      </Button>
    </div>
  );
}

/**
 * "Ustunlar" popoveri (prod `ColumnVisibilityControl`): sudrab tartiblash,
 * ko'rsatish/yashirish (pin), "Barchasini ko'rsatish", "Qayta o'rnatish".
 * `settings` — useColumnSettings() natijasi.
 */
export function ColumnSettings({ settings, size = 'm' }) {
  const { t } = useTranslation('common');
  const [open, setOpen] = useState(false);
  const { orderedColumns, visibility, toggle, showAll, reset, setOrder } = settings;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const ids = orderedColumns.map((c) => c.id);
    setOrder(arrayMove(ids, ids.indexOf(active.id), ids.indexOf(over.id)));
  };

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      placement="bottom-end"
      className="w-[288px] rounded-2xl border border-line"
      trigger={
        <Button
          variant={open ? 'flat-action' : 'outlined'}
          size={size}
          iconOnly
          title={t('columns')}
          aria-label={t('columns')}
          aria-expanded={open}
          className={cn(open && 'bg-selection')}
          onClick={() => setOpen((value) => !value)}
        >
          <Settings size={16} />
        </Button>
      }
    >
      <div className="flex flex-col">
        <div className="border-b border-line p-3">
          <span className="text-[15px] leading-5 font-semibold">{t('columns')}</span>
        </div>
        <div className="max-h-96 thin-scrollbar space-y-2 overflow-y-auto p-3">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={orderedColumns.map((c) => c.id)}
              strategy={verticalListSortingStrategy}
            >
              {orderedColumns.map((column) => (
                <ColumnRow
                  key={column.id}
                  column={column}
                  visible={Boolean(visibility[column.id])}
                  onToggle={() => toggle(column.id)}
                />
              ))}
            </SortableContext>
          </DndContext>
        </div>
        <div className="flex gap-2 border-t border-line p-3">
          <Button variant="flat" size="s" fullWidth className="text-primary" onClick={showAll}>
            {t('showAll')}
          </Button>
          <Button variant="flat" size="s" fullWidth className="text-primary" onClick={reset}>
            {t('reset')}
          </Button>
        </div>
      </div>
    </Popover>
  );
}
