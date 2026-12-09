import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { salesService } from '@/services/sales.service';
import { storage } from '@/utils/storage';

export const salesKeys = {
  all: ['sales'],
  pipelines: ['sales', 'pipelines'],
  pipeline: (id) => ['sales', 'pipeline', id],
  board: (id) => ['sales', 'board', id],
  lead: (id) => ['sales', 'lead', id],
  activity: (id) => ['sales', 'activity', id],
  social: ['sales', 'social'],
};

export const usePipelines = (enabled = true) =>
  useQuery({ queryKey: salesKeys.pipelines, queryFn: salesService.listPipelines, enabled });

/** Mutatsiya: muvaffaqiyatda berilgan kalitlar (standart — butun Sotuv keshi) yangilanadi */
function useSalesMutation(mutationFn, invalidate = [salesKeys.all]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
}

export const usePipeline = (id) =>
  useQuery({
    queryKey: salesKeys.pipeline(id),
    queryFn: () => salesService.pipeline(id),
    enabled: Boolean(id),
  });
export const useCreatePipeline = () => useSalesMutation(salesService.createPipeline);
export const useUpdatePipeline = () => useSalesMutation(salesService.updatePipeline);

/** Doska: filtr o'zgarsa eski ma'lumot ko'rinib turadi */
export const useBoard = (id, params) =>
  useQuery({
    queryKey: [...salesKeys.board(id), params],
    queryFn: () => salesService.board(id, params),
    enabled: Boolean(id),
    placeholderData: (previous) => previous,
  });

export const useCreateStage = () => useSalesMutation(salesService.createStage);
export const useUpdateStage = () => useSalesMutation(salesService.updateStage);
export const useDeleteStage = () => useSalesMutation(salesService.deleteStage);
export const useReorderStage = () => useSalesMutation(salesService.reorderStage);
export const useCreateSection = () => useSalesMutation(salesService.createSection);
export const useUpdateSection = () => useSalesMutation(salesService.updateSection);
export const useDeleteSection = () => useSalesMutation(salesService.deleteSection);

export const useLead = (id) =>
  useQuery({
    queryKey: salesKeys.lead(id),
    queryFn: () => salesService.lead(id),
    enabled: Boolean(id),
    retry: false,
  });
export const useLeadActivity = (id) =>
  useQuery({
    queryKey: salesKeys.activity(id),
    queryFn: () => salesService.activity(id),
    enabled: Boolean(id),
  });
export const useCreateLead = () => useSalesMutation(salesService.createLead);
export const useUpdateLead = () => useSalesMutation(salesService.updateLead);
export const useMoveLead = () => useSalesMutation(salesService.moveLead);
export const useDeleteLead = () => useSalesMutation(salesService.deleteLead);
export const useAddNote = () => useSalesMutation(salesService.addNote);
export const useUpdateNote = () => useSalesMutation(salesService.updateNote);
export const useDeleteNote = () => useSalesMutation(salesService.deleteNote);
export const useAddTask = () => useSalesMutation(salesService.addTask);
export const useCompleteTask = () => useSalesMutation(salesService.completeTask);
export const useDeleteTask = () => useSalesMutation(salesService.deleteTask);

const LONG = 5 * 60 * 1000;
export const useResponsibleOptions = () =>
  useQuery({
    queryKey: ['sales', 'responsible-options'],
    queryFn: salesService.responsibleOptions,
    staleTime: LONG,
  });
export const useLeadSources = () =>
  useQuery({ queryKey: ['sales', 'sources'], queryFn: salesService.sources, staleTime: LONG });
export const useSalesTags = () =>
  useQuery({ queryKey: ['sales', 'tags'], queryFn: salesService.tags, staleTime: LONG });

