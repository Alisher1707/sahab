import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchBlob, linksService } from '@/services/marketing.service';

const KEY = 'marketing';

/** Marketing mutatsiyasi: muvaffaqiyatda berilgan kalitlar (standart — hammasi) yangilanadi */
function useMarketingMutation(mutationFn, invalidate = [[KEY]]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}

/* ---------- Havola va QR ---------- */

export const useLinks = (params) =>
  useQuery({
    queryKey: [KEY, 'links', 'list', params],
    queryFn: () => linksService.list(params),
    placeholderData: (previous) => previous,
  });

export const useLinkOptions = (enabled = true) =>
  useQuery({
    queryKey: [KEY, 'links', 'options'],
    queryFn: linksService.options,
    enabled,
    staleTime: 5 * 60 * 1000,
  });

export const useCreateLink = () => useMarketingMutation(linksService.create, [[KEY, 'links']]);
export const useUpdateLink = () => useMarketingMutation(linksService.update, [[KEY, 'links']]);
export const useDeleteLink = () => useMarketingMutation(linksService.remove, [[KEY, 'links']]);

/** Blob → data URL (kichik rasmlar uchun: object URL'ni bo'shatish kerak emas) */
const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Avtorizatsiyali rasm (QR) → data URL */
export function useBlobUrl(url, params, enabled = true) {
  const query = useQuery({
    queryKey: [KEY, 'blob', url, params ?? {}],
    queryFn: async () => toDataUrl(await fetchBlob(url, params)),
    enabled: Boolean(url) && enabled,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  return { url: query.data ?? null, isLoading: query.isLoading, isError: query.isError };
}
