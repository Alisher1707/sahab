import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { filtersService } from '@/services/filters.service';

/** Modul filtr sxemasi (tanlangan tilda) */
export const useFilterSchema = (module, extra) => {
  const { i18n } = useTranslation();
  return useQuery({
    queryKey: ['filters', 'schema', module, i18n.resolvedLanguage, extra],
    queryFn: () => filtersService.schema(module, extra),
    staleTime: 5 * 60 * 1000,
  });
};

/** Facet sonlari, jami va "Nega shuncha?" qadamlari */
export const useFilterFacets = (module, branchId, params, enabled = true, extra) =>
  useQuery({
    queryKey: [module, 'facets', branchId, params, extra],
    queryFn: () => filtersService.facets(module, branchId, params, extra),
    enabled,
    placeholderData: (previous) => previous,
  });
