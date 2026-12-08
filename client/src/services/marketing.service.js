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
