import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mockLists } from '@/services/mockLists';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const branchParams = (branchId) =>
  branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};

/** Universal filtr: sxema va facet sonlari (prod `/management/filters/...`) */
export const filtersService = {
  async schema(module) {
    if (env.isMock(module)) {
      await delay(150);
      return mockLists.schema(module);
    }
    const { data } = await api.get('/management/filters/schema/', { params: { module } });
    return data.data;
  },

  async facets(module, branchId, { search, f }) {
    if (env.isMock(module)) {
      await delay(150);
      return mockLists.facets(module, branchId, { search, f });
    }
    const { data } = await api.post('/management/filters/facets/', {
      module,
      raw: f || '',
      params: { ...branchParams(branchId), ...(search ? { search } : {}) },
    });
    return data.data;
  },
};
