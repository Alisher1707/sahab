/** Barcha muhit o'zgaruvchilari bitta joyda — kodda import.meta.env to'g'ridan-to'g'ri ishlatilmaydi. */
export const env = {
  apiUrl: import.meta.env.VITE_API_URL || '/api/v1',
  useMocks: import.meta.env.VITE_API_MOCK === 'true',
  supportTelegramUrl: import.meta.env.VITE_SUPPORT_TELEGRAM_URL || 'https://t.me/sahabsupport',
  // Faqat mock rejimi uchun test akkaunt (backend ulangach olib tashlanadi)
  mockUser: {
    phone: import.meta.env.VITE_MOCK_PHONE || '',
    password: import.meta.env.VITE_MOCK_PASSWORD || '',
  },
};
