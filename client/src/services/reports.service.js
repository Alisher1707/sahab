import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';

const branchParams = (branchId) =>
  branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};

/** Hisobotlar (prod `/management/reports/...`) */
export const reportsService = {
  /** Davomat hisoboti: summary, daily, weekdays, groups, teachers, absentees ... */
  async attendance(branchId, params) {
    const { data } = await api.get('/management/reports/attendance/', {
      params: { ...branchParams(branchId), ...params },
    });
    return data.data;
  },

  /** Kunlik grafik segmenti: shu kun va status bo'yicha o'quvchilar */
  async attendanceStudents(branchId, params) {
    const { data } = await api.get('/management/reports/attendance/students/', {
      params: { ...branchParams(branchId), ...params },
    });
    return data.data.students;
  },

  async exportAttendance(branchId, params) {
    const { data } = await api.get('/management/reports/attendance/', {
      params: { ...branchParams(branchId), ...params, export: 'xlsx' },
      responseType: 'blob',
    });
    return data;
  },
};
