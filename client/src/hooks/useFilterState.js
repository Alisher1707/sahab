import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { EMPTY_TREE, isRuleEmpty, parseTree, serializeTree, setRule } from '@/utils/filterTree';
import { readLegacyFilters } from '@/utils/legacyFilters';

/** Eski parametrlardan kelgan shartlar daraxtga qo'shiladi (bir xil maydon — almashtiriladi) */
const mergeLegacy = (tree, legacyRules) => ({
  ...tree,
  rules: [
    ...tree.rules.filter((rule) => !legacyRules.some((l) => l.field === rule.field)),
    ...legacyRules,
  ],
});

/**
 * Filtr daraxti URL'ning `f` parametrida saqlanadi (prod kabi) — sahifa yangilansa ham,
 * havola ulashilsa ham filtr saqlanib qoladi.
 * legacyPage: 'students' | 'groups' — eski parametrlar (`?studentStatus=active`) `f` ga o'giriladi.
 */
export function useFilterState(param = 'f', legacyPage) {
  const [searchParams, setSearchParams] = useSearchParams();
  const legacy = useMemo(
    () => readLegacyFilters(searchParams, legacyPage),
    [searchParams, legacyPage],
  );
  const stored = searchParams.get(param);
  const raw = legacy.consumed.length
    ? serializeTree(mergeLegacy(parseTree(stored), legacy.rules))
    : stored;
  const tree = useMemo(() => parseTree(raw), [raw]);
  const rules = useMemo(() => tree.rules.filter((rule) => !isRuleEmpty(rule)), [tree]);

  // URL prod kabi `f=...` ko'rinishiga keltiriladi
  useEffect(() => {
    if (!legacy.consumed.length) return;
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        legacy.consumed.forEach((key) => next.delete(key));
        if (raw) next.set(param, raw);
        else next.delete(param);
        return next;
      },
      { replace: true },
    );
  }, [legacy, raw, param, setSearchParams]);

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
