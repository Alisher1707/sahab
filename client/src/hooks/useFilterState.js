import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { EMPTY_TREE, isRuleEmpty, parseTree, serializeTree, setRule } from '@/utils/filterTree';

/**
 * Filtr daraxti URL'ning `f` parametrida saqlanadi (prod kabi) — sahifa yangilansa ham,
 * havola ulashilsa ham filtr saqlanib qoladi.
 */
export function useFilterState(param = 'f') {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get(param);
  const tree = useMemo(() => parseTree(raw), [raw]);
  const rules = useMemo(() => tree.rules.filter((rule) => !isRuleEmpty(rule)), [tree]);

  const commit = useCallback(
    (update) =>
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const current = parseTree(prev.get(param));
          const value = serializeTree(typeof update === 'function' ? update(current) : update);
          if (value) next.set(param, value);
          else next.delete(param);
          next.delete('page');
          return next;
        },
        { replace: true },
      ),
    [param, setSearchParams],
  );

  const setValue = useCallback(
    (field, op, value) => commit((current) => setRule(current, field, op, value)),
    [commit],
  );
  const removeRule = useCallback(
    (field) => commit((current) => setRule(current, field, null)),
    [commit],
  );
  const clear = useCallback(() => commit(EMPTY_TREE), [commit]);
  const getRule = useCallback((field) => rules.find((rule) => rule.field === field), [rules]);

  return {
    tree,
    rules,
    raw: raw ?? '',
    count: rules.length,
    getRule,
    setValue,
    setTree: commit,
    removeRule,
    clear,
  };
}
