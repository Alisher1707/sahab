/**
 * Xodimlar davomati dvigateli: kim, qachon kutiladi va amalda qanday keldi.
 *
 * Odamlar: ustozlar (`t.<id>`, darslari bo'yicha) va xodimlar (`u.<id>`, markaz yoki o'z jadvali).
 * Kun holati (prod `status`): waiting | not_yet | present | late | left | no_out | absent |
 * excused | off | extra | future.
 */
import { query, queryOne } from '#src/db/pool.js';
import { lessonDates } from '#src/modules/billing/billing.js';
import { applyChanges, loadChanges } from '#src/modules/attendance/lessonChanges.js';

export const ROLE_KIND = {
  founder: 'leadership',
  ceo: 'leadership',
  director: 'leadership',
  admin: 'branch',
  administrator: 'branch',
  sales: 'sales',
  operator: 'sales',
  manager: 'sales',
};

const pad = (n) => String(n).padStart(2, '0');
export const isoDate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const todayIso = () => isoDate(new Date());
export const isoWeekday = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1;
};
/** "HH:MM[:SS]" → daqiqa */
export const toMinutes = (time) => {
  if (!time) return null;
  const [h, m] = String(time).split(':').map(Number);
  return h * 60 + m;
};
export const fromMinutes = (minutes) =>
  minutes === null || minutes === undefined
    ? null
    : `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
/** Vaqt belgisi → shu kun ichidagi daqiqa (server vaqt zonasi — Toshkent) */
const minutesOfDay = (timestamp) => {
  const date = new Date(timestamp);
  return date.getHours() * 60 + date.getMinutes();
};
export function datesBetween(from, to) {
  const result = [];
  const [y, m, d] = from.split('-').map(Number);
  for (let date = new Date(y, m - 1, d); isoDate(date) <= to; date.setDate(date.getDate() + 1)) {
    result.push(isoDate(date));
  }
  return result;
}

/** Tashkilot sozlamalari (yo'q bo'lsa — standart qiymatlar bilan yaratiladi) */
export async function loadSettings(organizationId) {
  await query(`INSERT INTO dv_settings (organization_id) VALUES ($1) ON CONFLICT DO NOTHING`, [
    organizationId,
  ]);
  const row = await queryOne(
    `SELECT s.*, o.work_start, o.work_end FROM dv_settings s
       JOIN organizations o ON o.id = s.organization_id WHERE s.organization_id = $1`,
    [organizationId],
  );
  return {
    ...row,
    center_start: row.center_start ?? row.work_start,
    center_end: row.center_end ?? row.work_end,
  };
}

/** Davomatdagi odamlar: ustozlar va faol xodimlar (ixtiyoriy filtr: kind, branch) */
export async function loadPeople(organizationId, { kind = null, branchId = null } = {}) {
  const [teachers, users, branches, work] = await Promise.all([
    query(
      `SELECT t.id, t.full_name, t.phone_number, t.branch_id FROM teachers t
        WHERE t.organization_id = $1 ORDER BY t.full_name`,
      [organizationId],
    ),
    query(
      `SELECT u.id, NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS full_name, u.phone_number,
              u.role, u.current_branch
         FROM users u WHERE u.organization_id = $1 AND u.is_active
          -- Asoschi va CEO hech qachon belgilamaydi (prod qoidasi)
          AND u.role NOT IN ('founder', 'ceo')
        ORDER BY u.first_name`,
      [organizationId],
    ),
    query(`SELECT id, name FROM branches WHERE organization_id = $1 ORDER BY sort, created_at`, [
      organizationId,
    ]),
    query(`SELECT * FROM dv_work WHERE organization_id = $1`, [organizationId]),
  ]);
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const workOf = new Map(work.map((w) => [w.person_key, w]));
  const people = [
    ...teachers.map((t) => ({
      user_id: `t.${t.id}`,
      teacher_id: t.id,
      kind: 'teacher',
      group: 'teacher',
      name: t.full_name,
      phone: t.phone_number,
      role: 'teacher',
      branch_id: t.branch_id,
      branch: branchName.get(t.branch_id) ?? null,
      work: workOf.get(`t.${t.id}`) ?? null,
    })),
    ...users.map((u) => {
      const branch = branches.find((b) => b.id === u.current_branch) ?? branches[0];
      return {
        user_id: `u.${u.id}`,
        staff_id: u.id,
        kind: 'staff',
        group: ROLE_KIND[u.role] ?? 'branch',
        name: u.full_name || u.phone_number,
        phone: u.phone_number,
        role: u.role,
        branch_id: branch?.id ?? null,
        branch: branch?.name ?? null,
        work: workOf.get(`u.${u.id}`) ?? null,
      };
    }),
  ];
  return {
    branches,
    people: people.filter(
      (p) => (!kind || p.group === kind) && (!branchId || p.branch_id === branchId),
    ),
  };
}

/** Ish usuli: ustozlar — darslar bo'yicha, xodimlar — jadval bo'yicha (sozlanmagan bo'lsa) */
export const modeOf = (person) =>
  person.work?.mode ?? (person.kind === 'teacher' ? 'lessons' : 'schedule');

/**
 * [from, to] oralig'i uchun kontekst: ustozlar darslari, belgilar, dam kunlari, ish vaqti o'zgarishlari
 */
export async function loadContext(organizationId, people, from, to) {
  const settings = await loadSettings(organizationId);
  const keys = people.map((p) => p.user_id);
  const teacherIds = people.filter((p) => p.teacher_id).map((p) => p.teacher_id);
  const [groups, substitutions, punches, dayOffs, shifts] = await Promise.all([
    teacherIds.length
      ? query(
          `SELECT g.id, g.name, g.days, g.start_date, g.end_date, g.start_time, g.end_time, g.teacher_id,
                  (SELECT count(*) FROM group_students m WHERE m.group_id = g.id
                     AND m.status IN ('trial', 'studying'))::int AS students
             FROM groups g
            WHERE g.organization_id = $1 AND g.status IN ('active', 'frozen')
              AND g.teacher_id = ANY($2::uuid[])`,
          [organizationId, teacherIds],
        )
      : [],
    teacherIds.length
      ? query(
          `SELECT s.group_id, s.date, s.teacher_id, g.teacher_id AS original FROM substitutions s
             JOIN groups g ON g.id = s.group_id
            WHERE g.organization_id = $1 AND s.date BETWEEN $2 AND $3`,
          [organizationId, from, to],
        )
      : [],
    query(
      `SELECT p.*, NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS created_by_name
         FROM dv_punches p LEFT JOIN users u ON u.id = p.created_by
        WHERE p.organization_id = $1 AND p.date BETWEEN $2 AND $3 AND p.person_key = ANY($4::text[])
          AND p.review <> 'rejected'
        ORDER BY p.at`,
      [organizationId, from, to, keys],
    ),
    query(`SELECT * FROM dv_day_offs WHERE organization_id = $1 AND date BETWEEN $2 AND $3`, [
      organizationId,
      from,
      to,
    ]),
    query(
      `SELECT * FROM dv_shifts WHERE organization_id = $1 AND date BETWEEN $2 AND $3
          AND status = 'approved'`,
      [organizationId, from, to],
    ),
  ]);

  // Ustoz darslari: sana → [{ start, end, group }]
  const lessons = new Map();
  for (const group of groups) {
    if (!settings.teacher_empty_groups && group.students === 0) continue;
    const changes = await loadChanges(group.id, from, to);
    const dates = applyChanges(
      lessonDates(
        { days: group.days, group_start_date: group.start_date, group_end_date: group.end_date },
        from,
        to,
      ),
      changes,
      from,
      to,
    );
    for (const date of dates) {
      if (changes.canceled.has(date)) continue;
      const substitute = substitutions.find((s) => s.group_id === group.id && s.date === date);
      const teacherId = substitute ? substitute.teacher_id : group.teacher_id;
      const key = `t.${teacherId}:${date}`;
      const list = lessons.get(key) ?? [];
      list.push({
        start: toMinutes(group.start_time),
        end: toMinutes(group.end_time),
        group: group.name,
      });
      lessons.set(key, list);
    }
  }
  const punchesOf = new Map();
  for (const punch of punches) {
    const key = `${punch.person_key}:${punch.date}`;
    punchesOf.set(key, [...(punchesOf.get(key) ?? []), punch]);
  }
  return {
    settings,
    lessons,
    punchesOf,
    dayOffs: new Map(dayOffs.map((d) => [`${d.person_key}:${d.date}`, d])),
    swaps: new Map(
      dayOffs.filter((d) => d.swap_date).map((d) => [`${d.person_key}:${d.swap_date}`, d]),
    ),
    shifts: new Map(shifts.map((s) => [`${s.person_key}:${s.date}`, s])),
  };
}

/** Kutilgan ish vaqti: { expected, start, end, blocks, reason, mode } */
export function expectationFor(person, date, ctx) {
  const mode = modeOf(person);
  const key = `${person.user_id}:${date}`;
  const settings = ctx.settings;
  const dayOff = ctx.dayOffs.get(key);
  if (dayOff) return { expected: false, reason: 'request', mode };
  if (mode === 'lessons') {
    const list = (ctx.lessons.get(key) ?? []).filter((lesson) => lesson.start !== null);
    if (!list.length) return { expected: false, reason: 'noLessons', mode };
    list.sort((a, b) => a.start - b.start);
    // Uzun tanaffusdan keyingi dars — alohida blok (qayta "Keldim")
    const blocks = [];
    for (const lesson of list) {
      const last = blocks.at(-1);
      if (last && lesson.start - last.end <= settings.teacher_gap)
        last.end = Math.max(last.end, lesson.end ?? lesson.start);
      else blocks.push({ start: lesson.start, end: lesson.end ?? lesson.start });
    }
    const shift = ctx.shifts.get(key);
    const start = shift ? toMinutes(shift.new_start) : blocks[0].start - settings.teacher_before;
    return {
      expected: true,
      mode,
      start,
      end: blocks.at(-1).end,
      blocks: blocks.map((block) => ({
        start: fromMinutes(block.start),
        end: fromMinutes(block.end),
      })),
      lessons: list.length,
      out_required: settings.teacher_out_required,
    };
  }
  const own = person.work?.own_schedule;
  const days = own ? person.work.days : settings.center_days;
  const swapped = ctx.swaps.get(key);
  if (!days.map(Number).includes(isoWeekday(date)) && !swapped)
    return { expected: false, reason: 'rest', mode };
  const shift = ctx.shifts.get(key);
  const start = shift
    ? toMinutes(shift.new_start)
    : toMinutes(own ? person.work.start_time : settings.center_start);
  const end = shift?.new_end
    ? toMinutes(shift.new_end)
    : toMinutes(own ? person.work.end_time : settings.center_end);
  return {
    expected: true,
    mode,
    start: mode === 'schedule' ? start : null,
    end: mode === 'schedule' ? end : null,
    hours: mode === 'hours' ? Number(person.work?.hours_norm ?? 8) : null,
    out_required: true,
  };
}

/** Kun holati: kutilgan vaqt + amaldagi belgilar */
export function dayStatus(person, date, ctx, now = new Date()) {
  const today = isoDate(now);
  const exp = expectationFor(person, date, ctx);
  const punches = ctx.punchesOf.get(`${person.user_id}:${date}`) ?? [];
  const ins = punches.filter((p) => p.kind === 'in');
  const outs = punches.filter((p) => p.kind === 'out');
  const first = ins[0] ?? null;
  const last = outs.at(-1) ?? null;
  const arrival = first ? minutesOfDay(first.at) : null;
  const leave = last ? minutesOfDay(last.at) : null;
  const suspicious = punches.some((p) => p.trust === 'suspicious' && p.review === 'none');
  const manual = punches.some((p) => p.source === 'manual');
  const worked = arrival !== null && leave !== null && leave > arrival ? leave - arrival : 0;
  const base = {
    date,
    expected: exp,
    in: first,
    out: last,
    arrival,
    leave,
    late: 0,
    early: 0,
    worked,
    suspicious,
    manual,
    punches,
  };
  if (date > today) return { ...base, status: exp.expected ? 'future' : 'off' };
  if (!exp.expected) return { ...base, status: first ? 'extra' : 'off' };
  if (!first) {
    if (date < today) return { ...base, status: 'absent' };
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    if (exp.start !== null && nowMinutes < exp.start) return { ...base, status: 'waiting' };
    return { ...base, status: 'not_yet' };
  }
  let late = 0;
  if (exp.start !== null && exp.mode !== 'free' && exp.mode !== 'hours') {
    const diff = arrival - exp.start;
    late = diff > ctx.settings.late_grace ? diff : 0;
  }
  const early = last && exp.end !== null && leave < exp.end ? exp.end - leave : 0;
  let status = late ? 'late' : 'present';
  if (last) status = 'left';
  else if (date < today && exp.out_required) status = 'no_out';
  return {
    ...base,
    status,
    late,
    early: exp.mode === 'schedule' || exp.mode === 'lessons' ? early : 0,
  };
}
