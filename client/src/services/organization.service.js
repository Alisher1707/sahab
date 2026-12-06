import { env } from '@/config/env';
import { api } from '@/services/api';
import { mocks } from '@/services/mocks';

export const organizationService = {
  /** Subdomen bo'yicha markazning ochiq ma'lumoti: nomi, turi, logotipi. */
  async getPublic() {
    if (env.useMocks) return mocks.getPublicOrganization();
    const { data } = await api.get('/accounts/organization/public/');
    return data;
  },
};
