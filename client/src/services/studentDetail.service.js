import { api } from '@/services/api';

/**
 * Talaba sahifasi (prod `students/:studentId`): talaba, guruh amallari, izohlar, tarix, SMS,
 * moliya (to'lov, qaytarish, qarz, ushlab qolish, o'tkazmalar, chegirma) va ma'lumotnomalar.
 * Bo'lim backend'ga to'liq ulangan — mock yo'q.
 */
export const studentDetailService = {
  async get(id) {
    const { data } = await api.get(`/management/students/${id}/`);
    return data.data;
  },

  async edit(id, payload) {
    const { data } = await api.patch(`/management/students/${id}/`, payload);
    return data.data;
  },

  /** Arxivlash (prod: DELETE, sabab bilan) */
  async archive({ id, reasonId, comment }) {
    await api.delete(`/management/students/${id}/`, {
      data: { archive_reason_id: reasonId || null, comment: comment || null },
    });
  },

  async restore(id) {
    const { data } = await api.post(`/management/students/${id}/restore/`);
    return data.data;
  },

  /* ---------- Guruh amallari ---------- */

  async enroll(payload) {
    const { data } = await api.post('/management/students/enroll/', payload);
    return data.data;
  },

  async activateInGroup({ studentGroupId, date }) {
    const { data } = await api.post('/management/students/activate-in-group/', {
      student_group_id: studentGroupId,
      ...(date ? { date } : {}),
    });
    return data;
  },

  async freezeInGroup({ studentGroupId, date, until, reason, note }) {
    const { data } = await api.post('/management/students/freeze-in-group/', {
      student_group_id: studentGroupId,
      date,
      until: until || null,
      reason: reason || null,
      note: note || null,
    });
    return data;
  },

  async unenroll(payload) {
    const { data } = await api.post('/management/students/unenroll/', payload);
    return data;
  },

  async transfer(payload) {
    const { data } = await api.post('/management/students/transfer/', payload);
    return data;
  },

  async setEnrolledDate({ studentGroupId, date }) {
    const { data } = await api.post('/management/students/set-enrolled-date/', {
      student_group_id: studentGroupId,
      enrolled_date: date,
    });
    return data;
  },

  /* ---------- Izohlar, tarix, SMS ---------- */

  async notes(studentId) {
    const { data } = await api.get('/management/students/notes/', {
      params: { student_id: studentId },
    });
    return data;
  },

  async createNote({ studentId, note, reminderAt }) {
    const { data } = await api.post('/management/students/notes/', {
      student: studentId,
      note,
      reminder_at: reminderAt ?? null,
    });
    return data;
  },

  async updateNote({ id, ...payload }) {
    const { data } = await api.patch(`/management/students/notes/${id}/`, payload);
    return data;
  },

  async deleteNote(id) {
    await api.delete(`/management/students/notes/${id}/`);
  },

  async hideNotePreview(id) {
    await api.post(`/management/students/notes/${id}/hide-preview/`);
  },

  async activities(studentId, page = 1) {
    const { data } = await api.get('/management/students/activities/', {
      params: { student_id: studentId, page, page_size: 30 },
    });
    return data;
  },

  async smsHistory(studentId) {
    const { data } = await api.get(`/management/students/${studentId}/sms/`);
    return data;
  },

  async sendSms({ studentIds, message, templateId }) {
    const { data } = await api.post('/management/students/send-sms/', {
      studentIds,
      message,
      template_id: templateId ?? null,
    });
    return data;
  },

  /* ---------- Moliya ---------- */

  async payments(studentId, kind) {
    const { data } = await api.get(`/finance/students/${studentId}/payments/`, {
      params: kind ? { kind } : undefined,
    });
    return data.data ?? [];
  },

  async createPayment(studentId, payload) {
    const { data } = await api.post(`/finance/students/${studentId}/payments/`, payload);
    return data.data;
  },

  async updatePayment(studentId, paymentId, payload) {
    const { data } = await api.patch(
      `/finance/students/${studentId}/payments/${paymentId}/`,
      payload,
    );
    return data.data;
  },

  async deletePayment(studentId, paymentId) {
    await api.delete(`/finance/students/${studentId}/payments/${paymentId}/`);
  },

  async createDebt(studentId, payload) {
    const { data } = await api.post(`/finance/students/${studentId}/debts/`, payload);
    return data;
  },

  async createDeduction(studentId, payload) {
    const { data } = await api.post(`/finance/students/${studentId}/deductions/`, payload);
    return data;
  },

  async transferToGroup(studentId, { paymentId, ...payload }) {
    const { data } = await api.post(
      `/finance/students/${studentId}/payments/${paymentId}/transfer/`,
      payload,
    );
    return data;
  },

  async transferToStudent(studentId, payload) {
    const { data } = await api.post(`/finance/students/${studentId}/transfer-to-student/`, payload);
    return data;
  },

  async createDiscount(studentId, payload) {
    const { data } = await api.post(`/finance/students/${studentId}/discounts/`, payload);
    return data;
  },

  async deleteDiscount(studentId, discountId) {
    await api.delete(`/finance/students/${studentId}/discounts/${discountId}/`);
  },

  /* ---------- Ma'lumotnomalar ---------- */

  async paymentMethods() {
    const { data } = await api.get('/finance/payment-methods/');
    return data.data;
  },

  /** kind: archive | freeze | refund | deduction | leave */
  async reasons(kind) {
    const { data } = await api.get('/management/reasons/', { params: { kind } });
    return data.data;
  },

  async createReason({ kind, name }) {
    const { data } = await api.post('/management/reasons/', { kind, name });
    return data.data;
  },

  async smsTemplates() {
    const { data } = await api.get('/notifications/sms-templates/');
    return data.data;
  },

  /** Boshqa talabaga o'tkazish uchun qidiruv */
  async searchStudents(search) {
    const { data } = await api.get('/management/students/', {
      params: { search, page_size: 20 },
    });
    return data.results?.data ?? [];
  },
};
