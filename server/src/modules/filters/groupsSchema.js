/**
 * Guruhlar universal filtri (prod `GET /management/filters/schema/?module=groups`) va
 * maydon qiymatlari (accessors). Qator — loadGroups() natijasi.
 */
import { query } from '#src/db/pool.js';
import { pick } from '#src/utils/i18n.js';

const T = {
  group: { uz: 'Guruh', ru: 'Группа', en: 'Group' },
  name: { uz: 'Guruh nomi', ru: 'Название группы', en: 'Group name' },
  status: { uz: 'Holati', ru: 'Статус', en: 'Status' },
  statusHint: {
    uz: "Shart qo'yilmasa ro'yxat arxivlanganlarsiz ko'rsatiladi",
    ru: 'Без условия список показывается без архивных',
    en: 'Without a condition archived groups are hidden',
  },
  course: { uz: 'Kurs', ru: 'Курс', en: 'Course' },
  branch: { uz: 'Filial', ru: 'Филиал', en: 'Branch' },
  days: { uz: 'Dars kunlari', ru: 'Дни занятий', en: 'Lesson days' },
  tags: { uz: 'Teglar', ru: 'Теги', en: 'Tags' },
  staff: { uz: 'Ustoz va xona', ru: 'Учитель и кабинет', en: 'Teacher and room' },
  teacher: { uz: 'Ustoz', ru: 'Учитель', en: 'Teacher' },
  room: { uz: 'Xona', ru: 'Кабинет', en: 'Room' },
  secondTeacher: { uz: 'Ikkinchi ustoz', ru: 'Второй учитель', en: 'Second teacher' },
  dates: { uz: 'Sanalar', ru: 'Даты', en: 'Dates' },
  startDate: { uz: 'Boshlanish sanasi', ru: 'Дата начала', en: 'Start date' },
  createdAt: { uz: 'Yaratilgan sana', ru: 'Дата создания', en: 'Created at' },
};

const STATUSES = {
  active: { uz: 'Faol', ru: 'Активная', en: 'Active' },
  inactive: { uz: 'Nofaol', ru: 'Неактивная', en: 'Inactive' },
  finished: { uz: 'Yakunlangan', ru: 'Завершена', en: 'Finished' },
  frozen: { uz: 'Muzlatilgan', ru: 'Заморожена', en: 'Frozen' },
  archived: { uz: 'Arxivlangan', ru: 'В архиве', en: 'Archived' },
};

const WEEKDAYS = {
  1: { uz: 'Dushanba', ru: 'Понедельник', en: 'Monday' },
  2: { uz: 'Seshanba', ru: 'Вторник', en: 'Tuesday' },
  3: { uz: 'Chorshanba', ru: 'Среда', en: 'Wednesday' },
  4: { uz: 'Payshanba', ru: 'Четверг', en: 'Thursday' },
  5: { uz: 'Juma', ru: 'Пятница', en: 'Friday' },
  6: { uz: 'Shanba', ru: 'Суббота', en: 'Saturday' },
  7: { uz: 'Yakshanba', ru: 'Воскресенье', en: 'Sunday' },
};

const choices = (lang, map) =>
  Object.entries(map).map(([value, texts]) => ({ value, label: pick(lang, texts) }));

export async function groupsSchema(organizationId, lang) {
  const org = [organizationId];
  const [courses, branches, tags, teachers, rooms] = await Promise.all([
    query(
      'SELECT id AS value, name AS label FROM courses WHERE organization_id = $1 ORDER BY name',
      org,
    ),
    query(
      'SELECT id AS value, name AS label FROM branches WHERE organization_id = $1 ORDER BY sort, created_at',
      org,
    ),
    query(
      `SELECT id AS value, name AS label FROM tags
        WHERE organization_id = $1 AND module_type = 'groups' ORDER BY name`,
      org,
    ),
    query(
      'SELECT id AS value, full_name AS label FROM teachers WHERE organization_id = $1 ORDER BY full_name',
      org,
    ),
    query(
      `SELECT r.id AS value, r.name AS label FROM rooms r JOIN branches b ON b.id = r.branch_id
        WHERE b.organization_id = $1 ORDER BY r.name`,
      org,
    ),
  ]);
  const l = (key) => pick(lang, T[key]);
  return {
    sections: [
      {
        key: 'group',
        label: l('group'),
        fields: [
          { key: 'name', label: l('name'), type: 'text' },
          {
            key: 'status',
            label: l('status'),
            type: 'choice',
            hint: l('statusHint'),
            options: choices(lang, STATUSES),
          },
          { key: 'course', label: l('course'), type: 'relation', options: courses },
          { key: 'branch', label: l('branch'), type: 'relation', options: branches },
          { key: 'days', label: l('days'), type: 'choice', options: choices(lang, WEEKDAYS) },
          { key: 'tags', label: l('tags'), type: 'relation', options: tags },
        ],
      },
      {
        key: 'staff',
        label: l('staff'),
        fields: [
          { key: 'teacher', label: l('teacher'), type: 'relation', options: teachers },
          { key: 'room', label: l('room'), type: 'relation', options: rooms },
          { key: 'second_teacher', label: l('secondTeacher'), type: 'relation', options: teachers },
        ],
      },
      {
        key: 'dates',
        label: l('dates'),
        fields: [
          { key: 'start_date', label: l('startDate'), type: 'date' },
          { key: 'created_at', label: l('createdAt'), type: 'date' },
        ],
      },
    ],
  };
}

const dateOnly = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);

export const groupAccessors = {
  name: { type: 'text', get: (g) => g.name },
  status: { type: 'choice', get: (g) => g.status },
  course: { type: 'relation', get: (g) => g.course_id },
  branch: { type: 'relation', get: (g) => g.branch_id },
  days: { type: 'choice', get: (g) => (g.days ?? []).map(String) },
  tags: { type: 'relation', get: (g) => (g.tags ?? []).map((t) => t.id) },
  teacher: { type: 'relation', get: (g) => g.teacher_id },
  room: { type: 'relation', get: (g) => g.room_id },
  second_teacher: { type: 'relation', get: (g) => g.second_teacher_id },
  start_date: { type: 'date', get: (g) => g.start_date },
  created_at: { type: 'date', get: (g) => dateOnly(g.created_at) },
};

/** Qidiruv: nom, kurs, ustoz */
export function matchesGroupSearch(g, search) {
  const needle = String(search ?? '')
    .trim()
    .toLowerCase();
  if (!needle) return true;
  return [g.name, g.course_name, g.teacher_name, g.second_teacher_name, g.room_name]
    .filter(Boolean)
    .some((value) => value.toLowerCase().includes(needle));
}
