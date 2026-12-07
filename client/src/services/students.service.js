import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mockLists } from '@/services/mockLists';
import { archiveItems } from '@/services/mockRoster';
import { mockStudents } from '@/services/mockStudents';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const branchParams = (branchId) =>
  branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};

const contactOf = (s, type) =>
  Array.isArray(s.contacts)
    ? (s.contacts.find((c) => c.contact_type === type)?.contact_value ?? '')
    : (s.contacts?.[type] ?? '');

/** API'dagi talaba → jadval qatori (prod StudentsPage'dagi xaritalash) */
const toRow = (s) => ({
  id: s.id,
  name: s.full_name,
  photo: s.photo ?? null,
  phone: s.phone_number ?? '',
  branch: s.branch_name ?? '',
  groups: (s.groups_data ?? s.groups ?? []).map((m) => ({
    id: m.id,
    group: m.group,
    name: m.group_name,
    status: m.status,
    course: m.course?.name ?? m.groupData?.course ?? '',
    teacher: m.teacher?.name ?? m.groupData?.teacher ?? '',
    days: m.groupData?.days ?? null,
    lessonDays: m.lesson_days ?? null,
  })),
  balance: s.balance ?? 0,
  oldDebt: s.old_debt ?? 0,
  education: contactOf(s, 'education'),
  parentPhone: contactOf(s, 'parent_phone_number'),
  telegram: contactOf(s, 'telegram_username'),
  passport: contactOf(s, 'passport_number'),
  address: contactOf(s, 'address'),
  birthDate: s.birth_date ?? contactOf(s, 'date_of_birth'),
  comment: typeof s.last_note === 'object' && s.last_note ? s.last_note.note : (s.last_note ?? ''),
  lastNote: typeof s.last_note === 'object' ? s.last_note : null,
  createdAt: s.created_at,
  gender: s.gender,
  tags: s.tags ?? [],
  hasContract: Boolean(s.has_contract),
});

/** Talabalar va talaba qo'shish oynasi uchun so'rovlar. */
export const studentsService = {
  /** Talabalar ro'yxati: qidiruv, universal filtr (f), sahifalash */
  async list(branchId, { search, f, page, pageSize }) {
    if (env.useMocks) {
      await delay(250);
      const { items, count } = mockLists.list('students', branchId, { search, f, page, pageSize });
      const stats = mockLists.studentStats(branchId);
      return {
        items: items.map(toRow),
        count,
        totalDebt: stats.totalDebt,
        totalOldDebt: stats.totalOldDebt,
      };
    }
    const { data } = await api.get('/management/students/', {
      params: {
        ...branchParams(branchId),
        ...(search ? { search } : {}),
        ...(f ? { f } : {}),
        page,
        page_size: pageSize,
      },
    });
    return {
      items: (data.results?.data ?? []).map(toRow),
      count: data.count ?? 0,
      totalDebt: data.total_debt ?? 0,
      totalOldDebt: data.total_old_debt ?? 0,
    };
  },

  /** Tanlangan talabalarni arxivlash (prod: bulk archive, sabab bilan) */
  async archive(ids) {
    if (env.useMocks) {
      await delay(300);
      archiveItems('students', ids);
      return { archived: ids.length };
    }
    const { data } = await api.post('/management/students/bulk-archive/', { ids });
    return data;
  },

  /** Holat chiplari uchun sonlar (prod: dashboard statistikasi) */
  async chipStats(branchId) {
    if (env.useMocks) {
      await delay(150);
      return mockLists.studentStats(branchId);
    }
    const { data } = await api.get('/management/dashboard/stats/', {
      params: branchParams(branchId),
    });
    const d = data.data ?? {};
    return {
      active: d.active_students,
      trial: d.trial_students,
      frozen: d.frozen_students,
      debtors: d.debtors,
      notAttending: d.not_attending,
    };
  },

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
