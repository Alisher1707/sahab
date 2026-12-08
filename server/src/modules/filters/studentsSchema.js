/**
 * Talabalar universal filtri sxemasi (prod `GET /management/filters/schema/?module=students`).
 * Variantlar bazadan: filiallar, teglar, guruhlar, kurslar, ustozlar, xonalar, sabablar, aloqalar.
 */
import { query } from '#src/db/pool.js';
import { pick } from '#src/utils/i18n.js';

const PERIODS = {
  today: { uz: 'Bugun', ru: 'Сегодня', en: 'Today' },
  yesterday: { uz: 'Kecha', ru: 'Вчера', en: 'Yesterday' },
  tomorrow: { uz: 'Ertaga', ru: 'Завтра', en: 'Tomorrow' },
  this_week: { uz: 'Shu hafta', ru: 'Эта неделя', en: 'This week' },
  last_week: { uz: "O'tgan hafta", ru: 'Прошлая неделя', en: 'Last week' },
  last_7: { uz: 'Oxirgi 7 kun', ru: 'Последние 7 дней', en: 'Last 7 days' },
  next_7: { uz: 'Keyingi 7 kun', ru: 'Следующие 7 дней', en: 'Next 7 days' },
  last_30: { uz: 'Oxirgi 30 kun', ru: 'Последние 30 дней', en: 'Last 30 days' },
  this_month: { uz: 'Shu oy', ru: 'Этот месяц', en: 'This month' },
  last_month: { uz: "O'tgan oy", ru: 'Прошлый месяц', en: 'Last month' },
  this_year: { uz: 'Shu yil', ru: 'Этот год', en: 'This year' },
};

export const periods = (lang) =>
  Object.entries(PERIODS).map(([key, texts]) => ({ key, label: pick(lang, texts) }));

const pairs = (list) => list.map(([value, label]) => ({ value, label }));

const STUDENT_STATES = pairs([
  ['active', "Faol (o'qiyapti)"],
  ['trial', 'Sinov darsida'],
  ['frozen', 'Muzlatilgan'],
  ['left', 'Chiqib ketgan'],
  ['added_this_month', "Bu oy qo'shilgan"],
  ['not_attending', 'Darsga kelmayotgan'],
  ['trial_expired', "Sinov muddati o'tgan"],
  ['restored_from_frozen', 'Muzlatishdan tiklangan'],
  ['restored_from_archive', 'Arxivdan tiklangan'],
  ['left_but_active', 'Bir guruhdan ketgan, boshqasida faol'],
  ['paid_this_month', "Bu oy to'lov qilgan"],
  ['left_active_group', 'Faol guruhni tark etgan'],
  ['left_from_trial', 'Sinov darsidan tark etgan'],
]);

const MEMBER_STATES = pairs([
  ['studying', "O'qiyapti"],
  ['trial', 'Sinov darsida'],
  ['frozen', 'Muzlatilgan'],
  ['left', 'Chiqib ketgan'],
  ['transferred', "Boshqa guruhga o'tgan"],
  ['completed', 'Tugatgan'],
]);

const PAYMENT_STATES = pairs([
  ['debtor', 'Qarzdor'],
  ['old_debtor', 'Eski qarzdor'],
  ['new_debtor', 'Yangi qarzdor'],
  ['non_debtor', "Qarzi yo'q"],
  ['prepaid', "Oldindan to'lagan"],
]);

const options = (rows) => rows.map((r) => ({ value: r.value, label: r.label }));

async function contactOptions(organizationId, type) {
  return options(
    await query(
      `SELECT DISTINCT c.contact_value AS value, c.contact_value AS label
         FROM student_contacts c JOIN students s ON s.id = c.student_id
        WHERE s.organization_id = $1 AND c.contact_type = $2 ORDER BY 1 LIMIT 500`,
      [organizationId, type],
    ),
  );
}

