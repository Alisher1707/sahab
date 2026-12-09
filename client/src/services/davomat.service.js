import { api } from '@/services/api';

const unwrap = (response) => response.data;
const clean = (params) =>
  Object.fromEntries(
    Object.entries(params ?? {}).filter(([, v]) => v !== null && v !== '' && v !== undefined),
  );

const download = async (url, params, name) => {
  const { data } = await api.get(url, {
    params: { ...clean(params), export: 'xlsx' },
    responseType: 'blob',
  });
  const href = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = href;
  link.download = name;
  link.click();
  URL.revokeObjectURL(href);
};

/** HR → Davomat (prod `/davomat/...`) */
export const davomatService = {
  status: () => api.get('/davomat/status/').then(unwrap),
  people: () => api.get('/davomat/people/').then(unwrap),
  today: (filter) => api.get('/davomat/today/', { params: clean(filter) }).then(unwrap),
  journal: (month, filter) =>
    api.get('/davomat/journal/', { params: clean({ month, ...filter }) }).then(unwrap),
  journalExcel: (month, filter) =>
    download('/davomat/journal/', { month, ...filter }, `davomat-jurnal-${month}.xlsx`),
  report: (params) => api.get('/davomat/report/', { params: clean(params) }).then(unwrap),
  reportExcel: (params) =>
    download(
      '/davomat/report/',
      params,
      `davomat-hisobot-${params.date_from}-${params.date_to}.xlsx`,
    ),
  manual: (body) => api.post('/davomat/manual/', body).then(unwrap),
  review: () => api.get('/davomat/review/').then(unwrap),
  decidePunch: ({ id, action, note }) =>
    api.post(`/davomat/punches/${id}/decide/`, { action, note }).then(unwrap),
  work: (filter) => api.get('/davomat/work/', { params: clean(filter) }).then(unwrap),
  saveCenter: (body) => api.put('/davomat/work/', body).then(unwrap),
  saveWork: ({ userId, ...body }) => api.put(`/davomat/people/${userId}/work/`, body).then(unwrap),
  dayOffs: (userId) => api.get('/davomat/day-offs/', { params: { user_id: userId } }).then(unwrap),
  addDayOff: (body) => api.post('/davomat/day-offs/add/', body).then(unwrap),
  removeDayOff: (id) => api.delete(`/davomat/day-offs/${id}/`).then(unwrap),
  shifts: (params) => api.get('/davomat/shifts/', { params: clean(params) }).then(unwrap),
  createShift: (body) => api.post('/davomat/shifts/', body).then(unwrap),
  removeShift: (id) => api.delete(`/davomat/shifts/${id}/`).then(unwrap),
  settings: () => api.get('/davomat/settings/').then(unwrap),
  saveSettings: (body) => api.put('/davomat/settings/', body).then(unwrap),
  places: () => api.get('/davomat/places/').then(unwrap),
  addPlace: (body) => api.post('/davomat/places/', body).then(unwrap),
  removePlace: (id) => api.delete(`/davomat/places/${id}/`).then(unwrap),
  bot: () => api.get('/davomat/bot/').then(unwrap),
  connectBot: (token) => api.post('/davomat/bot/', { token }).then(unwrap),
  disconnectBot: () => api.delete('/davomat/bot/').then(unwrap),
};
