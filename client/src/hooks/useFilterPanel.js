import { useCallback, useState } from 'react';

/**
 * Filtr panelini boshqarish: { open, field } — `field` ochiq turgan maydon tahrirlagichi.
 * Chip bosilganda `show(field)` — panel shu maydon bilan ochiladi.
 */
export function useFilterPanel() {
  const [state, setState] = useState({ open: false, field: null });
  const show = useCallback((field = null) => setState({ open: true, field }), []);
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  const toggle = useCallback(
    () =>
      setState((s) => (s.open && !s.field ? { ...s, open: false } : { open: true, field: null })),
    [],
  );
  const setField = useCallback(
    (update) =>
      setState((s) => ({ ...s, field: typeof update === 'function' ? update(s.field) : update })),
    [],
  );
  return { ...state, show, close, toggle, setField };
}
