import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { groupsService } from '@/services/groups.service';

export const useGroupsList = (branchId, params) =>
  useQuery({
    queryKey: ['groups', 'list', branchId, params],
    queryFn: () => groupsService.list(branchId, params),
    placeholderData: (previous) => previous,
  });

export function useArchiveGroups() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: groupsService.archive,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });
}

export function useCompleteGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: groupsService.complete,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });
}

function useGroupsMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['groups'] }),
  });
}

export const useBulkUpdateGroups = () => useGroupsMutation(groupsService.bulkUpdate);
export const useReorderGroups = () => useGroupsMutation(groupsService.reorder);
export const useImportGroups = () => useGroupsMutation(groupsService.importGroups);
