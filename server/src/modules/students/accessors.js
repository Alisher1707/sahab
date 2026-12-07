/**
 * Universal filtr uchun talaba maydonlari (prod `/management/filters/` students moduli).
 * Qator — loadStudents() natijasi.
 */
import { todayIso } from '#src/utils/request.js';

const CURRENT = new Set(['trial', 'studying', 'frozen']);

const contact = (s, type) => s.contacts.find((c) => c.contact_type === type)?.contact_value ?? null;
const groups = (s) => s.groups_data;
const month = (value) => (value ? String(value).slice(0, 7) : null);

export function age(birth, today = new Date()) {
  if (!birth) return null;
  const [y, m, d] = birth.split('-').map(Number);
  let years = today.getFullYear() - y;
  if (today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)) years -= 1;
  return years;
}

/** Talabaning umumiy holatlari (bir nechta bo'lishi mumkin) */
export function studentStates(s) {
  const members = groups(s);
  const states = members.map((m) => m.status);
  const thisMonth = todayIso().slice(0, 7);
  const result = [];
  if (states.includes('studying')) result.push('active');
  if (states.includes('trial')) result.push('trial');
  if (states.includes('frozen')) result.push('frozen');
  const hasCurrent = states.some((state) => CURRENT.has(state));
  const left = members.filter((m) => m.status === 'left' || m.status === 'transferred');
  if (members.length && !hasCurrent) result.push('left');
  if (month(s.joined_date ?? s.created_at) === thisMonth) result.push('added_this_month');
  if (left.length && states.includes('studying')) result.push('left_but_active');
  if (s.paid_months.includes(thisMonth)) result.push('paid_this_month');
  if (left.some((m) => m.activated_date)) result.push('left_active_group');
  if (left.some((m) => !m.activated_date)) result.push('left_from_trial');
  return result;
}

export function paymentStates(s) {
  if (s.balance < 0) return ['debtor', s.old_debt > 0 ? 'old_debtor' : 'new_debtor'];
  if (s.balance > 0) return ['prepaid', 'non_debtor'];
  return ['non_debtor'];
}

const firstDate = (s, pick) => groups(s).map(pick).filter(Boolean).sort().at(-1) ?? null;

export const studentAccessors = {
  full_name: { type: 'text', get: (s) => s.full_name },
  phone: { type: 'text', get: (s) => s.phone_number },
  notes: { type: 'text', get: (s) => s.last_note?.note ?? '' },
  gender: { type: 'choice', get: (s) => s.gender },
  branch: { type: 'relation', get: (s) => s.branch },
  tags: { type: 'relation', get: (s) => s.tags.map((t) => t.id) },
  reminder: {
    type: 'choice',
    get: (s) => {
      const note = s.last_note;
      if (!note?.reminder_at || note.is_completed) return null;
      const when = new Date(note.reminder_at);
      const today = todayIso();
      const day = todayIso(when);
      if (when < new Date()) return 'overdue';
      if (day === today) return 'today';
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      return day === todayIso(tomorrow) ? 'tomorrow' : 'upcoming';
    },
  },
  contract: { type: 'choice', get: (s) => String(Boolean(s.has_contract)) },
  age: { type: 'number', get: (s) => age(s.birth_date) },
  group: { type: 'relation', get: (s) => groups(s).map((m) => m.group) },
  course: {
    type: 'relation',
    get: (s) =>
      groups(s)
        .map((m) => m.course?.id)
        .filter(Boolean),
  },
  teacher: {
    type: 'relation',
    get: (s) =>
      groups(s)
        .map((m) => m.teacher?.id)
        .filter(Boolean),
  },
  room: {
    type: 'relation',
    get: (s) =>
      groups(s)
        .map((m) => m.room)
        .filter(Boolean),
  },
  student_state: { type: 'choice', get: studentStates },
  member_state: { type: 'choice', get: (s) => groups(s).map((m) => m.status) },
  leave_reason: {
    type: 'relation',
    get: (s) =>
      groups(s)
        .map((m) => m.exit_reason)
        .filter(Boolean),
  },
  leave_note: {
    type: 'relation',
    get: (s) =>
      groups(s)
        .map((m) => m.exit_note)
        .filter(Boolean),
  },
  payment_status: { type: 'choice', get: paymentStates },
  debt: { type: 'money', get: (s) => (s.balance < 0 ? -s.balance : 0) },
  balance: { type: 'money', get: (s) => s.balance },
  group_balance: { type: 'money', get: (s) => groups(s).map((m) => m.balance) },
  discount: { type: 'choice', get: (s) => (s.has_discount ? 'has' : 'none') },
  parent_phone: { type: 'relation', get: (s) => contact(s, 'parent_phone_number') },
  parent_name: { type: 'relation', get: (s) => contact(s, 'extra_contact_name') },
  telegram: { type: 'relation', get: (s) => contact(s, 'telegram_username') },
  address: { type: 'relation', get: (s) => contact(s, 'address') },
  education: { type: 'relation', get: (s) => contact(s, 'education') },
  passport: { type: 'relation', get: (s) => contact(s, 'passport_number') },
  enrolled_date: { type: 'date', get: (s) => s.joined_date },
  created_at: { type: 'date', get: (s) => s.created_at },
  group_joined: { type: 'date', get: (s) => firstDate(s, (m) => m.enrolled_date) },
  trial_date: { type: 'date', get: (s) => firstDate(s, (m) => m.trial_date) },
  activated_date: { type: 'date', get: (s) => firstDate(s, (m) => m.activated_date) },
  frozen_date: { type: 'date', get: (s) => firstDate(s, (m) => m.frozen_date) },
  left_date: { type: 'date', get: (s) => firstDate(s, (m) => m.left_date) },
};

/** Qidiruv: ism yoki telefon (kamida 3 raqam) */
export function matchesSearch(s, search) {
  const needle = String(search ?? '')
    .trim()
    .toLowerCase();
  if (!needle) return true;
  const digits = needle.replace(/\D/g, '');
  return [s.full_name, s.phone_number].some((value) => {
    const text = String(value ?? '').toLowerCase();
    return (
      text.includes(needle) || (digits.length >= 3 && text.replace(/\D/g, '').includes(digits))
    );
  });
}
