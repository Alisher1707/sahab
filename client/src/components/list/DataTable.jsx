import {
  closestCenter,
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowDown, ArrowUp, GripVertical, Inbox } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Checkbox } from '@/components/ui/Checkbox';
import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/number';

import { Pagination } from './Pagination';

const MAX_PAGE_SIZE = 500;

/** Bo'sh ro'yxat (prod: 56px ikonka qutisi + "Ma'lumot yo'q") */
export function EmptyState({ text, className }) {
  const { t } = useTranslation('common');
  return (
    <div className={cn('flex w-full flex-col items-center gap-3 py-12 text-center', className)}>
      <span className="flex size-14 items-center justify-center rounded-2xl bg-selection text-text-brand">
        <Inbox size={26} aria-hidden="true" />
      </span>
      <span className="text-[13px] text-secondary">{text ?? t('staff.noData')}</span>
    </div>
  );
}

/** Sudraladigan qator (prod he: chap chetdagi tutqich) */
function SortableRow({ id, children, ...props }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });
  return (
    <tr
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.6 : 1,
      }}
      {...props}
    >
      <td className="w-[1%] pe-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          onClick={(event) => event.stopPropagation()}
          className="sh-row-actions flex cursor-grab touch-none items-center justify-center p-1 text-secondary hover:text-primary active:cursor-grabbing"
        >
          <GripVertical size={14} aria-hidden="true" />
        </button>
      </td>
      {children}
    </tr>
  );
}

const compare = (a, b) => {
  if (a === b) return 0;
  if (a === null || a === undefined || a === '') return 1;
  if (b === null || b === undefined || b === '') return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'uz', { numeric: true });
};

/**
 * Ro'yxat jadvali (prod `UG`): shisha karta, yopishqoq sarlavha, tanlash katakchalari,
 * ustun bo'yicha saralash, pastda "1–26 / 26" + sahifalash + sahifa hajmi.
 *
 * columns: [{ id, name, align?, width?, className?, template(row, index), sortValue?(row) }]
 * pagination: { page, pageSize, total, onUpdate }
 * onReorder(rows): berilsa — qatorlarni sudrab tartiblash (saralash yoqilmaganda)
 */
