import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notificationsService } from '@/services/notifications.service';

export const notificationKeys = {
  all: ['notifications'],
  list: (unread) => ['notifications', 'list', unread ? 'unread' : 'all'],
  summary: ['notifications', 'summary'],
};

export const useNotifications = (unread, enabled = true) =>
  useQuery({
    queryKey: notificationKeys.list(unread),
    queryFn: () => notificationsService.list({ unread }),
    enabled,
  });

export const useNotificationSummary = () =>
  useQuery({
    queryKey: notificationKeys.summary,
    queryFn: notificationsService.summary,
    refetchInterval: 60 * 1000,
  });

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: notificationKeys.all });
}

export function useMarkNotificationsRead() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: notificationsService.markRead, onSuccess: invalidate });
}

export function useDeleteNotification() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: notificationsService.remove, onSuccess: invalidate });
}