export async function studentsSchema(organizationId, lang) {
  const org = [organizationId];
  const [branches, tags, groups, courses, teachers, rooms, leaveReasons, leaveNotes] =
    await Promise.all([
      query(
        `SELECT id AS value, name AS label FROM branches WHERE organization_id = $1
              ORDER BY sort, created_at`,
        org,
      ),
      query(
        `SELECT id AS value, name AS label FROM tags
          WHERE organization_id = $1 AND module_type = 'students' ORDER BY name`,
        org,
      ),
      query(
        `SELECT id AS value, name AS label FROM groups WHERE organization_id = $1
              ORDER BY sort, created_at DESC`,
        org,
      ),
      query(
        `SELECT id AS value, name AS label FROM courses WHERE organization_id = $1 ORDER BY name`,
        org,
      ),
      query(
        `SELECT id AS value, full_name AS label FROM teachers WHERE organization_id = $1
              ORDER BY full_name`,
        org,
      ),
      query(
        `SELECT DISTINCT r.name AS value, r.name AS label FROM rooms r
               JOIN branches b ON b.id = r.branch_id WHERE b.organization_id = $1 ORDER BY 1`,
        org,
      ),
      query(
        `SELECT DISTINCT name AS value, name AS label FROM reasons
              WHERE organization_id = $1 AND kind IN ('leave', 'freeze') ORDER BY 1`,
        org,
      ),
      query(
        `SELECT DISTINCT m.exit_note AS value, m.exit_note AS label FROM group_students m
               JOIN groups g ON g.id = m.group_id
              WHERE g.organization_id = $1 AND m.exit_note IS NOT NULL ORDER BY 1 LIMIT 500`,
        org,
      ),
    ]);
  const [parentPhones, parentNames, telegrams, addresses, educations, passports] =
    await Promise.all(
      [
        'parent_phone_number',
        'extra_contact_name',
        'telegram_username',
        'address',
        'education',
        'passport_number',
      ].map((type) => contactOptions(organizationId, type)),
    );

  const date = (key, label) => ({ key, label, type: 'date', periods: periods(lang) });
  const money = (key, label) => ({ key, label, type: 'money' });

  return {
    sections: [
      {
        key: 'student',
        label: "O'quvchi",
        fields: [
          { key: 'full_name', label: 'Ism-familiya', type: 'text' },
          { key: 'phone', label: 'Telefon raqami', type: 'text' },
          { key: 'notes', label: 'Izohlarida', type: 'text' },
          {
            key: 'gender',
            label: 'Jinsi',
            type: 'choice',
            options: pairs([
              ['male', "O'g'il bola"],
              ['female', 'Qiz bola'],
            ]),
          },
          { key: 'branch', label: 'Filial', type: 'relation', options: options(branches) },
          { key: 'tags', label: 'Teglar', type: 'relation', options: options(tags) },
          {
            key: 'reminder',
            label: "Eslatma bo'yicha",
            type: 'choice',
            hint: "O'quvchining eng yaqin ochiq eslatmasi bo'yicha: muddati o'tgan, bugungi (vaqti hali kelmagan), ertangi yoki kelasi (ertaga va keyin)",
            options: pairs([
              ['overdue', "Muddati o'tgan"],
              ['today', 'Bugungi'],
              ['tomorrow', 'Ertangi'],
              ['upcoming', 'Kelasi'],
            ]),
          },
          {
            key: 'contract',
            label: 'Shartnoma',
            type: 'choice',
            hint: 'Ommaviy oferta qabul qilinganmi',
            options: pairs([
              ['true', 'Qabul qilingan'],
              ['false', 'Qabul qilinmagan'],
            ]),
          },
          { key: 'age', label: 'Yoshi', type: 'number', quick: [6, 10, 14, 18] },
        ],
      },
      {
        key: 'group',
        label: "Guruh va o'qish",
        fields: [
          { key: 'group', label: 'Guruh', type: 'relation', options: options(groups) },
          { key: 'course', label: 'Kurs', type: 'relation', options: options(courses) },
          { key: 'teacher', label: 'Ustoz', type: 'relation', options: options(teachers) },
          { key: 'room', label: 'Xona', type: 'relation', options: options(rooms) },
          {
            key: 'student_state',
            label: "O'quvchi holati",
            type: 'choice',
            options: STUDENT_STATES,
          },
          {
            key: 'member_state',
            label: 'Guruhdagi holati',
            type: 'choice',
            options: MEMBER_STATES,
          },
          {
            key: 'leave_reason',
            label: 'Chiqish sababi',
            type: 'relation',
            hint: 'Guruhdan chiqarishda tanlanadigan tayyor sabab',
            options: options(leaveReasons),
          },
          {
            key: 'leave_note',
            label: 'Chiqish izohi',
            type: 'relation',
            hint: 'Chiqarishda yozilgan erkin izoh — bazadagi mavjudlaridan tanlanadi',
            options: options(leaveNotes),
          },
        ],
      },
      {
        key: 'finance',
        label: 'Moliya',
        fields: [
          {
            key: 'payment_status',
            label: "Bu oygi to'lov holatiga ko'ra",
            type: 'choice',
            options: PAYMENT_STATES,
          },
          money('debt', 'Qarz summasi'),
          money('balance', 'Umumiy balansi'),
          money('group_balance', 'Guruhdagi balansi'),
          {
            key: 'discount',
            label: 'Chegirma',
            type: 'choice',
            options: pairs([
              ['has', 'Chegirmasi bor'],
              ['none', "Chegirmasi yo'q"],
            ]),
          },
        ],
      },
      {
        key: 'contacts',
        label: "Aloqa ma'lumotlari",
        fields: [
          {
            key: 'parent_phone',
            label: "Qo'shimcha aloqa telefoni",
            type: 'relation',
            options: parentPhones,
          },
          {
            key: 'parent_name',
            label: "Qo'shimcha aloqa ismi",
            type: 'relation',
            options: parentNames,
          },
          { key: 'telegram', label: 'Telegram', type: 'relation', options: telegrams },
          { key: 'address', label: 'Manzil', type: 'relation', options: addresses },
          { key: 'education', label: "Ta'lim muassasasi", type: 'relation', options: educations },
          { key: 'passport', label: 'Pasport', type: 'relation', options: passports },
        ],
      },
      {
        key: 'dates',
        label: 'Sanalar',
        fields: [
          date('enrolled_date', "Markazga qo'shilgan sana"),
          date('created_at', 'Kartasi ochilgan sana'),
          date('group_joined', "Guruhga qo'shilgan sana"),
          date('trial_date', 'Sinov darsiga kirgan sana'),
          date('activated_date', 'Faollashgan sana'),
          date('frozen_date', 'Muzlatilgan sana'),
          date('left_date', 'Guruhdan chiqqan sana'),
        ],
      },
    ],
  };
}
