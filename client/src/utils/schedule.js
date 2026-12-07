/** Dars jadvali uchun umumiy qiymatlar (prod ScheduleGrid) */

/** Server kun kalitlari (1 — dushanba ... 7 — yakshanba) */
export const DAY_KEYS = { 1: 'Du', 2: 'Se', 3: 'Çor', 4: 'Pa', 5: 'Ju', 6: 'Şa', 7: 'Ya' };

/** Masshtab chegaralari, foizda */
export const ZOOM = { min: 50, max: 200, step: 10, base: 100 };

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Ötmişga qarash boshlang'ich nuqtasi: kecha, oxirgi vaqt ustuni */
export const defaultAsOf = (slots = []) => {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const date = isoDate(yesterday);
  return slots.length ? `${date}T${slots[slots.length - 1]}` : date;
};
