/** Haqiqiy backend'ga ulangan bo'limlar (VITE_API_LIVE=auth,account,students) */
const liveModules = new Set(
  (import.meta.env.VITE_API_LIVE || '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean),
);
const useMocks = import.meta.env.VITE_API_MOCK === 'true';

/** Barcha muhit o'zgaruvchilari bitta joyda — kodda import.meta.env to'g'ridan-to'g'ri ishlatilmaydi. */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL || '/api/v1',
  useMocks,
  /**
   * Bo'lim mock'dan ishlaydimi: VITE_API_MOCK=true bo'lsa ham, VITE_API_LIVE ro'yxatidagi
   * bo'limlar haqiqiy API'ga so'rov yuboradi (bo'limlar backend'ga birma-bir ulanadi).
   */
  isMock: (module) => useMocks && !liveModules.has(module),
  supportTelegramUrl: import.meta.env.VITE_SUPPORT_TELEGRAM_URL || 'https://t.me/sahabsupport',
  // Faqat mock rejimi uchun test akkaunt (auth bo'limi backend'ga ulangach ishlatilmaydi)
  mockUser: {
    phone: import.meta.env.VITE_MOCK_PHONE || '',
    password: import.meta.env.VITE_MOCK_PASSWORD || '',
  },
};
