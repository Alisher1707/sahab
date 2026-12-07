import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { filtersService } from '@/services/filters.service';

/** Modul filtr sxemasi (tanlangan tilda) */
export const useFilterSchema = (module) => {
  const { i18n } = useTranslation();
  return useQuery({
    queryKey: ['filters', 'schema', module, i18n.resolvedLanguage],
    queryFn: () => filtersService.schema(module),
    staleTime: 5 * 60 * 1000,
  });
};

/** Facet sonlari, jami va "Nega shuncha?" qadamlari */
export const useFilterFacets = (module, branchId, params, enabled = true) =>
  useQuery({
    queryKey: [module, 'facets', branchId, params],
    queryFn: () => filtersService.facets(module, branchId, params),
    enabled,
    placeholderData: (previous) => previous,
  });
