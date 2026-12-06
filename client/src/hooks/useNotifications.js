import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { notificationsService } from '@/services/notifications.service';

export const notificationKeys = {
  all: ['notifications'],
  list: (params) => ['notifications', 'list', params],
  summary: ['notifications', 'summary'],
  events: ['notifications', 'events'],
  preferences: ['notifications', 'preferences'],
};

/**
 * Cheksiz (sahifalab) ro'yxat. `params`: { is_read, category, search }.
 * Natija: { items, total, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage }
 */
export function useNotificationFeed(params = {}, enabled = true) {
  const query = useInfiniteQuery({
    queryKey: notificationKeys.list(params),
    queryFn: ({ pageParam }) => notificationsService.list({ ...params, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => last.next ?? undefined,
    enabled,
  });
  const items = useMemo(
    () => query.data?.pages.flatMap((page) => page.results) ?? [],
    [query.data],
  );
  return {
    items,
    total: query.data?.pages[0]?.count ?? 0,
    isLoading: query.isLoading,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    fetchNextPage: query.fetchNextPage,
  };
}

export const useNotificationSummary = () =>
  useQuery({
    queryKey: notificationKeys.summary,
    queryFn: notificationsService.summary,
    refetchInterval: 60 * 1000,
  });

export const useNotificationEvents = () =>
  useQuery({
    queryKey: notificationKeys.events,
    queryFn: notificationsService.events,
    staleTime: Infinity,
  });

export const useNotificationPreferences = () =>
  useQuery({ queryKey: notificationKeys.preferences, queryFn: notificationsService.preferences });

function useInvalidate(queryKey = notificationKeys.all) {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey });
}

export function useMarkNotificationsRead() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: notificationsService.markRead, onSuccess: invalidate });
}

export function useDeleteNotification() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: notificationsService.remove, onSuccess: invalidate });
}

export function useClearNotifications() {
  const invalidate = useInvalidate();
  return useMutation({ mutationFn: notificationsService.clear, onSuccess: invalidate });
}

export function useSaveNotificationPreferences() {
  const invalidate = useInvalidate(notificationKeys.preferences);
  return useMutation({ mutationFn: notificationsService.savePreferences, onSuccess: invalidate });
}

/** Panel va sahifa uchun umumiy amallar: ochish (o'qildi + o'tish), o'chirish, hammasini o'qildi */
export function useNotificationActions(onNavigate) {
  const markRead = useMarkNotificationsRead();
  const remove = useDeleteNotification();
  return {
    open: (notification) => {
      if (!notification.is_read) markRead.mutate([notification.id]);
      if (notification.link) onNavigate(notification.link);
    },
    remove: (id) => remove.mutate(id),
    markAllRead: () => markRead.mutate('all'),
    isMarkingAll: markRead.isPending && markRead.variables === 'all',
  };
}
