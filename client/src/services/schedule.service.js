import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mockSchedule } from '@/services/mockSchedule';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Dars jadvali (prod: /management/schedule/, /management/schedule-settings/) */
export const scheduleService = {
  async get(branchId, params) {
    if (env.isMock('groups')) {
      await delay(250);
      return mockSchedule.get(branchId, params);
    }
    const branch = branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};
    return (await api.get('/management/schedule/', { params: { ...branch, ...params } })).data.data;
  },

  async settings() {
    if (env.isMock('groups')) {
      await delay(120);
      return mockSchedule.settings();
    }
    return (await api.get('/management/schedule-settings/')).data;
  },
};