/** Optimistik tartiblash: ro'yxat darhol o'zgaradi, xato bo'lsa qaytadi. */
export function useReorderPipeline() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: salesService.reorderPipeline,
    onMutate: async ({ id, before_id, after_id }) => {
      await queryClient.cancelQueries({ queryKey: salesKeys.pipelines });
      const previous = queryClient.getQueryData(salesKeys.pipelines);
      queryClient.setQueryData(salesKeys.pipelines, (current) => {
        if (!current?.data) return current;
        const moved = current.data.find((p) => p.id === id);
        const rest = current.data.filter((p) => p.id !== id);
        const anchor = before_id ?? after_id;
        const index = rest.findIndex((p) => p.id === anchor);
        rest.splice(index === -1 ? rest.length : before_id ? index + 1 : index, 0, moved);
        return { ...current, data: rest };
      });
      return { previous };
    },
    onError: (_e, _v, context) => queryClient.setQueryData(salesKeys.pipelines, context?.previous),
    onSettled: () => queryClient.invalidateQueries({ queryKey: salesKeys.pipelines }),
  });
}

export function useDeletePipeline() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: salesService.deletePipeline,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: salesKeys.pipelines }),
  });
}

/* --- Jadval daftarlari: prod'da brauzerda saqlanadi --- */
const DAFTAR_KEY = 'sales_jadval_daftarlar';
const listeners = new Set();
const readDaftarlar = () => storage.getJSON(DAFTAR_KEY) ?? [];
let snapshot = readDaftarlar();

const writeDaftarlar = (next) => {
  snapshot = next;
  storage.setJSON(DAFTAR_KEY, next);
  listeners.forEach((listener) => listener());
};

/** Sotuv → Jadval daftarlari ro'yxati (qo'shish, namuna yaratish, o'chirish). */
export function useDaftarlar() {
  const daftarlar = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
  );

  const add = useCallback((nom) => {
    const daftar = { id: `d-${Date.now()}`, nom };
    writeDaftarlar([...snapshot, daftar]);
    return daftar;
  }, []);

  const remove = useCallback((id) => writeDaftarlar(snapshot.filter((d) => d.id !== id)), []);

  const rename = useCallback(
    (id, nom) => writeDaftarlar(snapshot.map((d) => (d.id === id ? { ...d, nom } : d))),
    [],
  );

  return { daftarlar, add, remove, rename };
}

/* --- Lid manbalari: manbalar, teglar, sayt formalari --- */
const TAXONOMY = [
  ['sales', 'sources'],
  ['sales', 'tags'],
  ['sales', 'integrations'],
];
export const useCreateTag = () => useSalesMutation(salesService.createTag, TAXONOMY);
export const useUpdateTag = () => useSalesMutation(salesService.updateTag, TAXONOMY);
export const useDeleteTag = () => useSalesMutation(salesService.deleteTag, TAXONOMY);
export const useCreateSource = () => useSalesMutation(salesService.createSource, TAXONOMY);
export const useUpdateSource = () => useSalesMutation(salesService.updateSource, TAXONOMY);
export const useDeleteSource = () => useSalesMutation(salesService.deleteSource, TAXONOMY);

export const useIntegrations = () =>
  useQuery({
    queryKey: ['sales', 'integrations'],
    queryFn: salesService.integrations,
    staleTime: 30 * 1000,
  });

const FORMS = ['sales', 'web-forms'];
export const useWebForms = () => useQuery({ queryKey: FORMS, queryFn: salesService.webForms });
export const useWebFormEvents = (id) =>
  useQuery({
    queryKey: [...FORMS, id, 'events'],
    queryFn: () => salesService.webFormEvents(id),
    enabled: Boolean(id),
  });
const FORM_KEYS = [FORMS, ['sales', 'integrations'], ['marketing', 'connect']];
export const useCreateWebForm = () => useSalesMutation(salesService.createWebForm, FORM_KEYS);
export const useUpdateWebForm = () => useSalesMutation(salesService.updateWebForm, FORM_KEYS);
export const useDeleteWebForm = () => useSalesMutation(salesService.deleteWebForm, FORM_KEYS);

