import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mocks } from '@/services/mocks';

export const searchService = {
  /**
   * Butun tizim bo'ylab qidiruv. Javob: { data: { students: { count, results }, groups, ... } }
   * branchId === 'all' — barcha filiallar bo'yicha.
   */
  async global(query, branchId) {
    if (env.isMock('search')) return mocks.globalSearch(query, branchId);
    const { data } = await api.get('/management/global-search/', {
      params: { q: query, ...(branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {}) },
    });
    return data;
  },
};
