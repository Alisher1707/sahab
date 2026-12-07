/**
 * Mock: universal filtr sxemalari (prod `/management/filters/schema/?module=`).
 * Yorliqlar server qaytargandek — o'zbekcha, alifbo o'girilmagan holda.
 * `accessors` — mijoz tomonida filtrlash uchun maydon qiymatini oluvchi funksiyalar.
 */

import i18n from '@/i18n';

import { MOCK_BRANCHES } from './mockData';
import { ROSTER_GROUPS } from './mockRoster';
import { MOCK_TAGS } from './mockStudents';

const unique = (values) => [...new Set(values.filter(Boolean))];
const opt = (values) => values.map((v) => ({ value: v, label: v }));

/** Sana davrlari — tanlangan tilda (prod'da server qaytaradi) */
const PERIOD_KEYS = [
  'today',
  'yesterday',
  'tomorrow',
  'this_week',
  'last_week',
  'last_7',
  'next_7',
  'last_30',
  'this_month',
  'last_month',
  'this_year',
];
const periods = () =>
  PERIOD_KEYS.map((key) => ({ key, label: i18n.t(`listFilters.periods.${key}`) }));

const date = (key, label) => ({ key, label, type: 'date', periods: periods() });
const money = (key, label) => ({ key, label, type: 'money' });

const branchOptions = () => MOCK_BRANCHES.map((b) => ({ value: b.id, label: b.name }));
const tagOptions = () => MOCK_TAGS.map((t) => ({ value: t.id, label: t.name }));
const groupOptions = () => ROSTER_GROUPS.map((g) => ({ value: g.id, label: g.name }));
const courseOptions = () => opt(unique(ROSTER_GROUPS.map((g) => g.course)));
const teacherOptions = () => opt(unique(ROSTER_GROUPS.map((g) => g.teacher)));
const roomOptions = () => opt(unique(ROSTER_GROUPS.map((g) => g.room)));

const WEEKDAYS = [
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
  'Yakshanba',
].map((label, i) => ({ value: String(i + 1), label }));

/* ---------- Talabalar ---------- */

const STUDENT_STATES = [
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
].map(([value, label]) => ({ value, label }));

const MEMBER_STATES = [
  ['studying', "O'qiyapti"],
  ['trial', 'Sinov darsida'],
  ['frozen', 'Muzlatilgan'],
  ['left', 'Chiqib ketgan'],
  ['transferred', "Boshqa guruhga o'tgan"],
  ['completed', 'Tugatgan'],
].map(([value, label]) => ({ value, label }));

const PAYMENT_STATES = [
  ['debtor', 'Qarzdor'],
  ['old_debtor', 'Eski qarzdor'],
  ['new_debtor', 'Yangi qarzdor'],
  ['non_debtor', "Qarzi yo'q"],
  ['prepaid', "Oldindan to'lagan"],
].map(([value, label]) => ({ value, label }));