/* --- O'zgarishlar tarixi --- */
export const useSettingsHistory = (params) =>
  useQuery({
    queryKey: ['sales', 'settings-history', params],
    queryFn: () => salesService.settingsHistory(params),
    placeholderData: (previous) => previous,
  });
export const useRevertSettings = () => useSalesMutation(salesService.revertSettings);

/* --- Sotuv hisoboti --- */
export const useSalesReport = (params) =>
  useQuery({
    queryKey: ['sales', 'report', params],
    queryFn: () => salesService.report(params),
    placeholderData: (previous) => previous,
  });
export const useSalesReportLeads = (params) =>
  useQuery({
    queryKey: ['sales', 'report', 'leads', params],
    queryFn: () => salesService.reportLeads(params),
    enabled: Boolean(params),
  });

/* --- Nusxa va ommaviy amallar --- */
export const useDuplicateLead = () => useSalesMutation(salesService.duplicateLead);
export const useBulkMove = () => useSalesMutation(salesService.bulkMove);
export const useBulkAssign = () => useSalesMutation(salesService.bulkAssign);
export const useBulkTags = () => useSalesMutation(salesService.bulkTags);
export const useBulkDelete = () => useSalesMutation(salesService.bulkDelete);

/* --- Chiqib ketganlar --- */
export const useWithdrawn = (params) =>
  useQuery({
    queryKey: ['sales', 'withdrawn', params],
    queryFn: () => salesService.withdrawn(params),
    placeholderData: (previous) => previous,
  });
export const useUpdateWithdrawn = () =>
  useSalesMutation(salesService.updateWithdrawn, [['sales', 'withdrawn']]);

export const useChats = (params) =>
  useQuery({ queryKey: ['sales', 'chats', params], queryFn: () => salesService.chats(params) });

/* ---------- Ijtimoiy tarmoqlar ---------- */

/** Doska holati (kanallar, AI, o'qilmagan va tasdiq kutayotganlar) — har 30 soniyada yangilanadi */
export const useSocialSummary = () =>
  useQuery({
    queryKey: [...salesKeys.social, 'summary'],
    queryFn: salesService.socialSummary,
    refetchInterval: 30_000,
  });
export const useSocialSettings = () =>
  useQuery({ queryKey: [...salesKeys.social, 'settings'], queryFn: salesService.socialSettings });
export const useUpdateSocialSettings = () =>
  useSalesMutation(salesService.updateSocialSettings, [salesKeys.social]);
export const useSocialReplies = (params, enabled = true) =>
  useQuery({
    queryKey: [...salesKeys.social, 'replies', params],
    queryFn: () => salesService.socialReplies(params),
    enabled,
    placeholderData: (previous) => previous,
  });
export const useApproveReply = () =>
  useSalesMutation(salesService.approveReply, [salesKeys.social]);
export const useRejectReply = () => useSalesMutation(salesService.rejectReply, [salesKeys.social]);
export const useReplyVerdict = () =>
  useSalesMutation(salesService.replyVerdict, [salesKeys.social]);
export const useSocialBackfill = () =>
  useQuery({ queryKey: [...salesKeys.social, 'backfill'], queryFn: salesService.socialBackfill });
export const useStartSocialBackfill = () =>
  useSalesMutation(salesService.startSocialBackfill, [salesKeys.social]);
export const useCommentRules = () =>
  useQuery({
    queryKey: [...salesKeys.social, 'comment-rules'],
    queryFn: salesService.commentRules,
  });
export const useCreateCommentRule = () =>
  useSalesMutation(salesService.createCommentRule, [salesKeys.social]);
export const useUpdateCommentRule = () =>
  useSalesMutation(salesService.updateCommentRule, [salesKeys.social]);
export const useDeleteCommentRule = () =>
  useSalesMutation(salesService.deleteCommentRule, [salesKeys.social]);
