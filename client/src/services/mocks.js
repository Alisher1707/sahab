/**
 * Backend tayyor bo'lgunga qadar vaqtinchalik javoblar.
 * VITE_API_MOCK=false bo'lganda umuman ishlatilmaydi. Backend ulangach — o'chiriladi.
 */

import { env } from '@/config/env';

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Backend'dagi kabi xato: { code } — getErrorKey uni tarjima kalitiga aylantiradi. */
const apiError = (code) => Object.assign(new Error(code), { code });

export const mocks = {
  async getPublicOrganization() {
    await delay(150);
    return {
      name: 'IT Live academy',
      type: null,
      logo: null,
    };
  },

  /** Test akkaunt .env dagi VITE_MOCK_PHONE / VITE_MOCK_PASSWORD dan olinadi. */
  async login({ phone, password }) {
    await delay(600);

    const { phone: mockPhone, password: mockPassword } = env.mockUser;
    if (!mockPhone || phone !== mockPhone || password !== mockPassword) {
      throw apiError('invalid_credentials');
    }

    return { access: 'mock-access-token', refresh: 'mock-refresh-token' };
  },

  async requestResetOtp() {
    await delay(600);
    return { telegramUrl: 'https://t.me/markaz_bot' };
  },
};
