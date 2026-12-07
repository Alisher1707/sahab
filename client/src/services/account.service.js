import { env } from '@/config/env';
import { api } from '@/services/api';
import { mocks } from '@/services/mocks';

const mock = () => env.isMock('account');

/** Kirgan foydalanuvchi, uning markazi va filiallari. */
export const accountService = {
  async getProfile() {
    if (mock()) return mocks.getProfile();
    const { data } = await api.get('/accounts/profile/');
    return {
      id: data.id,
      firstName: data.first_name,
      lastName: data.last_name,
      role: data.role,
      photo: data.photo,
      phone: data.phone_number,
      currentBranchId: data.current_branch,
      unreadNotifications: data.unread_notifications ?? 0,
    };
  },

  async getOrganization() {
    if (mock()) return mocks.getOrganization();
    const { data } = await api.get('/accounts/organization/');
    return {
      name: data.name,
      logo: data.logo,
      workStart: data.work_start,
      workEnd: data.work_end,
      trialDaysLeft: data.trial_days_left,
    };
  },

  async getBranches() {
    if (mock()) return mocks.getBranches();
    const { data } = await api.get('/accounts/branches/');
    return data.map((b) => ({ id: b.id, name: b.name, isActive: b.is_active }));
  },

  /** Foydalanuvchining joriy filialini saqlaydi ('all' — barcha filiallar) */
  async setCurrentBranch(branchId) {
    if (mock()) return mocks.setCurrentBranch(branchId);
    const { data } = await api.post('/accounts/set-current-branch/', { branch: branchId });
    return { currentBranchId: data.current_branch };
  },
};
