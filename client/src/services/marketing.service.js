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

/** Multipart forma: massiv va obyektlar JSON bo'lib, fayllar `media` maydonida */
function postForm(body) {
  const form = new FormData();
  Object.entries(body).forEach(([key, value]) => {
    if (value === undefined) return;
    if (key === 'media') value.forEach((file) => form.append('media', file));
    else if (Array.isArray(value) || (value && typeof value === 'object'))
      form.append(key, JSON.stringify(value));
    else form.append(key, value === null ? '' : String(value));
  });
  return form;
}

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };

/** Postlar, takliflar, shablonlar va brend (prod `/marketing/posts/` ...) */
export const postsService = {
  list: (params) => api.get('/marketing/posts/', { params }).then(unwrap),
  detail: (id) => api.get(`/marketing/posts/${id}/`).then(unwrap),
  options: () => api.get('/marketing/posts/options/').then(unwrap),
  limits: () => api.get('/marketing/posts/limits/').then(unwrap),
  bestTime: () => api.get('/marketing/posts/best-time/').then(unwrap),
  create: (body) => api.post('/marketing/posts/', postForm(body), MULTIPART).then(unwrap),
  update: ({ id, ...body }) =>
    api.patch(`/marketing/posts/${id}/`, postForm(body), MULTIPART).then(unwrap),
  remove: (id) => api.delete(`/marketing/posts/${id}/`).then(unwrap),
  addMedia: ({ id, files }) =>
    api.post(`/marketing/posts/${id}/media/`, postForm({ media: files }), MULTIPART).then(unwrap),
  removeMedia: ({ id, mediaId }) =>
    api.delete(`/marketing/posts/${id}/media/${mediaId}/`).then(unwrap),
  reorderMedia: ({ id, ids }) =>
    api.post(`/marketing/posts/${id}/media/reorder/`, { ids }).then(unwrap),
  validate: (id) => api.post(`/marketing/posts/${id}/validate/`).then(unwrap),
  publish: ({ id, scheduled_at }) =>
    api.post(`/marketing/posts/${id}/publish/`, scheduled_at ? { scheduled_at } : {}).then(unwrap),
  retry: ({ id, network }) => api.post(`/marketing/posts/${id}/retry/${network}/`).then(unwrap),
  aiText: (body) => api.post('/marketing/posts/ai/text/', body).then(unwrap),
  published: () => api.get('/marketing/published/').then(unwrap),
  syncPublished: () => api.post('/marketing/published/sync/').then(unwrap),
  suggestions: (month) => api.get('/marketing/suggestions/', { params: { month } }).then(unwrap),
  acceptSuggestion: ({ id, month }) =>
    api.post(`/marketing/suggestions/${encodeURIComponent(id)}/accept/`, { month }).then(unwrap),
  dismissSuggestion: (id) =>
    api.post(`/marketing/suggestions/${encodeURIComponent(id)}/dismiss/`).then(unwrap),
  templates: () => api.get('/marketing/templates/').then(unwrap),
  createTemplate: (body) => api.post('/marketing/templates/', body).then(unwrap),
  updateTemplate: ({ id, ...body }) => api.patch(`/marketing/templates/${id}/`, body).then(unwrap),
  removeTemplate: (id) => api.delete(`/marketing/templates/${id}/`).then(unwrap),
  starterTemplates: () => api.post('/marketing/templates/starter/').then(unwrap),
  previewTemplate: (body) => api.post('/marketing/templates/preview/', body).then(unwrap),
  brand: () => api.get('/marketing/brand/').then(unwrap),
  saveBrand: (body) => api.put('/marketing/brand/', postForm(body), MULTIPART).then(unwrap),
};

/** Hisobotlar, qoidalar va prognoz (prod `/marketing/reports/`, `/marketing/rules/`) */
export const reportsService = {
  summary: (params) => api.get('/marketing/reports/summary/', { params }).then(unwrap),
  channels: (params) => api.get('/marketing/reports/channels/', { params }).then(unwrap),
  channelCampaigns: (key, params) =>
    api.get(`/marketing/reports/channels/${key}/campaigns/`, { params }).then(unwrap),
  campaignAds: (id, params) =>
    api.get(`/marketing/reports/campaigns/${id}/ads/`, { params }).then(unwrap),
  leads: (params) => api.get('/marketing/reports/leads/', { params }).then(unwrap),
  facebook: (params) => api.get('/marketing/reports/facebook/', { params }).then(unwrap),
  lostReasons: (id, params) =>
    api.get(`/marketing/reports/facebook/ads/${id}/lost-reasons/`, { params }).then(unwrap),
  posts: (params) => api.get('/marketing/reports/instagram/', { params }).then(unwrap),
  organic: (params) => api.get('/marketing/reports/organic/', { params }).then(unwrap),
  rules: () => api.get('/marketing/rules/').then(unwrap),
  presets: () => api.get('/marketing/rules/presets/').then(unwrap),
  ruleRuns: (id) => api.get(`/marketing/rules/${id}/runs/`).then(unwrap),
  createRule: (body) => api.post('/marketing/rules/', body).then(unwrap),
  updateRule: ({ id, ...body }) => api.patch(`/marketing/rules/${id}/`, body).then(unwrap),
  deleteRule: (id) => api.delete(`/marketing/rules/${id}/`).then(unwrap),
  ruleAi: (text) => api.post('/marketing/rules/ai/', { text }).then(unwrap),
  forecast: () => api.get('/marketing/rules/forecast/').then(unwrap),
  setPlan: (plan) =>
    api.put('/marketing/rules/forecast/', { monthly_lead_plan: plan }).then(unwrap),
};
