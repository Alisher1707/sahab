import { api } from '@/services/api';

const unwrap = (response) => response.data;

/** API qaytargan "/api/v1/..." yo'lini axios bazasiga moslash (prod SQ) */
const apiRelative = (url) => url.replace(/^\/?api\/v1\//, '/');

/** Avtorizatsiya talab qiladigan faylni (QR rasm, PDF) blob sifatida olish */
export async function fetchBlob(url, params) {
  const response = await api.get(apiRelative(url), { params, responseType: 'blob' });
  return response.data;
}

export async function downloadBlob(url, filename, params) {
  const blob = await fetchBlob(url, params);
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

const LINKS = '/marketing/links/';

/** Havola va QR (prod `/marketing/links/`) */
export const linksService = {
  list: (params) => api.get(LINKS, { params }).then(unwrap),
  options: () => api.get(`${LINKS}options/`).then(unwrap),
  create: (body) => api.post(LINKS, body).then(unwrap),
  update: ({ id, ...body }) => api.patch(`${LINKS}${id}/`, body).then(unwrap),
  remove: (id) => api.delete(`${LINKS}${id}/`).then(unwrap),
};

/** Kampaniyalar, qo'lda xarajat, auditoriyalar va boostlar (prod `/marketing/...`) */
export const campaignsService = {
  list: (params) => api.get('/marketing/campaigns/', { params }).then(unwrap),
  leads: (id, params) => api.get(`/marketing/campaigns/${id}/leads/`, { params }).then(unwrap),
  createManualSpend: (body) => api.post('/marketing/manual-spend/', body).then(unwrap),
  deleteManualSpend: (id) => api.delete(`/marketing/manual-spend/${id}/`).then(unwrap),
  audiences: () => api.get('/marketing/audiences/').then(unwrap),
  boosts: () => api.get('/marketing/boosts/').then(unwrap),
};

/** Ulash: Meta, Telegram kanal, YouTube holati va boshqaruvi (prod `/marketing/connect/...`) */
export const connectService = {
  overview: () => api.get('/marketing/connect/overview/').then(unwrap),
  metaUrl: (redirect) => api.post('/marketing/connect/meta/url/', { redirect }).then(unwrap),
  metaSync: () => api.post('/marketing/connect/meta/sync/').then(unwrap),
  metaDisconnect: () => api.post('/marketing/connect/meta/disconnect/').then(unwrap),
  toggleAdAccount: ({ id, is_active }) =>
    api.patch(`/marketing/connect/meta/ad-accounts/${id}/`, { is_active }).then(unwrap),
  connectChannel: (body) => api.post('/marketing/connect/telegram/channel/', body).then(unwrap),
  disconnectChannel: () => api.delete('/marketing/connect/telegram/channel/').then(unwrap),
  youtubeUrl: (redirect) => api.post('/marketing/connect/youtube/url/', { redirect }).then(unwrap),
  youtubeSync: (id) => api.post(`/marketing/connect/youtube/${id}/sync/`).then(unwrap),
  youtubeDisconnect: (id) => api.post(`/marketing/connect/youtube/${id}/disconnect/`).then(unwrap),
  leadForms: () => api.get('/marketing/lead-forms/').then(unwrap),
};

/** Marketing sozlamalari va rahbar kalitlari (prod `/marketing/settings/`) */
export const marketingSettingsService = {
  get: () => api.get('/marketing/settings/').then(unwrap),
  update: (body) => api.patch('/marketing/settings/', body).then(unwrap),
  testWeekly: () => api.post('/marketing/settings/weekly-summary/test/').then(unwrap),
};

/** Lid manbalari: kanallar holati va "manba nomlari" (prod `/sales/integrations/standards/`) */
export const leadSourceStandardsService = {
  get: () => api.get('/sales/integrations/standards/').then(unwrap),
  update: (body) => api.put('/sales/integrations/standards/', body).then(unwrap),
};
