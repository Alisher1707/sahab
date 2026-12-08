import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  campaignsService,
  connectService,
  fetchBlob,
  leadSourceStandardsService,
  linksService,
  marketingSettingsService,
} from '@/services/marketing.service';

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

/* ---------- Kampaniyalar ---------- */

export const useCampaigns = (params) =>
  useQuery({
    queryKey: [KEY, 'campaigns', params],
    queryFn: () => campaignsService.list(params),
    placeholderData: (previous) => previous,
  });

const LEADS_PAGE = 50;

/** Kampaniya (yoki e'lon) lidlari — sahifalab, "Yana ko'rsatish" bilan */
export const useCampaignLeads = (id, params) =>
  useInfiniteQuery({
    queryKey: [KEY, 'campaigns', id, 'leads', params],
    queryFn: ({ pageParam }) =>
      campaignsService.leads(id, { ...params, limit: LEADS_PAGE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.data.has_more ? last.data.offset + last.data.limit : undefined,
    enabled: Boolean(id),
  });

export const useCreateManualSpend = () =>
  useMarketingMutation(campaignsService.createManualSpend, [[KEY, 'campaigns']]);
export const useDeleteManualSpend = () =>
  useMarketingMutation(campaignsService.deleteManualSpend, [[KEY, 'campaigns']]);

export const useAudiences = (enabled = true) =>
  useQuery({
    queryKey: [KEY, 'audiences'],
    queryFn: campaignsService.audiences,
    enabled,
    retry: false,
    staleTime: 60 * 1000,
  });

export const useBoosts = () =>
  useQuery({ queryKey: [KEY, 'boosts'], queryFn: campaignsService.boosts, retry: false });

/* ---------- Ulash va sozlamalar ---------- */

export const useConnectOverview = () =>
  useQuery({ queryKey: [KEY, 'connect'], queryFn: connectService.overview, staleTime: 30 * 1000 });

// Ulanish o'zgarsa kampaniyalar ham qayta o'qiladi
const CONNECT_KEYS = [
  [KEY, 'connect'],
  [KEY, 'campaigns'],
];
export const useMetaConnectUrl = () => useMutation({ mutationFn: connectService.metaUrl });
export const useYoutubeConnectUrl = () => useMutation({ mutationFn: connectService.youtubeUrl });
export const useMetaSync = () => useMarketingMutation(connectService.metaSync, CONNECT_KEYS);
export const useMetaDisconnect = () =>
  useMarketingMutation(connectService.metaDisconnect, CONNECT_KEYS);
export const useToggleAdAccount = () =>
  useMarketingMutation(connectService.toggleAdAccount, CONNECT_KEYS);
export const useConnectChannel = () =>
  useMarketingMutation(connectService.connectChannel, [[KEY, 'connect']]);
export const useDisconnectChannel = () =>
  useMarketingMutation(connectService.disconnectChannel, [[KEY, 'connect']]);
export const useYoutubeSync = () =>
  useMarketingMutation(connectService.youtubeSync, [[KEY, 'connect']]);
export const useYoutubeDisconnect = () =>
  useMarketingMutation(connectService.youtubeDisconnect, [[KEY, 'connect']]);

export const useLeadForms = (enabled = true) =>
  useQuery({
    queryKey: [KEY, 'lead-forms'],
    queryFn: connectService.leadForms,
    enabled,
    retry: false,
  });

export const useMarketingSettings = () =>
  useQuery({ queryKey: [KEY, 'settings'], queryFn: marketingSettingsService.get });

export const useUpdateMarketingSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: marketingSettingsService.update,
    onSuccess: (response) => queryClient.setQueryData([KEY, 'settings'], response),
  });
};

export const useTestWeeklySummary = () =>
  useMutation({ mutationFn: marketingSettingsService.testWeekly });

/* ---------- Lid manbalari (Sotuv bilan umumiy) ---------- */

const STANDARDS_KEY = ['sales', 'integrations', 'standards'];

export const useLeadSourceStandards = () =>
  useQuery({
    queryKey: STANDARDS_KEY,
    queryFn: leadSourceStandardsService.get,
    staleTime: 30 * 1000,
  });

export const useUpdateLeadSourceStandards = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leadSourceStandardsService.update,
    onSuccess: (response) => queryClient.setQueryData(STANDARDS_KEY, response),
  });
};
