/**
 * Sana yordamchilari. Oy/hafta nomlari tarjima fayllarida emas, shu yerda saqlanadi:
 * prod'da ular yangi alifbo o'girishidan o'tmaydi ("Dekabr", "Ch", "SH").
 */

const MONTHS = {
  uz: [
    'Yanvar',
    'Fevral',
    'Mart',
    'Aprel',
    'May',
    'Iyun',
    'Iyul',
    'Avgust',
    'Sentabr',
    'Oktabr',
    'Noyabr',
    'Dekabr',
  ],
  ru: [
    'Январь',
    'Февраль',
    'Март',
    'Апрель',
    'Май',
    'Июнь',
    'Июль',
    'Август',
    'Сентябрь',
    'Октябрь',
    'Ноябрь',
    'Декабрь',
  ],
  en: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
};

const MONTHS_SHORT = {
  uz: ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'],
  ru: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** Dushanbadan boshlanadi */
const WEEKDAYS_SHORT = {
  uz: ['D', 'S', 'Ch', 'P', 'J', 'SH', 'Y'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
};

const pick = (table, lng) => table[lng] ?? table.uz;
const pad = (n) => String(n).padStart(2, '0');

export const monthName = (month, lng) => pick(MONTHS, lng)[month];
export const monthShortName = (month, lng) => pick(MONTHS_SHORT, lng)[month];
export const weekdayShortNames = (lng) => pick(WEEKDAYS_SHORT, lng);

/** { year, month } — oy tanlagichlar uchun (month: 0..11) */
export const toYearMonth = (date) => ({ year: date.getFullYear(), month: date.getMonth() });
export const formatYearMonth = ({ year, month }, lng) => `${monthName(month, lng)} ${year}`;
export const compareYearMonth = (a, b) => a.year * 12 + a.month - (b.year * 12 + b.month);
export const addMonths = ({ year, month }, delta) => {
  const total = year * 12 + month + delta;
  return { year: Math.floor(total / 12), month: ((total % 12) + 12) % 12 };
};

export const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
export const isSameDay = (a, b) => a && b && startOfDay(a).getTime() === startOfDay(b).getTime();
export const startOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1);

/** "06-12-2026" */
export const formatDateDash = (date) =>
  `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;

/** "06.12" */
export const formatDayMonth = (date) => `${pad(date.getDate())}.${pad(date.getMonth() + 1)}`;

/** API uchun: "2026-12-06" */
export const toIsoDate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Joriy oyning 1-kunidan bugungacha */
export const currentMonthRange = (today = new Date()) => ({
  from: startOfMonth(today),
  to: startOfDay(today),
});

/** Xuddi shu oraliq bir oy oldin (oy oxiri qisqa bo'lsa — oxirgi kun) */
export const previousMonthRange = ({ from, to }) => {
  const shift = (date) => {
    const target = new Date(date.getFullYear(), date.getMonth() - 1, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
  };
  return { from: shift(from), to: shift(to) };
};

/** "07.12.2026" */
export const formatDateDot = (date) =>
  `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;

/** "2026-12-07" → Date (mahalliy vaqt) */
export const parseIsoDate = (value) => {
  if (!value) return null;
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** ISO vaqt belgisi → "07.12.2026" yoki `withTime` bilan "07.12.2026 14:05" (prod `M`) */
export const formatStamp = (value, withTime = false) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const day = formatDateDot(date);
  return withTime ? `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}` : day;
};
