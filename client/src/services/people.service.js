import { api } from '@/services/api';

const unwrap = (response) => response.data.data;

/** Ustoz va xodim profillari hamda xonalar (prod `/management/teachers|staff|rooms/...`) */
export const peopleService = {
  teacher: (id) => api.get(`/management/teachers/${id}/`).then(unwrap),
  updateTeacher: (id, payload) => api.patch(`/management/teachers/${id}/`, payload),
  staff: (id) => api.get(`/management/staff/${id}/`).then(unwrap),
  updateStaff: (id, payload) => api.patch(`/management/staff/${id}/`, payload),
  /** Bitta odamning oylik davomati: key — `t.<ustozId>` yoki `u.<xodimId>` */
  monthAttendance: (key, month) =>
    api.get(`/davomat/people/${key}/month/`, { params: { month } }).then(unwrap),
  roomsSummary: () => api.get('/management/rooms/summary/').then(unwrap),
  createRoom: (payload) => api.post('/management/rooms/', payload),
  updateRoom: (id, payload) => api.patch(`/management/rooms/${id}/`, payload),
  deleteRoom: (id) => api.delete(`/management/rooms/${id}/`),
};
