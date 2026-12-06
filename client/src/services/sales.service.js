import { env } from '@/config/env';
import { api } from '@/services/api';
import { storage } from '@/utils/storage';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const PIPELINES_KEY = 'mock_pipelines';

/** Mock: "Filial varonkasi" (prod namunasidagidek 26 ta lid) */
const DEFAULT_PIPELINES = [
  { id: 'p-branch', name: 'Filial varonkasi', color: '#3b82f6', lead_count: 26, is_locked: false },
];

const readPipelines = () => storage.getJSON(PIPELINES_KEY) ?? DEFAULT_PIPELINES;

export const salesService = {
  async listPipelines() {
    if (env.useMocks) {
      await delay(150);
      return { data: readPipelines() };
    }
    const { data } = await api.get('/sales/pipelines/', { params: { is_archived: false } });
    return data;
  },

  /** Tartibni o'zgartirish: before_id / after_id — qo'shni varonkalar */
  async reorderPipeline({ id, before_id, after_id }) {
    if (env.useMocks) {
      const list = readPipelines();
      const moved = list.find((p) => p.id === id);
      const rest = list.filter((p) => p.id !== id);
      const anchor = before_id ?? after_id;
      const index = rest.findIndex((p) => p.id === anchor);
      const at = index === -1 ? rest.length : before_id ? index + 1 : index;
      rest.splice(at, 0, moved);
      storage.setJSON(PIPELINES_KEY, rest);
      return { data: rest };
    }
    const { data } = await api.post(`/sales/pipelines/${id}/reorder/`, { before_id, after_id });
    return data;
  },

  async deletePipeline(id) {
    if (env.useMocks) {
      await delay(200);
      storage.setJSON(
        PIPELINES_KEY,
        readPipelines().filter((p) => p.id !== id),
      );
      return null;
    }
    await api.delete(`/sales/pipelines/${id}/`);
    return null;
  },
};