export function studentsSchema() {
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
            options: [
              { value: 'male', label: "O'g'il bola" },
              { value: 'female', label: 'Qiz bola' },
            ],
          },
          { key: 'branch', label: 'Filial', type: 'relation', options: branchOptions() },
          { key: 'tags', label: 'Teglar', type: 'relation', options: tagOptions() },
          {
            key: 'reminder',
            label: "Eslatma bo'yicha",
            type: 'choice',
            hint: "O'quvchining eng yaqin ochiq eslatmasi bo'yicha: muddati o'tgan, bugungi (vaqti hali kelmagan), ertangi yoki kelasi (ertaga va keyin)",
            options: [
              { value: 'overdue', label: "Muddati o'tgan" },
              { value: 'today', label: 'Bugungi' },
              { value: 'tomorrow', label: 'Ertangi' },
              { value: 'upcoming', label: 'Kelasi' },
            ],
          },
          {
            key: 'contract',
            label: 'Shartnoma',
            type: 'choice',
            hint: 'Ommaviy oferta qabul qilinganmi',
            options: [
              { value: 'true', label: 'Qabul qilingan' },
              { value: 'false', label: 'Qabul qilinmagan' },
            ],
          },
          { key: 'age', label: 'Yoshi', type: 'number', quick: [6, 10, 14, 18] },
        ],
      },
      {
        key: 'group',
        label: "Guruh va o'qish",
        fields: [
          { key: 'group', label: 'Guruh', type: 'relation', options: groupOptions() },
          { key: 'course', label: 'Kurs', type: 'relation', options: courseOptions() },
          { key: 'teacher', label: 'Ustoz', type: 'relation', options: teacherOptions() },
          { key: 'room', label: 'Xona', type: 'relation', options: roomOptions() },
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
            options: [],
          },
          {
            key: 'leave_note',
            label: 'Chiqish izohi',
            type: 'relation',
            hint: 'Chiqarishda yozilgan erkin izoh — bazadagi mavjudlaridan tanlanadi',
            options: [],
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
            options: [
              { value: 'has', label: 'Chegirmasi bor' },
              { value: 'none', label: "Chegirmasi yo'q" },
            ],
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
            options: [],
          },
          { key: 'parent_name', label: "Qo'shimcha aloqa ismi", type: 'relation', options: [] },
          { key: 'telegram', label: 'Telegram', type: 'relation', options: [] },
          { key: 'address', label: 'Manzil', type: 'relation', options: [] },
          { key: 'education', label: "Ta'lim muassasasi", type: 'relation', options: [] },
          { key: 'passport', label: 'Pasport', type: 'relation', options: [] },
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

const age = (birth) => {
  if (!birth) return null;
  const b = new Date(birth);
  const now = new Date();
  let years = now.getFullYear() - b.getFullYear();
  if (now < new Date(now.getFullYear(), b.getMonth(), b.getDate())) years -= 1;
  return years;
};

const memberStates = (s) => s.groups.map((m) => m.status);

/** Talabaning umumiy holatlari (bir nechta bo'lishi mumkin) */
export function studentStates(s) {
  const states = memberStates(s);
  const result = [];
  if (states.includes('studying')) result.push('active');
  if (states.includes('trial')) result.push('trial');
  if (states.includes('frozen')) result.push('frozen');
  const thisMonth = new Date().toISOString().slice(0, 7);
  if (s.created_at?.slice(0, 7) === thisMonth) result.push('added_this_month');
  return result;
}

export function paymentStates(s) {
  if (s.balance < 0) return ['debtor', s.old_debt > 0 ? 'old_debtor' : 'new_debtor'];
  if (s.balance > 0) return ['prepaid', 'non_debtor'];
  return ['non_debtor'];
}

export const studentAccessors = {
  full_name: { type: 'text', get: (s) => s.full_name },
  phone: { type: 'text', get: (s) => s.phone_number },
  notes: { type: 'text', get: (s) => s.last_note?.note ?? '' },
  gender: { type: 'choice', get: (s) => s.gender },
  branch: { type: 'relation', get: (s) => s.branchId },
  tags: { type: 'relation', get: (s) => s.tags },
  reminder: { type: 'choice', get: () => null },
  contract: { type: 'choice', get: (s) => String(Boolean(s.has_contract)) },
  age: { type: 'number', get: (s) => age(s.birth_date) },
  group: { type: 'relation', get: (s) => s.groups.map((m) => m.group) },
  course: { type: 'relation', get: (s) => s.groups.map((m) => m.groupData.course) },
  teacher: { type: 'relation', get: (s) => s.groups.map((m) => m.groupData.teacher) },
  room: { type: 'relation', get: (s) => s.groups.map((m) => m.groupData.room) },
  student_state: { type: 'choice', get: studentStates },
  member_state: { type: 'choice', get: memberStates },
  leave_reason: { type: 'relation', get: () => null },
  leave_note: { type: 'relation', get: () => null },
  payment_status: { type: 'choice', get: paymentStates },
  debt: { type: 'money', get: (s) => (s.balance < 0 ? -s.balance : 0) },
  balance: { type: 'money', get: (s) => s.balance },
  group_balance: { type: 'money', get: (s) => s.balance },
  discount: { type: 'choice', get: () => 'none' },
  parent_phone: { type: 'relation', get: (s) => s.contacts.parent_phone_number },
  parent_name: { type: 'relation', get: (s) => s.contacts.parent_name },
  telegram: { type: 'relation', get: (s) => s.contacts.telegram_username },
  address: { type: 'relation', get: (s) => s.contacts.address },
  education: { type: 'relation', get: (s) => s.contacts.education },
  passport: { type: 'relation', get: (s) => s.contacts.passport_number },
  enrolled_date: { type: 'date', get: (s) => s.joined_date },
  created_at: { type: 'date', get: (s) => s.created_at },
  group_joined: { type: 'date', get: (s) => s.groups[0]?.enrolled_date },
  trial_date: {
    type: 'date',
    get: (s) => s.groups.find((m) => m.status === 'trial')?.enrolled_date,
  },
  activated_date: {
    type: 'date',
    get: (s) => s.groups.find((m) => m.status === 'studying')?.enrolled_date,
  },
  frozen_date: { type: 'date', get: () => null },
  left_date: { type: 'date', get: () => null },
};

/* ---------- Guruhlar ---------- */

export function groupsSchema() {
  return {
    sections: [
      {
        key: 'group',
        label: 'Guruh',
        fields: [
          { key: 'name', label: 'Guruh nomi', type: 'text' },
          {
            key: 'status',
            label: 'Holati',
            type: 'choice',
            hint: "Shart qo'yilmasa ro'yxat arxivlanganlarsiz ko'rsatiladi",
            options: [
              { value: 'active', label: 'Faol' },
              { value: 'completed', label: 'Tugagan' },
              { value: 'archived', label: 'Arxivlangan' },
            ],
          },
          { key: 'course', label: 'Kurs', type: 'relation', options: courseOptions() },
          { key: 'branch', label: 'Filial', type: 'relation', options: branchOptions() },
          { key: 'days', label: 'Dars kunlari', type: 'choice', options: WEEKDAYS },
          { key: 'tags', label: 'Teglar', type: 'relation', options: tagOptions() },
        ],
      },
      {
        key: 'staff',
        label: 'Ustoz va xona',
        fields: [
          { key: 'teacher', label: 'Ustoz', type: 'relation', options: teacherOptions() },
          { key: 'room', label: 'Xona', type: 'relation', options: roomOptions() },
          { key: 'second_teacher', label: 'Ikkinchi ustoz', type: 'relation', options: [] },
        ],
      },
      {
        key: 'dates',
        label: 'Sanalar',
        fields: [date('start_date', 'Boshlanish sanasi'), date('created_at', 'Yaratilgan sana')],
      },
    ],
  };
}

export const groupAccessors = {
  name: { type: 'text', get: (g) => g.name },
  status: { type: 'choice', get: (g) => g.status },
  course: { type: 'relation', get: (g) => g.course },
  branch: { type: 'relation', get: (g) => g.branchId },
  days: { type: 'choice', get: (g) => g.days.map(String) },
  tags: { type: 'relation', get: (g) => g.tags },
  teacher: { type: 'relation', get: (g) => g.teacher },
  room: { type: 'relation', get: (g) => g.room },
  second_teacher: { type: 'relation', get: () => null },
  start_date: { type: 'date', get: (g) => g.startDate },
  created_at: { type: 'date', get: (g) => g.startDate },
};
