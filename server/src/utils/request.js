import { badRequest } from './httpError.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value) => typeof value === 'string' && UUID.test(value);

/** Yo'l parametridagi id — uuid bo'lmasa 404 o'rniga 400 emas, topilmadi deb hisoblanadi */
export function uuidParam(value, onInvalid) {
  if (!isUuid(value)) throw onInvalid();
  return value;
}

/** `?branch=` — aniq filial (uuid) yoki null (barcha filiallar) */
export function branchParam(value) {
  if (value === undefined || value === '' || value === 'all') return null;
  if (!isUuid(value)) throw badRequest();
  return value;
}

export function pagination(queryParams, { defaultSize = 50, maxSize = 100000 } = {}) {
  const page = Math.max(1, Number.parseInt(queryParams.page, 10) || 1);
  const size = Math.min(
    maxSize,
    Math.max(1, Number.parseInt(queryParams.page_size, 10) || defaultSize),
  );
  return { page, size, offset: (page - 1) * size };
}

/** Bugungi sana "YYYY-MM-DD" (server vaqt zonasi — Toshkent, TZ orqali) */
export function todayIso(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * PATCH uchun: zod `.partial()` sxemadagi `.default()` qiymatlarini yuborilmagan maydonlarga ham
 * qo'yadi — natijadan faqat so'rovda haqiqatan kelgan maydonlar qoldiriladi.
 */
export const onlySent = (parsed, raw) =>
  Object.fromEntries(Object.entries(parsed).filter(([key]) => raw && Object.hasOwn(raw, key)));
