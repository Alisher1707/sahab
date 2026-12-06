import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { studentsService } from '@/services/students.service';

export const studentKeys = {
  assignGroups: (branchId, search) => ['students', 'assign-groups', branchId, search],
  tags: (branchId) => ['tags', branchId],
  leadStages: ['sales', 'lead-stages'],
  leadEntry: ['students', 'lead-entry'],
};

export const useAssignGroups = (branchId, search, enabled) =>
  useQuery({
    queryKey: studentKeys.assignGroups(branchId, search),
    queryFn: () => studentsService.listGroupsForAssign(branchId, search),
    enabled,
    placeholderData: (previous) => previous,
  });

export const useTags = (branchId) =>
  useQuery({
    queryKey: studentKeys.tags(branchId),
    queryFn: () => studentsService.listTags(branchId),
  });

export const useLeadStages = () =>
  useQuery({ queryKey: studentKeys.leadStages, queryFn: studentsService.listLeadStages });

export const useLeadEntry = () =>
  useQuery({ queryKey: studentKeys.leadEntry, queryFn: studentsService.getLeadEntry });

export function useSetLeadEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: studentsService.setLeadEntry,
    onSuccess: (data) => queryClient.setQueryData(studentKeys.leadEntry, data),
  });
}

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: studentsService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['students'] });
    },
  });
}