export function DataTable({
  data,
  columns,
  isLoading = false,
  selectedIds,
  onSelectionChange,
  onRowClick,
  getRowProps,
  pagination,
  onPageSizeChange,
  onReorder,
  toolbar,
  className,
}) {
  const [sort, setSort] = useState(null);
  const [dragged, setDragged] = useState(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const pageSize = pagination?.pageSize ?? 50;
  const [pageSizeText, setPageSizeText] = useState(String(pageSize));
  const [syncedSize, setSyncedSize] = useState(pageSize);
  // Tashqaridan o'zgargan sahifa hajmini maydonga ko'chirish
  if (syncedSize !== pageSize) {
    setSyncedSize(pageSize);
    setPageSizeText(String(pageSize));
  }

  const sortedRows = useMemo(() => {
    const column = sort && columns.find((c) => c.id === sort.id);
    if (!column?.sortValue) return data;
    const sorted = [...data].sort((a, b) => compare(column.sortValue(a), column.sortValue(b)));
    return sort.order === 'desc' ? sorted.reverse() : sorted;
  }, [data, columns, sort]);
  // Sudrab qo'yilgandan keyin server javobi kelguncha yangi tartib ko'rinadi
  const rows = dragged && dragged.source === data ? dragged.rows : sortedRows;
  const draggable = Boolean(onReorder) && !sort;

  const onDragEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = rows.findIndex((row) => row.id === active.id);
    const to = rows.findIndex((row) => row.id === over.id);
    const next = arrayMove(rows, from, to);
    setDragged({ source: data, rows: next });
    onReorder(next);
  };

  const selectable = Boolean(onSelectionChange);
  const selected = new Set(selectedIds ?? []);
  const allSelected = rows.length > 0 && rows.every((row) => selected.has(row.id));
  const someSelected = !allSelected && rows.some((row) => selected.has(row.id));

  const toggleAll = (checked) => {
    const ids = rows.map((row) => row.id);
    const rest = (selectedIds ?? []).filter((id) => !ids.includes(id));
    onSelectionChange(checked ? [...rest, ...ids] : rest);
  };

  const toggleRow = (id, checked) =>
    onSelectionChange(
      checked ? [...(selectedIds ?? []), id] : (selectedIds ?? []).filter((x) => x !== id),
    );

  const toggleSort = (column) =>
    setSort((current) => {
      if (current?.id !== column.id) return { id: column.id, order: 'asc' };
      if (current.order === 'asc') return { id: column.id, order: 'desc' };
      return null;
    });

  const applyPageSize = () => {
    const parsed = parseInt(pageSizeText, 10);
    const size = Number.isNaN(parsed) ? 50 : Math.min(Math.max(parsed, 1), MAX_PAGE_SIZE);
    setPageSizeText(String(size));
    onPageSizeChange?.(size);
  };

  const renderBody = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center py-10 text-secondary">
          <Spinner className="size-6" />
        </div>
      );
    }
    if (!rows.length) return <EmptyState />;

    const table = (
      <div className="min-h-0 w-full flex-1 thin-scrollbar overflow-auto">
        <table className="sh-table">
          <thead>
            <tr>
              {draggable && <th className="w-[1%]" />}
              {selectable && (
                <th className="w-[1%]">
                  <Checkbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={toggleAll}
                    aria-label="all"
                  />
                </th>
              )}
              {columns.map((column) => {
                const sortable = Boolean(column.sortValue);
                const active = sort?.id === column.id;
                const SortIcon = active && sort.order === 'desc' ? ArrowDown : ArrowUp;
                return (
                  <th
                    key={column.id}
                    style={{ width: column.width }}
                    className={cn(column.align === 'end' && 'text-end', column.headClassName)}
                    aria-sort={
                      active ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined
                    }
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column)}
                        className={cn(
                          'group/sort inline-flex items-center gap-1 font-[inherit] text-inherit',
                          column.align === 'end' && 'flex-row-reverse',
                        )}
                      >
                        {column.name}
                        <SortIcon
                          size={12}
                          aria-hidden="true"
                          className={cn(
                            'transition-opacity',
                            active ? 'opacity-100' : 'opacity-0 group-hover/sort:opacity-100',
                          )}
                        />
                      </button>
                    ) : (
                      column.name
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const extra = getRowProps?.(row) ?? {};
              const Row = draggable ? SortableRow : 'tr';
              return (
                <Row
                  key={row.id}
                  {...(draggable ? { id: row.id } : {})}
                  data-interactive={onRowClick ? '' : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(onRowClick && 'cursor-pointer', extra.className)}
                  data-danger={extra.danger ? '' : undefined}
                >
                  {selectable && (
                    <td className="w-[1%]" onClick={(event) => event.stopPropagation()}>
                      <Checkbox
                        checked={selected.has(row.id)}
                        onChange={(checked) => toggleRow(row.id, checked)}
                        aria-label={String(row.id)}
                      />
                    </td>
                  )}
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      style={{ width: column.width }}
                      className={cn(column.align === 'end' && 'text-end', column.className)}
                    >
                      {column.template(row, index)}
                    </td>
                  ))}
                </Row>
              );
            })}
          </tbody>
        </table>
      </div>
    );
    if (!draggable) return table;
    return (
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        onDragEnd={onDragEnd}
      >
        <SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
          {table}
        </SortableContext>
      </DndContext>
    );
  };

  const showFooter = pagination && pagination.total > 10;

  return (
    <div
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-[20px] glass-card text-[13px]',
        className,
      )}
    >
      {toolbar && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          {toolbar}
        </div>
      )}
      <div className="flex min-h-0 grow flex-col overflow-hidden">{renderBody()}</div>
      {showFooter && (
        <div className="flex items-center justify-end gap-2 border-t border-line px-4 py-3">
          <span className="me-auto whitespace-nowrap text-secondary tabular-nums">
            {(pagination.page - 1) * pagination.pageSize + 1}–
            {Math.min(pagination.page * pagination.pageSize, pagination.total)} /{' '}
            {formatNumber(pagination.total)}
          </span>
          {pagination.total > pagination.pageSize && (
            <Pagination {...pagination} className="justify-end" />
          )}
          {onPageSizeChange && (
            <input
              type="number"
              min={1}
              max={MAX_PAGE_SIZE}
              value={pageSizeText}
              onChange={(event) => setPageSizeText(event.target.value)}
              onBlur={applyPageSize}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              className="h-7 w-[72px] rounded-[10px] border border-ctl-line bg-ctl px-3 text-[13px] text-primary outline-none hover:border-line-hover focus:border-line-active"
            />
          )}
        </div>
      )}
    </div>
  );
}
