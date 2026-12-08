import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  campaignsService,
  connectService,
  fetchBlob,
  leadSourceStandardsService,
  linksService,
  marketingSettingsService,
  postsService,
  reportsService,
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

/* ---------- Postlar ---------- */

const POSTS = [KEY, 'posts'];

/** Joylanayotgan post bo'lsa — holat tez-tez yangilanadi */
const pollWhilePublishing = (items) =>
  items.some((post) => post.status === 'publishing')
    ? 4000
    : items.some((post) => post.status === 'processing')
      ? 15000
      : false;

export const usePosts = (params) =>
  useQuery({
    queryKey: [...POSTS, 'list', params],
    queryFn: () => postsService.list(params),
    placeholderData: (previous) => previous,
    refetchInterval: (query) => pollWhilePublishing(query.state.data?.data?.items ?? []),
  });

export const usePost = (id) =>
  useQuery({
    queryKey: [...POSTS, 'detail', id],
    queryFn: () => postsService.detail(id),
    enabled: Boolean(id),
    refetchInterval: (query) =>
      pollWhilePublishing(query.state.data ? [query.state.data.data] : []),
  });

export const usePostOptions = () =>
  useQuery({
    queryKey: [...POSTS, 'options'],
    queryFn: postsService.options,
    staleTime: 60 * 1000,
  });
export const usePostLimits = () =>
  useQuery({ queryKey: [...POSTS, 'limits'], queryFn: postsService.limits, staleTime: 60 * 1000 });
export const useBestTime = () =>
  useQuery({
    queryKey: [...POSTS, 'best-time'],
    queryFn: postsService.bestTime,
    staleTime: 5 * 60 * 1000,
  });

export const useCreatePost = () => useMarketingMutation(postsService.create, [POSTS]);
export const useUpdatePost = () => useMarketingMutation(postsService.update, [POSTS]);
export const useDeletePost = () => useMarketingMutation(postsService.remove, [POSTS]);
export const useAddPostMedia = () => useMarketingMutation(postsService.addMedia, [POSTS]);
export const useRemovePostMedia = () => useMarketingMutation(postsService.removeMedia, [POSTS]);
export const useReorderPostMedia = () => useMarketingMutation(postsService.reorderMedia, [POSTS]);
export const usePublishPost = () => useMarketingMutation(postsService.publish, [POSTS]);
export const useRetryPost = () => useMarketingMutation(postsService.retry, [POSTS]);
export const useAiText = () => useMutation({ mutationFn: postsService.aiText });

export const usePublishedPosts = (enabled = true) =>
  useQuery({ queryKey: [...POSTS, 'published'], queryFn: postsService.published, enabled });
export const useSyncPublished = () =>
  useMarketingMutation(postsService.syncPublished, [[...POSTS, 'published']]);

export const useSuggestions = (month) =>
  useQuery({
    queryKey: [...POSTS, 'suggestions', month],
    queryFn: () => postsService.suggestions(month),
    placeholderData: (previous) => previous,
  });
export const useAcceptSuggestion = () =>
  useMarketingMutation(postsService.acceptSuggestion, [POSTS]);
export const useDismissSuggestion = () =>
  useMarketingMutation(postsService.dismissSuggestion, [[...POSTS, 'suggestions']]);

const TEMPLATES = [...POSTS, 'templates'];
export const useTemplates = () =>
  useQuery({ queryKey: TEMPLATES, queryFn: postsService.templates });
const templateKeys = [TEMPLATES, [...POSTS, 'options'], [...POSTS, 'suggestions']];
export const useCreateTemplate = () =>
  useMarketingMutation(postsService.createTemplate, templateKeys);
export const useUpdateTemplate = () =>
  useMarketingMutation(postsService.updateTemplate, templateKeys);
export const useDeleteTemplate = () =>
  useMarketingMutation(postsService.removeTemplate, templateKeys);
