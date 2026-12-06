import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mockStudents } from '@/services/mockStudents';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const branchParams = (branchId) =>
  branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};

/** Talabalar va talaba qo'shish oynasi uchun so'rovlar. */
export const studentsService = {
  /** Guruhlarga tayinlash ro'yxati (faol guruhlar) */
  async listGroupsForAssign(branchId, search) {
    if (env.useMocks) {
      await delay(200);
      return mockStudents.listGroups(branchId, search);
    }
    const { data } = await api.get('/management/groups/filter-list/', {
      params: { ...branchParams(branchId), search, status: 'active' },
    });
    return data;
  },

  async listTags(branchId) {
    if (env.useMocks) {
      await delay(120);
      return mockStudents.listTags(branchId);
    }
    const { data } = await api.get('/management/tags/', { params: branchParams(branchId) });
    return data;
  },

  /** "Filial varonkasi"ning oddiy ustunlari (talaba qaysi ustunda yaratilishi uchun) */
  async listLeadStages() {
    if (env.useMocks) {
      await delay(120);
      return mockStudents.leadStages();
    }
    const { data } = await api.get('/sales/leads/entry-plan/preview/');
    return data;
  },

  async getLeadEntry() {
    if (env.useMocks) return mockStudents.getLeadEntry();
    const { data } = await api.get('/management/students/lead-entry/');
    return data;
  },

  async setLeadEntry(stageId) {
    if (env.useMocks) {
      await delay(200);
      return mockStudents.setLeadEntry(stageId);
    }
    const { data } = await api.put('/management/students/lead-entry/', { stage: stageId });
    return data;
  },

  async create(payload) {
    if (env.useMocks) {
      await delay(500);
      return mockStudents.create(payload);
    }
    const { data } = await api.post('/management/students/', payload);
    return data;
  },
};
