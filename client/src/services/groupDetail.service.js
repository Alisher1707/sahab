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
