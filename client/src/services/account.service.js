import { env } from '@/config/env';
import { api } from '@/services/api';
import { mocks } from '@/services/mocks';

/** Kirgan foydalanuvchi, uning markazi va filiallari. */
export const accountService = {
  async getProfile() {
    if (env.useMocks) return mocks.getProfile();
    const { data } = await api.get('/accounts/profile/');
    return data;
  },

  async getOrganization() {
    if (env.useMocks) return mocks.getOrganization();
    const { data } = await api.get('/accounts/organization/');
    return data;
  },

  async getBranches() {
    if (env.useMocks) return mocks.getBranches();
    const { data } = await api.get('/accounts/branches/');
    return data;
  },
};
