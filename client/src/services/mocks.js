/**
 * Backend tayyor bo'lgunga qadar vaqtinchalik javoblar.
 * VITE_API_MOCK=false bo'lganda umuman ishlatilmaydi. Backend ulangach — o'chiriladi.
 */

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const mocks = {
  async getPublicOrganization() {
    await delay(150);
    return {
      name: 'IT Live academy',
      type: null,
      logo: null,
    };
  },

  async login() {
    await delay(600);
    const error = new Error('Mock: backend hali ulanmagan');
    error.isMock = true;
    throw error;
  },

  async requestResetOtp() {
    await delay(600);
    return { telegramUrl: 'https://t.me/markaz_bot' };
  },
};
