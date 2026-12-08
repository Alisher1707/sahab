/**
 * Guruhlar ma'lumoti (prod `/management/groups/`): asosiy maydonlar, kurs/ustoz/xona nomlari,
 * o'quvchilar soni, teglar, kunlik jadval va dars hisoblari.
 */
import { query } from '#src/db/pool.js';
import { lessonDates } from '#src/modules/billing/billing.js';
import { pick } from '#src/utils/i18n.js';
import { todayIso } from '#src/utils/request.js';

const DAY_SHORT = {
  1: { uz: 'Du', ru: 'Пн', en: 'Mon' },
  2: { uz: 'Se', ru: 'Вт', en: 'Tue' },
  3: { uz: 'Chor', ru: 'Ср', en: 'Wed' },
  4: { uz: 'Pa', ru: 'Чт', en: 'Thu' },
  5: { uz: 'Ju', ru: 'Пт', en: 'Fri' },
  6: { uz: 'Sha', ru: 'Сб', en: 'Sat' },
  7: { uz: 'Ya', ru: 'Вс', en: 'Sun' },
};

export const dayShort = (lang, day) => pick(lang, DAY_SHORT[day] ?? { uz: String(day) });

const GROUP_SQL = `
  SELECT g.*, b.name AS branch_name,
         c.name AS course_name, c.price AS course_price,
         c.lesson_duration AS course_lesson_duration, c.course_duration AS course_course_duration,
         t.full_name AS teacher_name, st.full_name AS second_teacher_name,
         r.name AS room_name, r.capacity AS room_capacity,
         to_char(g.start_time, 'HH24:MI') AS start_time_text,
         to_char(g.end_time, 'HH24:MI') AS end_time_text,
         NULLIF(concat_ws(' ', cu.first_name, cu.last_name), '') AS created_by_name,
         cnt.students_count, cnt.active_students_count, cnt.trial_students_count,
         cnt.frozen_students_count, cnt.debtor_students_count, cnt.left_students_count,
         cnt.transferred_students_count,
         COALESCE(tg.tags, '[]'::json) AS tags,
         COALESCE(ds.day_schedules, '[]'::json) AS day_schedules
    FROM groups g
    JOIN branches b ON b.id = g.branch_id
    LEFT JOIN courses c ON c.id = g.course_id
    LEFT JOIN teachers t ON t.id = g.teacher_id
    LEFT JOIN teachers st ON st.id = g.second_teacher_id
    LEFT JOIN rooms r ON r.id = g.room_id
    LEFT JOIN users cu ON cu.id = g.created_by
    LEFT JOIN LATERAL (
      SELECT count(*) FILTER (WHERE m.status IN ('trial', 'studying', 'frozen'))::int AS students_count,
             count(*) FILTER (WHERE m.status = 'studying')::int AS active_students_count,
             count(*) FILTER (WHERE m.status = 'trial')::int AS trial_students_count,
             count(*) FILTER (WHERE m.status = 'frozen'
                               OR (m.status = 'left' AND m.exit_reason_key = 'frozen'))::int
               AS frozen_students_count,
             count(*) FILTER (WHERE m.status = 'left' AND m.exit_reason_key IS DISTINCT FROM 'frozen')::int
               AS left_students_count,
             count(*) FILTER (WHERE m.status = 'transferred')::int AS transferred_students_count,
             count(*) FILTER (WHERE m.status IN ('trial', 'studying', 'frozen') AND (
               SELECT COALESCE(sum(CASE WHEN tx.kind IN ('payment', 'transfer_in') THEN tx.amount
                                        ELSE -tx.amount END), 0)
                 FROM transactions tx
                WHERE tx.student_id = m.student_id AND tx.group_id = g.id AND tx.deleted_at IS NULL
             ) < 0)::int AS debtor_students_count
        FROM group_students m JOIN students s ON s.id = m.student_id AND NOT s.is_archived
       WHERE m.group_id = g.id
    ) cnt ON true
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object('id', tt.id, 'name', tt.name, 'color', tt.color)
                      ORDER BY tt.name) AS tags
        FROM group_tags gt JOIN tags tt ON tt.id = gt.tag_id WHERE gt.group_id = g.id
    ) tg ON true
    LEFT JOIN LATERAL (
      SELECT json_agg(json_build_object('day', d.day, 'start_time', to_char(d.start_time, 'HH24:MI'),
                                        'room', d.room_id, 'room_name', dr.name) ORDER BY d.day)
               AS day_schedules
        FROM group_day_schedules d LEFT JOIN rooms dr ON dr.id = d.room_id WHERE d.group_id = g.id
    ) ds ON true`;

