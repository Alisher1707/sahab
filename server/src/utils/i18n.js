/**
 * Server matnlari uchun oddiy tarjima: Accept-Language → uz | ru | en.
 * O'zbekcha matnlar prod kabi yangi alifboda qaytadi (o' → ö, sh → ş ...).
 */
const APOSTROPHES = "['‘’ʻʼ`]";
const RULES = [
  [new RegExp(`O${APOSTROPHES}`, 'g'), 'Ö'],
  [new RegExp(`o${APOSTROPHES}`, 'g'), 'ö'],
  [new RegExp(`G${APOSTROPHES}`, 'g'), 'Ğ'],
  [new RegExp(`g${APOSTROPHES}`, 'g'), 'ğ'],
  [/SH/g, 'Ş'],
  [/Sh/g, 'Ş'],
  [/sh/g, 'ş'],
  [/CH/g, 'Ç'],
  [/Ch/g, 'Ç'],
  [/ch/g, 'ç'],
];

export const toUzAlphabet = (text) =>
  RULES.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);

export const LANGUAGES = ['uz', 'ru', 'en'];

export function resolveLanguage(header) {
  const code = String(header ?? '')
    .split(',')[0]
    .trim()
    .slice(0, 2)
    .toLowerCase();
  return LANGUAGES.includes(code) ? code : 'uz';
}

/** { uz, ru, en } → tanlangan tildagi matn */
export function pick(lang, texts) {
  const text = texts[lang] ?? texts.uz;
  return lang === 'uz' ? toUzAlphabet(text) : text;
}

const MESSAGES = {
  phone_not_registered: {
    uz: "Telefon raqam ro'yxatdan o'tmagan",
    ru: 'Номер телефона не зарегистрирован',
    en: 'Phone number is not registered',
  },
  invalid_password: { uz: "Parol noto'g'ri", ru: 'Неверный пароль', en: 'Incorrect password' },
  invalid_credentials: {
    uz: "Telefon raqami yoki parol noto'g'ri",
    ru: 'Неверный номер телефона или пароль',
    en: 'Incorrect phone number or password',
  },
  not_authenticated: {
    uz: 'Avtorizatsiyadan o‘tilmagan',
    ru: 'Требуется авторизация',
    en: 'Authentication required',
  },
  token_invalid: {
    uz: 'Sessiya muddati tugagan, qaytadan kiring',
    ru: 'Сессия истекла, войдите снова',
    en: 'Session expired, please sign in again',
  },
  permission_denied: { uz: "Ruxsat yo'q", ru: 'Нет доступа', en: 'Permission denied' },
  not_found: { uz: 'Topilmadi', ru: 'Не найдено', en: 'Not found' },
  validation_error: {
    uz: "Ma'lumotlar noto'g'ri to'ldirilgan",
    ru: 'Данные заполнены неверно',
    en: 'Invalid data',
  },
  phone_exists: {
    uz: "Bu telefon raqamli o'quvchi allaqachon mavjud",
    ru: 'Ученик с таким номером уже существует',
    en: 'A student with this phone number already exists',
  },
  insufficient_balance: {
    uz: "Balansda yetarli mablag' yo'q",
    ru: 'Недостаточно средств на балансе',
    en: 'Insufficient balance',
  },
  bad_request: { uz: "Noto'g'ri so'rov", ru: 'Неверный запрос', en: 'Bad request' },
  server_error: {
    uz: 'Serverda xatolik yuz berdi',
    ru: 'Ошибка сервера',
    en: 'Server error',
  },
};

export const message = (lang, code) => (MESSAGES[code] ? pick(lang, MESSAGES[code]) : code);