export const useStarterTemplates = () =>
  useMarketingMutation(postsService.starterTemplates, templateKeys);
export const useTemplatePreview = (body, enabled) =>
  useQuery({
    queryKey: [...TEMPLATES, 'preview', body],
    queryFn: () => postsService.previewTemplate(body),
    enabled,
    placeholderData: (previous) => previous,
  });

export const useBrand = () =>
  useQuery({ queryKey: [...POSTS, 'brand'], queryFn: postsService.brand });
export const useSaveBrand = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: postsService.saveBrand,
    onSuccess: (response) => queryClient.setQueryData([...POSTS, 'brand'], response),
  });
};

/* ---------- Hisobotlar ---------- */

const REPORTS = [KEY, 'reports'];
const reportQuery = (name, fn, params, enabled = true) => ({
  queryKey: [...REPORTS, name, params],
  queryFn: () => fn(params),
  enabled,
  staleTime: 30 * 1000,
  placeholderData: (previous) => previous,
});

export const useReportSummary = (params) =>
  useQuery(reportQuery('summary', reportsService.summary, params));
export const useReportChannels = (params) =>
  useQuery(reportQuery('channels', reportsService.channels, params));
export const useChannelCampaigns = (key, params) =>
  useQuery({
    queryKey: [...REPORTS, 'channel', key, params],
    queryFn: () => reportsService.channelCampaigns(key, params),
    enabled: Boolean(key),
    staleTime: 30 * 1000,
  });
export const useCampaignAds = (id, params) =>
  useQuery({
    queryKey: [...REPORTS, 'campaign-ads', id, params],
    queryFn: () => reportsService.campaignAds(id, params),
    enabled: Boolean(id),
    staleTime: 30 * 1000,
  });
export const useReportLeads = (params) =>
  useInfiniteQuery({
    queryKey: [...REPORTS, 'leads', params],
    queryFn: ({ pageParam }) => reportsService.leads({ ...params, limit: 50, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) => {
      const next = last.data.offset + last.data.limit;
      return next < last.data.count ? next : undefined;
    },
    enabled: Boolean(params),
  });
export const useReportFacebook = (params, enabled) =>
  useQuery(reportQuery('facebook', reportsService.facebook, params, enabled));
export const useLostReasons = (id, params) =>
  useQuery({
    queryKey: [...REPORTS, 'lost', id, params],
    queryFn: () => reportsService.lostReasons(id, params),
    enabled: Boolean(id),
  });
export const useReportPosts = (params, enabled) =>
  useQuery(reportQuery('posts', reportsService.posts, params, enabled));
export const useReportOrganic = (params, enabled) =>
  useQuery(reportQuery('organic', reportsService.organic, params, enabled));

const RULES = [KEY, 'rules'];
export const useRules = (enabled = true) =>
  useQuery({ queryKey: [...RULES, 'list'], queryFn: reportsService.rules, enabled });
export const useRulePresets = (enabled = true) =>
  useQuery({
    queryKey: [...RULES, 'presets'],
    queryFn: reportsService.presets,
    enabled,
    staleTime: Infinity,
  });
export const useRuleRuns = (id) =>
  useQuery({
    queryKey: [...RULES, 'runs', id],
    queryFn: () => reportsService.ruleRuns(id),
    enabled: Boolean(id),
  });
export const useCreateRule = () => useMarketingMutation(reportsService.createRule, [RULES]);
export const useUpdateRule = () => useMarketingMutation(reportsService.updateRule, [RULES]);
export const useDeleteRule = () => useMarketingMutation(reportsService.deleteRule, [RULES]);
export const useRuleAi = () => useMutation({ mutationFn: reportsService.ruleAi });
export const useForecast = (enabled = true) =>
  useQuery({ queryKey: [...RULES, 'forecast'], queryFn: reportsService.forecast, enabled });
export const useSetPlan = () =>
  useMarketingMutation(reportsService.setPlan, [[...RULES, 'forecast']]);
