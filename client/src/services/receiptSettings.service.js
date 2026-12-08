import { api } from '@/services/api';

/** Kvitansiya sozlamalari (prod `/management/receipt-settings/`) */
export const receiptSettingsService = {
  async get() {
    const { data } = await api.get('/management/receipt-settings/');
    return data.data;
  },

  async update(payload) {
    const { data } = await api.patch('/management/receipt-settings/', payload);
    return data;
  },
};
