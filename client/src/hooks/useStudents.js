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
      queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export const useStudentsList = (branchId, params) =>
  useQuery({
    queryKey: ['students', 'list', branchId, params],
    queryFn: () => studentsService.list(branchId, params),
    placeholderData: (previous) => previous,
  });

export const useStudentChipStats = (branchId) =>
  useQuery({
    queryKey: ['students', 'chip-stats', branchId],
    queryFn: () => studentsService.chipStats(branchId),
  });

/** Ro'yxatdagi ommaviy amallardan keyin: ro'yxatlar, talaba sahifalari va dashboard yangilanadi */
function useListMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['student'] });
      queryClient.invalidateQueries({ queryKey: ['student-payments'] });
      queryClient.invalidateQueries({ queryKey: ['student-activities'] });
      queryClient.invalidateQueries({ queryKey: ['groups'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export const useArchiveStudents = () => useListMutation(studentsService.archive);
export const useBulkUpdateStudents = () => useListMutation(studentsService.bulkUpdate);
export const useEnrollStudents = () => useListMutation(studentsService.enrollMany);
export const useBulkActivate = () => useListMutation(studentsService.bulkActivate);
export const useMergeStudents = () => useListMutation(studentsService.merge);
export const useImportStudents = () => useListMutation(studentsService.importStudents);
export const useSendStudentsSms = () => useListMutation(studentsService.sendSms);

export const useBulkActivatePreview = (studentIds, activeFrom, enabled) =>
  useQuery({
    queryKey: ['students', 'bulk-activate-preview', studentIds, activeFrom ?? 'today'],
    queryFn: () => studentsService.bulkActivatePreview({ studentIds, activeFrom }),
    enabled: enabled && studentIds.length > 0,
    placeholderData: (previous) => previous,
    staleTime: 0,
  });
