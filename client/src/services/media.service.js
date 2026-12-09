import { api } from '@/services/api';

/** Rasm yuklash (prod `POST /media/upload/`): ochiq URL qaytaradi */
export const mediaService = {
  async upload(file) {
    const form = new FormData();
    form.append('file', file);
    const { data } = await api.post('/media/upload/', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data.url;
  },
};
