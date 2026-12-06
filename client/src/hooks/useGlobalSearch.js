import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { searchService } from '@/services/search.service';

export const MIN_SEARCH_LENGTH = 2;
const DEBOUNCE_MS = 300;

/** Qiymatni `delay` ms o'zgarmay turgandan keyin qaytaradi. */
export function useDebouncedValue(value, delay = DEBOUNCE_MS) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

/** Global qidiruv: kamida 2 ta belgi, 300 ms kutib so'rov yuboriladi. */
export function useGlobalSearch(rawQuery, branchId) {
  const query = useDebouncedValue(rawQuery).trim();

  const result = useQuery({
    queryKey: ['global-search', query, branchId ?? 'all'],
    queryFn: () => searchService.global(query, branchId),
    enabled: query.length >= MIN_SEARCH_LENGTH,
    staleTime: 30 * 1000,
  });

  return { ...result, query };
}
