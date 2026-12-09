import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { peopleService } from '@/services/people.service';

export const useTeacherProfile = (id) =>
  useQuery({ queryKey: ['teacher', id], queryFn: () => peopleService.teacher(id) });

export const useStaffProfile = (id) =>
  useQuery({ queryKey: ['staff', id], queryFn: () => peopleService.staff(id) });

export const useMonthAttendance = (key, month) =>
  useQuery({
    queryKey: ['davomat', 'person-month', key, month],
    queryFn: () => peopleService.monthAttendance(key, month),
    placeholderData: (previous) => previous,
  });

export const useRoomsSummary = () =>
  useQuery({ queryKey: ['rooms', 'summary'], queryFn: peopleService.roomsSummary });

/** Mutatsiya: muvaffaqiyatdan keyin berilgan kalitlar (va global qidiruv) yangilanadi */
export function usePeopleMutation(mutationFn, keys) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      for (const key of keys) client.invalidateQueries({ queryKey: key });
      client.invalidateQueries({ queryKey: ['global-search'] });
    },
  });
}
