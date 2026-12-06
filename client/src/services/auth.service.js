import { env } from '@/config/env';
import { api } from '@/services/api';
import { mocks } from '@/services/mocks';
import { tokenStorage } from '@/services/tokenStorage';

export const authService = {
  /** Telefon + parol bilan kirish. Muvaffaqiyatli bo'lsa tokenlar saqlanadi. */
  async login({ phone, password }) {
    const data = env.useMocks
      ? await mocks.login({ phone, password })
      : (await api.post('/auth/login/', { phone, password })).data;

    tokenStorage.set({ access: data.access, refresh: data.refresh });
    return data;
  },

  /** Parolni tiklash: backend Telegram bot uchun bir martalik havola qaytaradi. */
  async requestResetOtp({ phone }) {
    if (env.useMocks) return mocks.requestResetOtp({ phone });

    const { data } = await api.post('/auth/password-reset/telegram/', { phone });
    return data;
  },

  isAuthenticated() {
    return Boolean(tokenStorage.getAccess());
  },

  logout() {
    tokenStorage.clear();
  },
};
