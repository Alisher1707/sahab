import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { qualityService } from '@/services/quality.service';

const KEY = ['quality'];

export const useQualitySummary = (branchId, month) =>
  useQuery({
    queryKey: [...KEY, 'summary', branchId, month],
    queryFn: () => qualityService.summary(branchId, month),
  });

export const useQualityFindings = (branchId, params) =>
  useQuery({
    queryKey: [...KEY, 'findings', branchId, params],
    queryFn: () => qualityService.findings(branchId, params),
    placeholderData: (previous) => previous,
  });

export const useQualitySettings = () =>
  useQuery({ queryKey: [...KEY, 'settings'], queryFn: qualityService.settings });

/** Mutatsiya: Sifat nazoratchi va bosh sahifa keshi yangilanadi */
export function useQualityMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: KEY }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]),
  });
}
