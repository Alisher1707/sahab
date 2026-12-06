import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { salesService } from '@/services/sales.service';
import { storage } from '@/utils/storage';

export const salesKeys = {
  pipelines: ['sales', 'pipelines'],
};

export const usePipelines = (enabled = true) =>
  useQuery({ queryKey: salesKeys.pipelines, queryFn: salesService.listPipelines, enabled });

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

  return { daftarlar, add, remove };
}
