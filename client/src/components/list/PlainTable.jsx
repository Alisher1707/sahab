import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Spinner } from '@/components/ui/Spinner';
import { cn } from '@/utils/cn';

import { EmptyState } from './DataTable';

const compare = (a, b) => {
  if (a === b) return 0;
  if (a === null || a === undefined || a === '') return 1;
  if (b === null || b === undefined || b === '') return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'uz', { numeric: true });
};

/**
 * Gravity `Table` (oyna ichidagi oddiy jadval): 40px qatorlar, sarlavha 12/550,
 * `sortValue` berilgan ustunlar sarlavhasida ↑↓ belgisi bilan saralanadi.
 * columns: [{ id, name, align?, sortValue?(row), template(row) }]
 */
export function PlainTable({ columns, data, isLoading = false, emptyMessage, className }) {
  const [sort, setSort] = useState(null);

  const rows = useMemo(() => {
    const column = sort && columns.find((c) => c.id === sort.id);
    if (!column?.sortValue) return data;
    const sorted = [...data].sort((a, b) => compare(column.sortValue(a), column.sortValue(b)));
    return sort.order === 'desc' ? sorted.reverse() : sorted;
  }, [data, columns, sort]);

  const toggleSort = (column) =>
    setSort((current) => {
      if (current?.id !== column.id) return { id: column.id, order: 'desc' };
      if (current.order === 'desc') return { id: column.id, order: 'asc' };
      return null;
    });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10 text-secondary">
        <Spinner className="size-6" />
      </div>
    );
  }
  if (!rows.length) return <EmptyState text={emptyMessage} />;

  const cell = 'border-b border-line py-[10px] pe-2 ps-2 first:ps-3 align-middle';

  return (
    <table className={cn('w-full border-collapse text-[13px]', className)}>
      <thead>
        <tr>
          {columns.map((column) => {
            const active = sort?.id === column.id;
            const Icon = !active ? ArrowUpDown : sort.order === 'desc' ? ArrowDown : ArrowUp;
            return (
              <th
                key={column.id}
                className={cn(
                  cell,
                  'pt-[11px] text-start text-[12px] font-[550] whitespace-nowrap text-secondary',
                  column.align === 'end' && 'text-end',
                )}
              >
                {column.sortValue ? (
                  <button
                    type="button"
                    onClick={() => toggleSort(column)}
                    className={cn(
                      'inline-flex items-center gap-1 font-[inherit] text-inherit',
                      column.align === 'end' && 'flex-row-reverse',
                    )}
                  >
                    {column.name}
                    <Icon size={12} aria-hidden="true" />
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
        {rows.map((row) => (
          <tr key={row.id}>
            {columns.map((column) => (
              <td
                key={column.id}
                className={cn(cell, 'pt-[11px] text-primary', column.align === 'end' && 'text-end')}
              >
                {column.template(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
