import { useCallback, useMemo, useState } from 'react';

import { storage } from '@/utils/storage';

/** Har doim boshida / oxirida turadigan xizmat ustunlari */
const PINNED_START = new Set(['drag', 'select', 'checkbox', 'index']);
const PINNED_END = new Set(['action', 'actions']);

/**
 * Jadval ustunlarining ko'rinishi va tartibi (prod `ColumnVisibilityControl` hook'i).
 * localStorage: `<storageKey>` — { id: boolean }, `<storageKey>-order` — [id, ...].
 * columns: [{ id, label, required? }]
 */
export function useColumnSettings({ columns, initialState, storageKey }) {
  const orderKey = `${storageKey}-order`;

  const [visibility, setVisibilityState] = useState(() => ({
    ...(initialState ?? Object.fromEntries(columns.map((c) => [c.id, true]))),
    ...(storage.getJSON(storageKey) ?? {}),
  }));

  const [order, setOrderState] = useState(() => {
    const ids = columns.map((c) => c.id);
    const saved = (storage.getJSON(orderKey) ?? []).filter((id) => ids.includes(id));
    return [...saved, ...ids.filter((id) => !saved.includes(id))];
  });

  const setVisibility = useCallback(
    (next) => {
      setVisibilityState(next);
      storage.setJSON(storageKey, next);
    },
    [storageKey],
  );

  const setOrder = useCallback(
    (next) => {
      setOrderState(next);
      storage.setJSON(orderKey, next);
    },
    [orderKey],
  );

  const toggle = useCallback(
    (id) => setVisibility({ ...visibility, [id]: !visibility[id] }),
    [visibility, setVisibility],
  );

  const showAll = useCallback(
    () => setVisibility(Object.fromEntries(columns.map((c) => [c.id, true]))),
    [columns, setVisibility],
  );

  const reset = useCallback(() => {
    setVisibility(initialState ?? Object.fromEntries(columns.map((c) => [c.id, true])));
    setOrder(columns.map((c) => c.id));
  }, [columns, initialState, setOrder, setVisibility]);

  /** Jadval ustunlarini saqlangan tartibda saralaydi */
  const orderColumns = useCallback(
    (list) => {
      const position = new Map(order.map((id, index) => [id, index]));
      const rank = (column) => {
        if (PINNED_START.has(column.id)) return Number.MIN_SAFE_INTEGER;
        if (PINNED_END.has(column.id)) return Number.MAX_SAFE_INTEGER;
        return position.get(column.id) ?? Number.MAX_SAFE_INTEGER - 1;
      };
      return [...list].sort((a, b) => rank(a) - rank(b));
    },
    [order],
  );

  const orderedColumns = useMemo(
    () => [...columns].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)),
    [columns, order],
  );

  return {
    visibility,
    toggle,
    showAll,
    reset,
    order,
    setOrder,
    orderColumns,
    orderedColumns,
  };
}
