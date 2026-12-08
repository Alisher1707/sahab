import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';

const branchParams = (branchId) =>
  branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};

/**
 * Guruh sahifasi va guruh formasi (prod groupDetailApi): guruh, o'quvchilar, davomat jadvali,
 * izohlar, tarix, hamda forma ma'lumotnomalari (kurs, xona, ustoz, teglar).
 */
export const groupDetailService = {
  async get(id) {
    const { data } = await api.get(`/management/groups/${id}/`);
    return data.data;
  },

  async create(payload) {
    const { data } = await api.post('/management/groups/', payload);
    return data.data;
  },

  async update(id, payload) {
    const { data } = await api.patch(`/management/groups/${id}/`, payload);
    return data.data;
  },

  async finish(id) {
    const { data } = await api.post(`/management/groups/${id}/finish/`);
    return data;
  },

  async restore(id) {
    const { data } = await api.post(`/management/groups/${id}/restore/`);
    return data;
  },

  async archive(id) {
    await api.delete(`/management/groups/${id}/`);
  },

  /** { students, days } — ordering: newest | oldest, showAll: arxiv / chiqqanlar ham */
  async students(id, { ordering, showAll } = {}) {
    const { data } = await api.get(`/management/groups/${id}/students/`, {
      params: { ...(ordering ? { ordering } : {}), ...(showAll ? { show_all: true } : {}) },
    });
    return data.data;
  },

  /** Davomat jadvali: { dates, students, days, period } */
  async attendance(id, { month, ordering, showAll } = {}) {
    const { data } = await api.get('/management/attendance/', {
      params: {
        group_id: id,
        ...(month ? { month } : {}),
        ...(ordering ? { ordering } : {}),
        ...(showAll ? { show_all: true } : {}),
      },
    });
    return data.data;
  },

  async markAttendance(payload) {
    const { data } = await api.post('/management/attendance/', payload);
    return data.data;
  },

  async updateAttendance(id, payload) {
    const { data } = await api.patch(`/management/attendance/${id}/`, payload);
    return data.data;
  },

  async deleteAttendance(id) {
    await api.delete(`/management/attendance/${id}/`);
  },

  /* ---------- Jurnal amallari ---------- */

  async reschedule({ groupId, fromDate, toDate }) {
    const { data } = await api.post('/management/attendance/reschedule/', {
      group_id: groupId,
      from_date: fromDate,
      to_date: toDate,
    });
    return data;
  },

  async cancelLesson({ groupId, date, reason }) {
    const { data } = await api.post('/management/attendance/cancel/', {
      group_id: groupId,
      date,
      ...(reason ? { reason } : {}),
    });
    return data;
  },

  async uncancelLesson({ groupId, date }) {
    const { data } = await api.post('/management/attendance/uncancel/', {
      group_id: groupId,
      date,
    });
    return data;
  },

  async topics(groupId, month) {
    const { data } = await api.get('/management/lesson-topics/', {
      params: { group_id: groupId, ...(month ? { month } : {}) },
    });
    return data.data ?? [];
  },

  async saveTopic({ id, groupId, date, title }) {
    if (id) {
      const { data } = await api.patch(`/management/lesson-topics/${id}/`, { title });
      return data.data;
    }
    const { data } = await api.post('/management/lesson-topics/', { group: groupId, date, title });
    return data.data;
  },

  async deleteTopic(id) {
    await api.delete(`/management/lesson-topics/${id}/`);
  },

  /** 409 teacher_overlap bo'lsa — overlapDecision bilan qayta yuboriladi */
  async assignSubstitute({ groupId, teacherId, dates, reason, overlapDecision }) {
    const { data } = await api.post('/management/substitutions/', {
      group_id: groupId,
      teacher_id: teacherId,
      dates,
      ...(reason ? { reason } : {}),
      ...(overlapDecision ? { overlap_decision: overlapDecision } : {}),
    });
    return data;
  },

  async removeSubstitute(id) {
    const { data } = await api.delete(`/management/substitutions/${id}/`);
    return data;
  },

  async substitutionOverlap(id) {
    const { data } = await api.get(`/management/substitutions/${id}/overlap/`);
    return data.data;
  },

  async decideOverlap({ id, decision }) {
    const { data } = await api.post(`/management/substitutions/${id}/overlap/`, { decision });
    return data;
  },

  /* ---------- Chegirmalar ---------- */

  async discounts(groupId) {
    const { data } = await api.get('/finance/discounts/', { params: { group_id: groupId } });
    return data.data ?? [];
  },

  async createDiscount(payload) {
    const { data } = await api.post('/finance/discounts/', payload);
    return data;
  },

  async updateDiscount({ id, ...payload }) {
    const { data } = await api.patch(`/finance/discounts/${id}/`, payload);
    return data;
  },

  async deleteDiscount({ id, recalculate = true }) {
    await api.delete(`/finance/discounts/${id}/`, {
      params: recalculate ? undefined : { recalculate: false },
    });
  },

  /* ---------- Imtihonlar ---------- */

  async exams(groupId) {
    const { data } = await api.get('/management/exams/', { params: { group: groupId } });
    return data.data ?? [];
  },

  async saveExam({ id, ...payload }) {
    const { data } = id
      ? await api.patch(`/management/exams/${id}/`, payload)
      : await api.post('/management/exams/', payload);
    return data;
  },

  async deleteExam(id) {
    await api.delete(`/management/exams/${id}/`);
  },

  async examResults(id) {
    const { data } = await api.get(`/management/exams/${id}/results/`);
    return data.data ?? [];
  },

  async submitExamResults({ id, results }) {
    const { data } = await api.post(`/management/exams/${id}/results/`, { results });
    return data;
  },

  /* ---------- Excel ---------- */

  async exportExcel(groupId, showAll = false) {
    const { data } = await api.get(`/management/groups/${groupId}/export-excel/`, {
      params: { show_all: showAll },
      responseType: 'blob',
    });
    return data;
  },

  async downloadImportTemplate() {
    const { data } = await api.get('/management/groups/import-template/', {
      responseType: 'blob',
    });
    return data;
  },

  async importStudents({ groupId, file }) {
    const form = new FormData();
    form.append('file', file);
    const { data } = await api.post(`/management/groups/${groupId}/import-students/`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return { message: data.message, ...data.data };
  },

  /** Dars kunlari o'zgarsa — o'quvchilarning alohida kunlariga ta'siri: { count, students } */
  async customDaysImpact(groupId, days) {
    const { data } = await api.get(`/management/groups/${groupId}/custom-days-impact/`, {
      params: { days: days.join(',') },
    });
    return data.data;
  },

  async attendanceHistory(groupId, page = 1) {
    const { data } = await api.get('/management/attendance/history/', {
      params: { group: groupId, page },
    });
    return data;
  },

  /* ---------- Izohlar va tarix ---------- */

  async notes(groupId) {
    const { data } = await api.get('/management/groups/notes/', { params: { group: groupId } });
    return data.data ?? [];
  },

  async createNote({ groupId, note }) {
    const { data } = await api.post('/management/groups/notes/', { group: groupId, note });
    return data.data;
  },

  async updateNote({ id, note }) {
    const { data } = await api.patch(`/management/groups/notes/${id}/`, { note });
    return data.data;
  },

  async deleteNote(id) {
    await api.delete(`/management/groups/notes/${id}/`);
  },

  async hideNotePreview(id) {
    await api.post(`/management/groups/notes/${id}/hide-preview/`);
  },

  async activities(groupId, page = 1) {
    const { data } = await api.get('/management/groups/activities/', {
      params: { group_id: groupId, page, page_size: 20 },
    });
    return data;
  },

  /* ---------- Forma ma'lumotnomalari ---------- */

  async courses() {
    const { data } = await api.get('/management/courses/');
    return data.data ?? [];
  },

  async createCourse(payload) {
    const { data } = await api.post('/management/courses/', payload);
    return data.data;
  },

  async rooms(branchId) {
    const { data } = await api.get('/management/rooms/', { params: branchParams(branchId) });
    return data.data ?? [];
  },

  async createRoom(payload) {
    const { data } = await api.post('/management/rooms/', payload);
    return data.data;
  },

  async teachers(branchId) {
    const { data } = await api.get('/management/teachers/', { params: branchParams(branchId) });
    return data.data ?? [];
  },

  async createTeacher(payload) {
    const { data } = await api.post('/management/teachers/', payload);
    return data.data;
  },

  async groupTags(branchId) {
    const { data } = await api.get('/management/tags/', {
      params: { ...branchParams(branchId), module_type: 'groups' },
    });
    return data;
  },
};
