import { env } from '@/config/env';
import { ALL_BRANCHES } from '@/config/routes';
import { api } from '@/services/api';
import { mockOquv } from '@/services/mockOquv';
import { downloadCsv } from '@/utils/exportCsv';
import { storage } from '@/utils/storage';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Bo'sh qiymatlarni tashlash + "as_of" (prod: sinov uchun sana, localStorage'da) */
const clean = (params, branchId) => {
  const asOf = storage.get('oquv_as_of');
  return Object.fromEntries(
    Object.entries({
      ...params,
      ...(branchId && branchId !== ALL_BRANCHES ? { branch_id: branchId } : {}),
      ...(asOf ? { as_of: asOf } : {}),
    }).filter(([, value]) => value !== undefined && value !== ''),
  );
};

const unwrap = (response) => response.data?.data;

/** Serverdan xlsx yuklab olish; mock rejimida — ko'rinib turgan jadval CSV sifatida */
async function download(url, params, branchId, filename, table) {
  if (env.useMocks) {
    await delay(200);
    if (!table?.rows.length) throw new Error('empty');
    downloadCsv(filename.replace(/\.xlsx$/, '.csv'), table.columns, table.rows);
    return;
  }
  const response = await api.get(url, {
    params: clean({ ...params, export: 'xlsx' }, branchId),
    responseType: 'blob',
  });
  const href = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}

/** Mock yoki API: bir xil javob shakli */
const call = async (mock, request) => {
  if (env.useMocks) {
    await delay(250);
    return mock();
  }
  return unwrap(await request());
};

export const oquvService = {
  ltv: (branchId, params) =>
    call(
      () => mockOquv.ltv(branchId, params),
      () => api.get('/oquv/ltv/', { params: clean(params, branchId) }),
    ),

  ltvExport: (branchId, params, table) =>
    download(
      '/oquv/ltv/',
      params,
      branchId,
      `ltv-${params.cut}-${params.date_from ?? ''}.xlsx`,
      table,
    ),

  ltvCohorts: (branchId, params) =>
    call(
      () => mockOquv.ltvCohorts(branchId, params),
      () => api.get('/oquv/ltv/cohorts/', { params: clean(params, branchId) }),
    ),

  ltvAcquisition: (branchId, params) =>
    call(
      () => mockOquv.acquisition(branchId, params),
      () => api.get('/oquv/ltv/acquisition/', { params: clean(params, branchId) }),
    ),

  ltvStudents: (branchId, params) =>
    call(
      () => mockOquv.ltvStudents(branchId, params),
      () => api.get('/oquv/ltv/students/', { params: clean(params, branchId) }),
    ),

  retention: (branchId, cut, params) =>
    call(
      () => mockOquv.retention(branchId, cut, params),
      () => api.get('/oquv/retention/', { params: clean({ cut, ...params }, branchId) }),
    ),

  retentionExport: (branchId, cut, params, table) =>
    download('/oquv/retention/', { cut, ...params }, branchId, `ushlab-qolish-${cut}.xlsx`, table),

  retentionCohorts: (branchId, params) =>
    call(
      () => mockOquv.retentionCohorts(branchId, params),
      () => api.get('/oquv/retention/cohorts/', { params: clean(params, branchId) }),
    ),

  retentionReasons: (branchId, params) =>
    call(
      () => mockOquv.retentionReasons(branchId, params),
      () => api.get('/oquv/retention/reasons/', { params: clean(params, branchId) }),
    ),

  risk: (branchId, level) =>
    call(
      () => mockOquv.risk(branchId, level),
      () => api.get('/oquv/risk/', { params: clean({ level }, branchId) }),
    ),

  riskExport: (branchId, table) =>
    download('/oquv/risk/', {}, branchId, 'xavf-royxati.xlsx', table),

  frozen: (branchId) =>
    call(
      () => mockOquv.frozen(branchId),
      () => api.get('/oquv/risk/', { params: clean({ kind: 'frozen' }, branchId) }),
    ),

  riskRefresh: (branchId) =>
    call(
      () => mockOquv.riskRefresh(branchId),
      () => api.post('/oquv/risk/refresh/', {}, { params: clean({}, branchId) }),
    ),

  async riskResult(entryId, payload) {
    if (env.useMocks) {
      await delay(300);
      mockOquv.riskResult(entryId, payload);
      return;
    }
    await api.post(`/oquv/risk/${entryId}/result/`, payload);
  },

  riskContacts: (entryId) =>
    call(
      () => mockOquv.riskContacts(entryId),
      () => api.get(`/oquv/risk/${entryId}/contacts/`),
    ),

  settings: () =>
    call(
      () => mockOquv.settings(),
      () => api.get('/oquv/settings/'),
    ),

  async saveSettings(payload) {
    if (env.useMocks) {
      await delay(300);
      mockOquv.saveSettings(payload);
      return;
    }
    await api.put('/oquv/settings/', payload);
  },

  modmeHistory: () =>
    call(
      () => mockOquv.modmeHistory(),
      () => api.get('/oquv/modme-history/'),
    ),

  async startModmeHistory(payload) {
    if (env.useMocks) {
      await delay(400);
      throw new Error('mock');
    }
    return unwrap(await api.post('/oquv/modme-history/', payload));
  },
};
