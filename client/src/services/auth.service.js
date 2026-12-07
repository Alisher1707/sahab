import { env } from '@/config/env';
import { api } from '@/services/api';
import { mocks } from '@/services/mocks';
import { tokenStorage } from '@/services/tokenStorage';

export const authService = {
  /** Telefon + parol bilan kirish (prod: POST /accounts/login/). Tokenlar saqlanadi. */
  async login({ phone, password }) {
    const data = env.isMock('auth')
      ? await mocks.login({ phone, password })
      : (await api.post('/accounts/login/', { phone_number: phone, password })).data.data;

    tokenStorage.set({ access: data.access, refresh: data.refresh });
    return data;
  },

  /** Parolni tiklash: backend Telegram bot uchun bir martalik havola qaytaradi. */
  async requestResetOtp({ phone }) {
    if (env.isMock('auth')) return mocks.requestResetOtp({ phone });

    const { data } = await api.post('/accounts/password-reset-telegram/', { phone_number: phone });
    return { telegramUrl: data.data.link, token: data.data.token };
  },

  isAuthenticated() {
    return Boolean(tokenStorage.getAccess());
  },

  logout() {
    tokenStorage.clear();
  },
};
