import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mockLists } from '@/services/mockLists';

/** Filtr moduli qaysi bo'limga tegishli (VITE_API_LIVE): lidlar — sotuv bo'limi */
const SECTION = { leads: 'sales' };
const isMock = (module) => env.isMock(SECTION[module] ?? module);

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const branchParams = (branchId) =>
  branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};

/** Universal filtr: sxema va facet sonlari (prod `/management/filters/...`) */
export const filtersService = {
  /** extra: modulga xos parametrlar (masalan, lidlar uchun { pipeline }) */
  async schema(module, extra = {}) {
    if (isMock(module)) {
      await delay(150);
      return mockLists.schema(module);
    }
    const { data } = await api.get('/management/filters/schema/', {
      params: { module, ...extra },
    });
    return data.data;
  },

  async facets(module, branchId, { search, f }, extra = {}) {
    if (isMock(module)) {
      await delay(150);
      return mockLists.facets(module, branchId, { search, f });
    }
    const { data } = await api.post('/management/filters/facets/', {
      module,
      raw: f || '',
      params: { ...branchParams(branchId), ...(search ? { search } : {}), ...extra },
    });
    return data.data;
  },
};
