import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mockLists } from '@/services/mockLists';
import { archiveItems } from '@/services/mockRoster';
import { mockStudents } from '@/services/mockStudents';

/** Talabalar bo'limi backend'ga ulanganmi (VITE_API_LIVE) */
const mock = () => env.isMock('students');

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
    days: m.groupData?.days ?? m.days ?? null,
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
  /** API'dagi asl obyekt (birlashtirish oynasi uchun) */
  raw: s,
});

/** Guruh tanlash ro'yxati (filter-list) → talaba qo'shish oynasidagi ko'rinish */
const toAssignGroup = (g) => ({
  id: g.id,
  name: g.name,
  course: g.course_name ?? '',
  teacher: g.teacher_name ?? '',
  days: g.days ?? [],
  time: g.start_time ?? '',
  endTime: g.end_time ?? '',
  room: g.room_name ?? '',
  startDate: g.start_date,
  price: g.price,
  branchId: g.branch,
});

/** Talabalar va talaba qo'shish oynasi uchun so'rovlar. */
export const studentsService = {
  /** Talabalar ro'yxati: qidiruv, universal filtr (f), sahifalash */
  async list(branchId, { search, f, page, pageSize }) {
    if (mock()) {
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

  /** Tanlangan talabalarni arxivlash (prod bulk-delete: sabab va izoh bilan) */
  async archive({ ids, reasonId, comment }) {
    if (mock()) {
      await delay(300);
      archiveItems('students', ids);
      return { archived: ids.length };
    }
    const { data } = await api.post('/management/students/bulk-delete/', {
      ids,
      archive_reason_id: reasonId || undefined,
      comment: comment || undefined,
    });
    return data;
  },

  /** Ommaviy tahrir: teg qo'shish/olib tashlash, yangi parol */
  async bulkUpdate(payload) {
    const { data } = await api.post('/management/students/bulk-update/', payload);
    return data;
  },

  /** Tanlanganlarni guruhlarga qo'shish (sinov holatida) */
  async enrollMany({ studentIds, groupIds, enrolledDate, status }) {
    const { data } = await api.post('/management/students/enroll/', {
      student_ids: studentIds,
      group_ids: groupIds,
      ...(enrolledDate ? { enrolled_date: enrolledDate } : {}),
      ...(status ? { status } : {}),
    });
    return data;
  },

  /** Ommaviy faollashtirish — oldindan hisob (har talaba bo'yicha yechuvlar) */
  async bulkActivatePreview({ studentIds, activeFrom }) {
    const { data } = await api.post('/management/students/bulk-activate-in-group/', {
      student_ids: studentIds,
      ...(activeFrom ? { active_from: activeFrom } : {}),
      confirm: false,
    });
    return data.data;
  },

  async bulkActivate({ studentGroupIds, activeFrom }) {
    const { data } = await api.post('/management/students/bulk-activate-in-group/', {
      student_group_ids: studentGroupIds,
      ...(activeFrom ? { active_from: activeFrom } : {}),
      confirm: true,
    });
    return data;
  },

  /** O'quvchilarni birlashtirish (prod merge) */
  async merge(payload) {
    const { data } = await api.post('/management/students/merge/', payload);
    return data;
  },

  /** Ro'yxatni (joriy filtr bilan) Excel faylga eksport */
  async exportExcel(branchId, { search, f }) {
    const { data } = await api.get('/management/students/export-excel/', {
      params: { ...branchParams(branchId), ...(search ? { search } : {}), ...(f ? { f } : {}) },
      responseType: 'blob',
    });
    return data;
  },

  async downloadImportTemplate() {
    const { data } = await api.get('/management/students/import-template/', {
      responseType: 'blob',
    });
    return data;
  },

  /** Exceldan import: { created, skipped, errors: [{ row, error }] } */
  async importStudents({ file, branchId }) {
    const form = new FormData();
    form.append('file', file);
    const { data } = await api.post('/management/students/import/', form, {
      params: branchParams(branchId),
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return { message: data.message, ...data.data };
  },

  /** Tanlangan talabalarga SMS */
  async sendSms({ studentIds, message, templateId }) {
    const { data } = await api.post('/management/students/send-sms/', {
      studentIds,
      message,
      ...(templateId ? { template_id: templateId } : {}),
    });
    return data;
  },

  /** Holat chiplari uchun sonlar (prod: dashboard statistikasi) */
  async chipStats(branchId) {
    if (mock()) {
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
    if (mock()) {
      await delay(200);
      return mockStudents.listGroups(branchId, search);
    }
    const { data } = await api.get('/management/groups/filter-list/', {
      params: { ...branchParams(branchId), search, status: 'active' },
    });
    return data.map(toAssignGroup);
  },

  async listTags(branchId) {
    if (mock()) {
      await delay(120);
      return mockStudents.listTags(branchId);
    }
    const { data } = await api.get('/management/tags/', { params: branchParams(branchId) });
    return data.map((tag) => ({ ...tag, branchId: tag.branch }));
  },

  /** "Filial varonkasi"ning oddiy ustunlari (talaba qaysi ustunda yaratilishi uchun) */
  async listLeadStages() {
    if (mock()) {
      await delay(120);
      return mockStudents.leadStages();
    }
    const { data } = await api.get('/sales/leads/entry-plan/preview/');
    return data;
  },

  async getLeadEntry() {
    if (mock()) return mockStudents.getLeadEntry();
    const { data } = await api.get('/management/students/lead-entry/');
    return { stageId: data.stage };
  },

  async setLeadEntry(stageId) {
    if (mock()) {
      await delay(200);
      return mockStudents.setLeadEntry(stageId);
    }
    const { data } = await api.put('/management/students/lead-entry/', { stage: stageId });
    return { stageId: data.stage };
  },

  async create(payload) {
    if (mock()) {
      await delay(500);
      return mockStudents.create(payload);
    }
    const { data } = await api.post('/management/students/', payload);
    return data.data;
  },
};
