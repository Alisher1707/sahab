import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';

const unwrap = (response) => response.data;
const branchParams = (branchId) =>
  branchId && branchId !== ALL_BRANCHES ? { branch: branchId } : {};
const clean = (params) =>
  Object.fromEntries(
    Object.entries(params ?? {}).filter(([, v]) => v !== null && v !== '' && v !== undefined),
  );

/** Sifat nazoratchi (prod `/quality/...`) */
export const qualityService = {
  summary: (branchId, month) =>
    api.get('/quality/summary/', { params: { ...branchParams(branchId), month } }).then(unwrap),
  findings: (branchId, params) =>
    api
      .get('/quality/findings/', { params: clean({ ...branchParams(branchId), ...params }) })
      .then(unwrap),
  act: ({ id, action, note }) =>
    api.post(`/quality/findings/${id}/${action}/`, { note: note ?? '' }).then(unwrap),
  bulkApprove: (body) => api.post('/quality/findings/bulk-approve/', body).then(unwrap),
  run: () => api.post('/quality/run/').then(unwrap),
  settings: () => api.get('/quality/settings/').then(unwrap),
  saveSettings: (body) => api.put('/quality/settings/', body).then(unwrap),
};
