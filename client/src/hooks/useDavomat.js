import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { davomatService } from '@/services/davomat.service';

const KEY = ['davomat'];

const useDv = (key, fn, options = {}) =>
  useQuery({ queryKey: [...KEY, ...key], queryFn: fn, placeholderData: (p) => p, ...options });

export const useDavomatStatus = () => useDv(['status'], davomatService.status);
export const useDavomatPeople = () => useDv(['people'], davomatService.people);
export const useDavomatToday = (filter) =>
  useDv(['today', filter], () => davomatService.today(filter), { refetchInterval: 60_000 });
export const useDavomatJournal = (month, filter) =>
  useDv(['journal', month, filter], () => davomatService.journal(month, filter));
export const useDavomatReport = (params) =>
  useDv(['report', params], () => davomatService.report(params));
export const useDavomatReview = () => useDv(['review'], davomatService.review);
export const useDavomatWork = (filter) =>
  useDv(['work', filter], () => davomatService.work(filter));
export const useDavomatDayOffs = (userId) =>
  useDv(['day-offs', userId], () => davomatService.dayOffs(userId), { enabled: Boolean(userId) });
export const useDavomatShifts = (params) =>
  useDv(['shifts', params], () => davomatService.shifts(params));
export const useDavomatSettings = () => useDv(['settings'], davomatService.settings);
export const useDavomatPlaces = () => useDv(['places'], davomatService.places);
export const useDavomatBot = () => useDv(['bot'], davomatService.bot);

/** Mutatsiya: muvaffaqiyatda butun Davomat keshi yangilanadi */
export function useDavomatMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