/** Guruhlar: filial, holat va id bo'yicha */
export function loadGroups(organizationId, { branchId = null, ids = null } = {}) {
  return query(
    `${GROUP_SQL}
      WHERE g.organization_id = $1 AND ($2::uuid IS NULL OR g.branch_id = $2)
        AND ($3::uuid[] IS NULL OR g.id = ANY($3))
      ORDER BY g.sort, g.created_at DESC`,
    [organizationId, branchId, ids],
  );
}

export async function findGroup(organizationId, id) {
  const [row] = await loadGroups(organizationId, { ids: [id] });
  return row ?? null;
}

const lessonDuration = (g) => g.custom_lesson_duration ?? g.course_lesson_duration ?? 120;
const courseMonths = (g) => g.custom_course_duration ?? g.course_course_duration ?? null;

function addMonthsIso(iso, months) {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, m - 1 + months, d - 1);
  return todayIso(date);
}

/** Guruh darslari ro'yxati: [start_date, start_date + kurs davomiyligi] oralig'ida */
export function groupLessonDates(g, from, to) {
  return lessonDates(
    {
      days: g.days,
      group_start_date: g.start_date,
      group_end_date:
        g.end_date ??
        (g.start_date && courseMonths(g) ? addMonthsIso(g.start_date, courseMonths(g)) : null),
    },
    from,
    to,
  );
}

/** Jami va o'tilgan darslar soni (prod number_of_total_lessons, current_lesson_number) */
function lessonCounters(g) {
  if (!g.start_date || !g.days?.length) return { total: 0, current: 0 };
  const months = courseMonths(g);
  const end = g.end_date ?? (months ? addMonthsIso(g.start_date, months) : null);
  const today = todayIso();
  const total = end ? groupLessonDates(g, g.start_date, end).length : 0;
  const current = groupLessonDates(g, g.start_date, end && end < today ? end : today).length;
  return { total, current };
}

/** API javobi (prod nomlari) */
export function serializeGroup(g, lang = 'uz') {
  const counters = lessonCounters(g);
  const price = g.custom_price ?? g.course_price ?? g.price ?? 0;
  return {
    id: g.id,
    name: g.name,
    status: g.status,
    branch: g.branch_id,
    branch_name: g.branch_name,
    course: g.course_id,
    course_name: g.course_name,
    course_price: g.course_price ?? null,
    teacher: g.teacher_id,
    teacher_name: g.teacher_name,
    teacher_photo: null,
    second_teacher: g.second_teacher_id,
    second_teacher_name: g.second_teacher_name,
    room: g.room_id,
    room_name: g.room_name,
    room_capacity: g.room_capacity ?? null,
    days: g.days ?? [],
    days_display: (g.days ?? []).map((day) => dayShort(lang, day)),
    start_time: g.start_time_text,
    end_time: g.end_time_text,
    start_date: g.start_date,
    end_date: g.end_date,
    price,
    custom_price: g.custom_price,
    custom_capacity: g.custom_capacity,
    custom_course_duration: g.custom_course_duration,
    custom_lesson_duration: g.custom_lesson_duration,
    lesson_duration: lessonDuration(g),
    course_duration: courseMonths(g),
    capacity: g.custom_capacity ?? g.room_capacity ?? null,
    tags: g.tags ?? [],
    day_schedules: g.day_schedules ?? [],
    students_count: g.students_count ?? 0,
    active_students_count: g.active_students_count ?? 0,
    trial_students_count: g.trial_students_count ?? 0,
    frozen_students_count: g.frozen_students_count ?? 0,
    debtor_students_count: g.debtor_students_count ?? 0,
    statistics: {
      students_count: g.students_count ?? 0,
      active_students_count: g.active_students_count ?? 0,
      inactive_students_count: g.trial_students_count ?? 0,
      frozen_students_count: g.frozen_students_count ?? 0,
      debtors_students_count: g.debtor_students_count ?? 0,
      left_students_count: g.left_students_count ?? 0,
      transferred_students_count: g.transferred_students_count ?? 0,
    },
    number_of_total_lessons: counters.total,
    current_lesson_number: counters.current,
    created_at: g.created_at,
    created_by_name: g.created_by_name ?? null,
    finished_at: g.finished_at,
    archived_at: g.archived_at,
  };
}

/** Guruh vaqti tugashi: boshlanish + dars davomiyligi */
export function endTimeOf(startTime, minutes) {
  if (!startTime) return null;
  const [h, m] = startTime.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 60) % 24)}:${pad(total % 60)}`;
}
