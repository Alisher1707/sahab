import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { oquvService } from '@/services/oquv.service';

import { useBranchId } from './useBranchId';
import { useUrlParams } from './useUrlParams';

/** Prod: hisobotlar 5 daqiqa yangi hisoblanadi, xavf ro'yxati — 1 daqiqa */
const STALE = 5 * 60 * 1000;
const RISK_STALE = 60 * 1000;
const keepPrevious = (previous) => previous;

const PERIOD_DEFAULTS = { from: '', to: '' };

/** Hisobot davri URL'da (?from=&to=). Berilmasa — server o'z standart davrini qaytaradi */
export function useOquvPeriod() {
  const [values, set] = useUrlParams(PERIOD_DEFAULTS);
  return {
    period: { date_from: values.from || undefined, date_to: values.to || undefined },
    setRange: (from, to) => set({ from, to }),
    isCustom: Boolean(values.from || values.to),
  };
}

export function useLtv(params, enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'ltv', branchId, params],
    queryFn: () => oquvService.ltv(branchId, params),
    enabled,
    placeholderData: keepPrevious,
    staleTime: STALE,
    retry: false,
  });
}

export function useLtvCohorts(period, enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'ltv-cohorts', branchId, period],
    queryFn: () => oquvService.ltvCohorts(branchId, period),
    enabled,
    staleTime: STALE,
    retry: false,
  });
}

export function useLtvAcquisition(period, enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'acquisition', branchId, period],
    queryFn: () => oquvService.ltvAcquisition(branchId, period),
    enabled,
    staleTime: STALE,
    retry: false,
  });
}

export function useLtvStudents(params, enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'ltv-students', branchId, params],
    queryFn: () => oquvService.ltvStudents(branchId, params),
    enabled: enabled && Boolean(params.group || params.teacher),
    staleTime: STALE,
    retry: false,
  });
}

export function useRetention(cut, params, enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'retention', branchId, cut, params],
    queryFn: () => oquvService.retention(branchId, cut, params),
    enabled,
    placeholderData: keepPrevious,
    staleTime: STALE,
    retry: false,
  });
}

export function useRetentionCohorts(period, enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'retention-cohorts', branchId, period],
    queryFn: () => oquvService.retentionCohorts(branchId, period),
    enabled,
    staleTime: STALE,
    retry: false,
  });
}

export function useRetentionReasons(period, enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'reasons', branchId, period],
    queryFn: () => oquvService.retentionReasons(branchId, period),
    enabled,
    staleTime: STALE,
    retry: false,
  });
}

export function useRisk(level, enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'risk', branchId, level],
    queryFn: () => oquvService.risk(branchId, level),
    enabled,
    placeholderData: keepPrevious,
    staleTime: RISK_STALE,
    retry: false,
  });
}

export function useFrozen(enabled = true) {
  const branchId = useBranchId();
  return useQuery({
    queryKey: ['oquv', 'frozen', branchId],
    queryFn: () => oquvService.frozen(branchId),
    enabled,
    staleTime: RISK_STALE,
    retry: false,
  });
}

export function useRiskContacts(entryId) {
  return useQuery({
    queryKey: ['oquv', 'contacts', entryId ?? 0],
    queryFn: () => oquvService.riskContacts(entryId),
    enabled: Boolean(entryId),
    retry: false,
  });
}

export function useOquvSettings(enabled = true) {
  return useQuery({
    queryKey: ['oquv', 'settings'],
    queryFn: oquvService.settings,
    enabled,
    retry: false,
  });
}

export function useModmeHistory(enabled = true) {
  return useQuery({
    queryKey: ['oquv-modme'],
    queryFn: oquvService.modmeHistory,
    enabled,
    retry: false,
  });
}

/** O'quv hisobotlarining hammasini qayta yuklash */
function useInvalidateOquv() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['oquv'] });
}

export function useRiskRefresh() {
  const branchId = useBranchId();
  const invalidate = useInvalidateOquv();
  return useMutation({
    mutationFn: () => oquvService.riskRefresh(branchId),
    onSuccess: invalidate,
  });
}

export function useRiskResult() {
  const invalidate = useInvalidateOquv();
  return useMutation({
    mutationFn: ({ entryId, ...payload }) => oquvService.riskResult(entryId, payload),
    onSuccess: invalidate,
  });
}

export function useSaveOquvSettings() {
  const invalidate = useInvalidateOquv();
  return useMutation({ mutationFn: oquvService.saveSettings, onSuccess: invalidate });
}

export function useStartModmeHistory() {
  return useMutation({ mutationFn: oquvService.startModmeHistory });
}
