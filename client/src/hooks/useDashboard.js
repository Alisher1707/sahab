import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { dashboardService } from '@/services/dashboard.service';
import { toIsoDate } from '@/utils/date';

const rangeKey = ({ from, to }) => [toIsoDate(from), toIsoDate(to)];

export const dashboardKeys = {
  summary: (branchId, ym) => ['dashboard', branchId, 'summary', ym.year, ym.month],
  growth: (branchId, range) => ['dashboard', branchId, 'growth', ...rangeKey(range)],
  incomeDebt: (branchId, range) => ['dashboard', branchId, 'income-debt', ...rangeKey(range)],
  financeMonthly: (branchId, months) => ['dashboard', branchId, 'finance-monthly', months],
  cardPrefs: ['dashboard', 'card-prefs'],
};

export const useDashboardSummary = (branchId, ym) =>
  useQuery({
    queryKey: dashboardKeys.summary(branchId, ym),
    queryFn: () => dashboardService.getSummary(branchId, ym),
    placeholderData: (previous) => previous,
  });

export const useActiveStudentsGrowth = (branchId, range) =>
  useQuery({
    queryKey: dashboardKeys.growth(branchId, range),
    queryFn: () => dashboardService.getActiveStudentsGrowth(branchId, range),
    placeholderData: (previous) => previous,
  });

export const useIncomeDebt = (branchId, range) =>
  useQuery({
    queryKey: dashboardKeys.incomeDebt(branchId, range),
    queryFn: () => dashboardService.getIncomeDebt(branchId, range),
    placeholderData: (previous) => previous,
  });

export const useFinanceMonthly = (branchId, months) =>
  useQuery({
    queryKey: dashboardKeys.financeMonthly(branchId, months),
    queryFn: () => dashboardService.getFinanceMonthly(branchId, months),
    placeholderData: (previous) => previous,
  });

export const useCardPrefs = () =>
  useQuery({ queryKey: dashboardKeys.cardPrefs, queryFn: dashboardService.getCardPrefs });

/** Optimistik saqlash: ekran darhol yangilanadi, xato bo'lsa — eski holatga qaytadi. */
export function useSaveCardPrefs() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: dashboardService.saveCardPrefs,
    onMutate: async (prefs) => {
      await queryClient.cancelQueries({ queryKey: dashboardKeys.cardPrefs });
      const previous = queryClient.getQueryData(dashboardKeys.cardPrefs);
      queryClient.setQueryData(dashboardKeys.cardPrefs, prefs);
      return { previous };
    },
    onError: (_error, _prefs, context) => {
      queryClient.setQueryData(dashboardKeys.cardPrefs, context?.previous ?? null);
    },
  });
}
