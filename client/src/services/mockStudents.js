/**
 * Mock: talaba qo'shish oynasi uchun guruhlar, teglar, lid ustunlari va yaratilgan talabalar.
 * Guruhlar faqat "IT Live sayxun" filialida (prod namunasidagidek), nomlar o'ylab topilgan.
 */

import { storage } from '@/utils/storage';

import { ALL_BRANCHES, MOCK_BRANCHES } from './mockData';
import { ROSTER_GROUPS } from './mockRoster';

const [SAYXUN] = MOCK_BRANCHES;

/** Talaba qo'shish oynasidagi guruhlar — ro'yxat bilan bir xil manba */
export const MOCK_GROUPS = ROSTER_GROUPS;

export const MOCK_TAGS = [
  { id: 't-vip', name: 'VIP', color: '#f59e0b', branchId: SAYXUN.id },
  { id: 't-discount', name: 'Chegirma', color: '#22c55e', branchId: SAYXUN.id },
  { id: 't-online', name: 'Onlayn', color: '#3b82f6', branchId: SAYXUN.id },
];

/** "Filial varonkasi"ning oddiy ustunlari */
const LEAD_STAGES = [{ id: 'stage-new', name: 'Yangi lid', color: '#9ca3af' }];

const LEAD_ENTRY_KEY = 'mock_student_lead_entry';
const CREATED_KEY = 'mock_created_students';

const inBranch = (item, branchId) => branchId === ALL_BRANCHES || item.branchId === branchId;

export const mockStudents = {
  listGroups(branchId, search = '') {
    const needle = search.trim().toLowerCase();
    return MOCK_GROUPS.filter(
      (group) =>
        inBranch(group, branchId) &&
        (!needle ||
          [group.name, group.course, group.teacher].some((v) => v.toLowerCase().includes(needle))),
    );
  },

  listTags(branchId) {
    return MOCK_TAGS.filter((tag) => inBranch(tag, branchId));
  },

  leadStages() {
    return LEAD_STAGES;
  },

  getLeadEntry() {
    return { stageId: storage.get(LEAD_ENTRY_KEY) || null };
  },

  setLeadEntry(stageId) {
    if (stageId) storage.set(LEAD_ENTRY_KEY, stageId);
    else storage.remove(LEAD_ENTRY_KEY);
    return { stageId };
  },

  create(payload) {
    const created = storage.getJSON(CREATED_KEY) ?? [];
    const student = { id: `s-${Date.now()}`, created_at: new Date().toISOString(), ...payload };
    storage.setJSON(CREATED_KEY, [...created, student]);
    return student;
  },
};
