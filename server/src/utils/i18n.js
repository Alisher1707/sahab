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
  enrolled: {
    uz: "{{count}} ta a'zolik guruhga qo'shildi",
    ru: 'Добавлено в группы: {{count}}',
    en: '{{count}} memberships added to groups',
  },
  activated: {
    uz: "{{count}} ta a'zolik faollashtirildi",
    ru: 'Активировано: {{count}}',
    en: '{{count}} memberships activated',
  },
  archived_many: {
    uz: "{{count}} ta o'quvchi arxivlandi",
    ru: 'Архивировано учеников: {{count}}',
    en: '{{count}} students archived',
  },
  updated_many: {
    uz: "{{count}} ta o'quvchi yangilandi",
    ru: 'Обновлено учеников: {{count}}',
    en: '{{count}} students updated',
  },
  merged: {
    uz: "O'quvchilar muvaffaqiyatli birlashtirildi",
    ru: 'Ученики успешно объединены',
    en: 'Students merged successfully',
  },
  sms_queued: {
    uz: '{{count}} ta SMS yuborishga navbatga qo‘yildi',
    ru: 'SMS поставлено в очередь: {{count}}',
    en: '{{count}} SMS queued',
  },
  file_required: { uz: 'Fayl tanlanmagan', ru: 'Файл не выбран', en: 'No file selected' },
  file_invalid: {
    uz: "Fayl formati noto'g'ri",
    ru: 'Неверный формат файла',
    en: 'Invalid file format',
  },
  updated: { uz: "O'zgarishlar saqlandi", ru: 'Изменения сохранены', en: 'Changes saved' },
  payments_attached: {
    uz: "{{count}} ta to'lov guruhga biriktirildi",
    ru: 'Платежей привязано к группе: {{count}}',
    en: '{{count}} payments attached to the group',
  },
  import_done: {
    uz: "{{created}} ta o'quvchi qo'shildi, {{skipped}} ta o'tkazib yuborildi",
    ru: 'Добавлено: {{created}}, пропущено: {{skipped}}',
    en: '{{created}} students added, {{skipped}} skipped',
  },
  import_empty: {
    uz: "Faylda o'quvchilar topilmadi",
    ru: 'В файле не найдены ученики',
    en: 'No students found in the file',
  },
  merge_invalid: {
    uz: "Birlashtirish uchun kamida 2 ta o'quvchi tanlang",
    ru: 'Выберите минимум 2 учеников для объединения',
    en: 'Select at least 2 students to merge',
  },
  attendance_not_member: {
    uz: "O'quvchi bu sanada guruhda o'qimagan",
    ru: 'Ученик не учился в группе в эту дату',
    en: 'The student was not in the group on this date',
  },
  attendance_future: {
    uz: "Kelajak sana uchun davomat qilib bo'lmaydi",
    ru: 'Нельзя отметить посещаемость на будущую дату',
    en: 'Attendance cannot be marked for a future date',
  },
  attendance_not_lesson: {
    uz: "Bu kunda guruhning darsi yo'q",
    ru: 'В этот день у группы нет занятия',
    en: 'The group has no lesson on this day',
  },
  task_created: { uz: "Eslatma qo'shildi", ru: 'Задача добавлена', en: 'Task added' },
  task_completed: { uz: 'Eslatma bajarildi', ru: 'Задача выполнена', en: 'Task completed' },
  archived_student: {
    uz: "Bu telefon raqami bilan arxivlangan o'quvchi bor",
    ru: 'Ученик с этим номером телефона находится в архиве',
    en: 'An archived student with this phone number exists',
  },
  import_row_name: {
    uz: 'Ism-familya kiritilmagan',
    ru: 'Не указано ФИО',
    en: 'Full name is missing',
  },
  import_row_phone: {
    uz: "Telefon raqami noto'g'ri",
    ru: 'Неверный номер телефона',
    en: 'Invalid phone number',
  },
  import_row_date: {
    uz: "Tug'ilgan sana noto'g'ri",
    ru: 'Неверная дата рождения',
    en: 'Invalid birth date',
  },
  import_row_group: { uz: 'Guruh topilmadi', ru: 'Группа не найдена', en: 'Group not found' },
  import_row_exists: {
    uz: "Bunday o'quvchi allaqachon bor",
    ru: 'Такой ученик уже существует',
    en: 'This student already exists',
  },
  return_preview: {
    uz: "Qaytish sanasidan oy oxirigacha {{lessons}} ta dars uchun {{amount}} so'm yechiladi",
    ru: 'С даты возвращения до конца месяца спишется {{amount}} сум за {{lessons}} занятий',
    en: '{{amount}} UZS for {{lessons}} lessons until the end of the month will be charged',
  },
  attendance_canceled: {
    uz: 'Bu kungi dars bekor qilingan',
    ru: 'Занятие в этот день отменено',
    en: 'The lesson on this day is canceled',
  },
  lesson_exists: {
    uz: 'Bu kunda guruhning darsi allaqachon bor',
    ru: 'В этот день у группы уже есть занятие',
    en: 'The group already has a lesson on this day',
  },
  lesson_rescheduled: {
    uz: "Dars kuni o'zgartirildi",
    ru: 'День занятия изменён',
    en: 'Lesson day changed',
  },
  lesson_canceled: { uz: 'Dars bekor qilindi', ru: 'Занятие отменено', en: 'Lesson canceled' },
  lesson_uncanceled: {
    uz: 'Dars qayta tiklandi',
    ru: 'Занятие восстановлено',
    en: 'Lesson restored',
  },
  substitute_assigned: {
    uz: 'Vaqtinchalik ustoz biriktirildi.',
    ru: 'Временный учитель назначен.',
    en: 'Substitute teacher assigned.',
  },
  substitute_removed: {
    uz: 'Vaqtinchalik ustoz bekor qilindi.',
    ru: 'Временный учитель отменён.',
    en: 'Substitute teacher removed.',
  },
  teacher_overlap: {
    uz: 'Bir ustoz ikki guruhda dars bera olmaydi',
    ru: 'Один учитель не может вести две группы одновременно',
    en: 'One teacher cannot teach two groups at the same time',
  },
  import_groups_done: {
    uz: "{{created}} ta guruh qo'shildi, {{skipped}} ta o'tkazib yuborildi",
    ru: 'Добавлено групп: {{created}}, пропущено: {{skipped}}',
    en: '{{created}} groups added, {{skipped}} skipped',
  },
  import_row_group_name: {
    uz: 'Guruh nomi kiritilmagan',
    ru: 'Не указано название группы',
    en: 'Group name is missing',
  },
  import_row_course: { uz: 'Kurs topilmadi', ru: 'Курс не найден', en: 'Course not found' },
  import_row_days: {
    uz: "Dars kunlari noto'g'ri",
    ru: 'Неверные дни занятий',
    en: 'Invalid lesson days',
  },
  import_row_time: {
    uz: "Boshlanish vaqti noto'g'ri",
    ru: 'Неверное время начала',
    en: 'Invalid start time',
  },
  import_row_teacher: { uz: 'Ustoz topilmadi', ru: 'Учитель не найден', en: 'Teacher not found' },
  import_row_room: { uz: 'Xona topilmadi', ru: 'Кабинет не найден', en: 'Room not found' },
  server_error: {
    uz: 'Serverda xatolik yuz berdi',
    ru: 'Ошибка сервера',
    en: 'Server error',
  },
};

/** Xabar (Accept-Language bo'yicha) — {{param}} lar o'rniga qiymat qo'yiladi */
export function message(lang, code, params = {}) {
  const text = MESSAGES[code] ? pick(lang, MESSAGES[code]) : code;
  return text.replace(/\{\{(\w+)\}\}/g, (_, key) => String(params[key] ?? ''));
}
