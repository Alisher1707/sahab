import { useQuery } from '@tanstack/react-query';

import { scheduleService } from '@/services/schedule.service';

/** Jadval guruhlari — filial, filtr (`f`), "Hozir" va ötmiş (`as_of`) bo'yicha */
export const useSchedule = (branchId, params, enabled = true) =>
  useQuery({
    queryKey: ['schedule', branchId, params],
    queryFn: () => scheduleService.get(branchId, params),
    enabled: enabled && Boolean(branchId),
    staleTime: 60 * 1000,
  });

export const useScheduleSettings = () =>
  useQuery({
    queryKey: ['schedule-settings'],
    queryFn: scheduleService.settings,
    staleTime: 5 * 60 * 1000,
  });
