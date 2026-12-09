/**
 * HR → Davomat API (prod `/davomat/...`): bugun, jurnal, hisobot, uzrli kechikishlar, tekshiruv,
 * ish vaqti, sozlamalar (qoidalar, ish joylari, Telegram bot), qo'lda belgilash, dam kunlari.
 */
import ExcelJS from 'exceljs';
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid, onlySent } from '#src/utils/request.js';

import {
  datesBetween,
  dayStatus,
  expectationFor,
  fromMinutes,
  isoDate,
  loadContext,
  loadPeople,
  loadSettings,
  modeOf,
  todayIso,
} from './davomat.engine.js';

export const davomatRouter = Router();
davomatRouter.use(requireAuth);

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;
const KINDS = ['teacher', 'leadership', 'sales', 'branch'];

const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  deleted: { uz: "O'chirildi", ru: 'Удалено', en: 'Deleted' },
  marked: { uz: 'Belgi saqlandi', ru: 'Отметка сохранена', en: 'Mark saved' },
  noPerson: { uz: 'Xodim topilmadi', ru: 'Сотрудник не найден', en: 'Employee not found' },
  future: {
    uz: "Kelajak vaqtga belgi qo'yib bo'lmaydi",
    ru: 'Нельзя отметить будущее время',
    en: 'Cannot mark a future time',
  },
  badToken: {
    uz: "Bot tokeni noto'g'ri — BotFather bergan tokenni to'liq nusxalang",
    ru: 'Неверный токен бота — скопируйте токен BotFather полностью',
    en: 'Invalid bot token — copy the full BotFather token',
  },
  noDays: {
    uz: 'Kamida bitta ish kunini tanlang',
    ru: 'Выберите хотя бы один рабочий день',
    en: 'Choose at least one work day',
  },
};

const filterOf = (req) => ({
  kind: KINDS.includes(req.query.kind) ? req.query.kind : null,
  branchId: isUuid(req.query.branch_id) ? req.query.branch_id : null,
});

/** Odamning qisqa ko'rinishi (prod `person`) */
const personView = (p) => ({
  user_id: p.user_id,
  name: p.name,
  phone: p.phone,
  role: p.role,
  kind: p.kind,
  group: p.group,
  teacher_id: p.teacher_id ?? null,
  staff_id: p.staff_id ?? null,
  branch: p.branch,
});

const punchView = (punch) =>
  punch
    ? {
        id: punch.id,
        at: punch.at,
        source: punch.source,
        note: punch.note,
        trust: punch.trust,
        by: punch.created_by_name ?? null,
      }
    : null;

/** Jurnal katagi (prod qisqa kalitlar): s — holat, l — kechikish, e — erta ketish, o — ketgan, x — shubhali */
const cellOf = (day) => ({
  s: day.status,
  l: day.late,
  e: day.early,
  o: Boolean(day.out),
  x: day.suspicious,
  m: day.manual,
  r: day.status === 'off' ? day.expected.reason : null,
  in: day.in ? fromMinutes(day.arrival) : null,
  out: day.out ? fromMinutes(day.leave) : null,
});

/** GET /davomat/status/ — bot, filiallar, ruxsatlar, tekshiruv navbati */
davomatRouter.get('/status/', async (req, res) => {
  const org = req.user.organizationId;
  const [settings, { branches }, review] = await Promise.all([
    loadSettings(org),
    loadPeople(org),
    queryOne(
      `SELECT count(*)::int AS n FROM dv_punches
        WHERE organization_id = $1 AND trust = 'suspicious' AND review = 'none'`,
      [org],
    ),
  ]);
  res.json({
    data: {
      bot: { connected: Boolean(settings.bot_token), username: settings.bot_username },
      branches,
      review_count: review.n,
      can: { manual: true, settings: true, work: true, review: true, bot: true, shift_grant: true },
    },
  });
});

/** GET /davomat/people/ — qo'lda belgilash uchun ro'yxat */
davomatRouter.get('/people/', async (req, res) => {
  const { people } = await loadPeople(req.user.organizationId);
  res.json({ data: people.map(personView) });
});

/* ---------- Bugun ---------- */

davomatRouter.get('/today/', async (req, res) => {
  const org = req.user.organizationId;
  const { people } = await loadPeople(org, filterOf(req));
  const date = todayIso();
  const ctx = await loadContext(org, people, date, date);
  const rows = people
    .map((person) => ({ person, day: dayStatus(person, date, ctx) }))
    .filter(({ day }) => day.expected.expected || day.in)
    .map(({ person, day }) => ({
      person: personView(person),
      branch: person.branch,
      summary: {
        status: day.status,
        late_minutes: day.late,
        early_minutes: day.early,
        mode: day.expected.mode,
        expected_start: fromMinutes(day.expected.start ?? null),
        expected_end: fromMinutes(day.expected.end ?? null),
        hours: day.expected.hours ?? null,
        blocks: day.expected.blocks ?? [],
        lessons: day.expected.lessons ?? 0,
        out_required: day.expected.out_required ?? true,
      },
      in: punchView(day.in),
      out: punchView(day.out),
      trust: { trust: day.suspicious ? 'suspicious' : 'trusted', manual: day.manual },
      note:
        day.punches
          .map((p) => p.note)
          .filter(Boolean)
          .at(-1) ?? '',
    }));
  const count = (test) => rows.filter(test).length;
  const arrivals = rows.map((r) => r.in?.at).filter(Boolean);
  const avg = arrivals.length
    ? Math.round(
        arrivals.reduce(
          (sum, at) => sum + new Date(at).getHours() * 60 + new Date(at).getMinutes(),
          0,
        ) / arrivals.length,
      )
    : null;
  res.json({
    data: {
      date,
      expected_count: count((r) => r.summary.status !== 'extra'),
      cards: {
        in_work: count((r) => ['present', 'late', 'extra'].includes(r.summary.status)),
        late: count((r) => r.summary.late_minutes > 0),
        late_minutes: rows.reduce((sum, r) => sum + r.summary.late_minutes, 0),
        not_yet: count((r) => r.summary.status === 'not_yet'),
        absent: count((r) => r.summary.status === 'absent'),
        excused: count((r) => r.summary.status === 'excused'),
        suspicious: count((r) => r.trust.trust === 'suspicious'),
        avg_arrival: fromMinutes(avg),
      },
      rows,
    },
  });
});

/* ---------- Jurnal ---------- */

async function journal(req, onlyKey = null) {
  const org = req.user.organizationId;
  const month = /^\d{4}-\d{2}$/.test(req.query.month ?? '')
    ? req.query.month
    : todayIso().slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const from = `${month}-01`;
  const to = isoDate(new Date(y, m, 0));
  const { people: all } = await loadPeople(org, onlyKey ? {} : filterOf(req));
  const people = onlyKey ? all.filter((p) => p.user_id === onlyKey) : all;
  const ctx = await loadContext(org, people, from, to);
  const dates = datesBetween(from, to);
  const rows = people.map((person) => {
    const days = {};
    const totals = { came: 0, late: 0, late_minutes: 0, early: 0, worked: 0, absent: 0 };
    for (const date of dates) {
      const day = dayStatus(person, date, ctx);
      days[date] = cellOf(day);
      if (day.in) totals.came += 1;
      if (day.late) {
        totals.late += 1;
        totals.late_minutes += day.late;
      }
      if (day.early) totals.early += 1;
      if (day.status === 'absent') totals.absent += 1;
      totals.worked += day.worked;
    }
    return { person: personView(person), branch: person.branch, days, totals };
  });
  return { month, dates, rows };
}

davomatRouter.get('/journal/', async (req, res) => {
  const data = await journal(req);
  if (req.query.export !== 'xlsx') return res.json({ data });
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(data.month);
  sheet.addRow([
    '',
    ...data.dates.map((d) => d.slice(8, 10)),
    'Keldi',
    'Kechikish',
    'Ishlagan (soat)',
  ]).font = {
    bold: true,
  };
  for (const row of data.rows) {
    sheet.addRow([
      row.person.name,
      ...data.dates.map((date) => {
        const cell = row.days[date];
        if (cell.s === 'absent') return '×';
        if (cell.s === 'off') return '';
        return cell.in ? `${cell.in}${cell.out ? `-${cell.out}` : ''}` : '';
      }),
      row.totals.came,
      row.totals.late,
      Math.round((row.totals.worked / 60) * 10) / 10,
    ]);
  }
  sheet.getColumn(1).width = 26;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader('Content-Disposition', `attachment; filename="davomat-jurnal-${data.month}.xlsx"`);
  await book.xlsx.write(res);
  return res.end();
});

/** GET /davomat/people/:id/month/?month — bitta odamning oylik davomati (ustoz / xodim profili) */
davomatRouter.get('/people/:id/month/', async (req, res) => {
  const data = await journal(req, String(req.params.id));
  if (!data.rows.length) throw notFound();
  res.json({ data: { month: data.month, dates: data.dates, ...data.rows[0] } });
});

/* ---------- Hisobot ---------- */

function aggregate(days) {
  const expected = days.filter((d) => !['off', 'future', 'waiting'].includes(d.status));
  const came = expected.filter((d) => d.in);
  const late = expected.filter((d) => d.late > 0);
  const arrivals = came.map((d) => d.arrival).filter((v) => v !== null);
  return {
    expected: expected.length,
    came: came.length,
    rate: expected.length ? Math.round((came.length / expected.length) * 1000) / 10 : null,
    late_count: late.length,
    late_minutes: late.reduce((sum, d) => sum + d.late, 0),
    avg_arrival: arrivals.length
      ? fromMinutes(Math.round(arrivals.reduce((a, b) => a + b, 0) / arrivals.length))
      : null,
    early: expected.filter((d) => d.early > 0).length,
    worked_hours: Math.round((days.reduce((sum, d) => sum + d.worked, 0) / 60) * 10) / 10,
    absent: expected.filter((d) => d.status === 'absent').length,
    no_out: expected.filter((d) => d.status === 'no_out').length,
    suspicious: days.filter((d) => d.suspicious).length,
    corrected: days.filter((d) => d.manual).length,
  };
}

async function report(req) {
  const org = req.user.organizationId;
  const today = todayIso();
  const from = ISO.test(req.query.date_from ?? '') ? req.query.date_from : `${today.slice(0, 8)}01`;
  let to = ISO.test(req.query.date_to ?? '') ? req.query.date_to : today;
  if (to > today) to = today;
  const groupBy = ['branch', 'staff', 'role'].includes(req.query.group_by)
    ? req.query.group_by
    : 'branch';
  const { people } = await loadPeople(org, filterOf(req));
  const ctx = await loadContext(org, people, from, to);
  const dates = from <= to ? datesBetween(from, to) : [];
  const all = [];
  const byPerson = people.map((person) => {
    const days = dates.map((date) => dayStatus(person, date, ctx));
    all.push(...days.map((day) => ({ ...day, person })));
    return { person, days };
  });
  const keyOf = (person) =>
    groupBy === 'staff'
      ? person.user_id
      : groupBy === 'role'
        ? person.group
        : (person.branch ?? '—');
  const labelOf = (person) =>
    groupBy === 'staff' ? person.name : groupBy === 'role' ? person.group : (person.branch ?? '—');
  const groups = new Map();
  for (const { person, days } of byPerson) {
    const key = keyOf(person);
    const row = groups.get(key) ?? { key, label: labelOf(person), people: 0, days: [] };
    row.people += 1;
    row.days.push(...days);
    groups.set(key, row);
  }
  const rows = [...groups.values()].map(({ days, ...row }) => ({ ...row, ...aggregate(days) }));
  const persons = byPerson
    .map(({ person, days }) => ({ person: personView(person), ...aggregate(days) }))
    .filter((row) => row.expected > 0);
  // Kechikishlar kunlar bo'yicha va hafta kuni × soat
  const lateByDay = dates.map((date) => ({
    date,
    count: all.filter((d) => d.date === date && d.late > 0).length,
  }));
  const heat = {};
  for (const day of all.filter((d) => d.late > 0 && d.expected.start !== null)) {
    const weekday = ((new Date(`${day.date}T00:00:00`).getDay() + 6) % 7) + 1;
    const hour = Math.floor(day.expected.start / 60);
    const key = `${weekday}:${hour}`;
    heat[key] = (heat[key] ?? 0) + 1;
  }
  return {
    period: { date_from: from, date_to: to },
    group_by: groupBy,
    summary: aggregate(all),
    rows,
    late_by_day: lateByDay,
    heatmap: Object.entries(heat).map(([key, count]) => {
      const [weekday, hour] = key.split(':').map(Number);
      return { weekday, hour, count };
    }),
    best: [...persons]
      .sort((a, b) => a.late_count - b.late_count || (b.rate ?? 0) - (a.rate ?? 0))
      .slice(0, 5),
    worst: [...persons]
      .filter((row) => row.late_count > 0)
      .sort((a, b) => b.late_count - a.late_count || b.late_minutes - a.late_minutes)
      .slice(0, 5),
  };
}

davomatRouter.get('/report/', async (req, res) => {
  const data = await report(req);
  if (req.query.export !== 'xlsx') return res.json({ data });
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Davomat');
  sheet.addRow([`${data.period.date_from} — ${data.period.date_to}`]);
  sheet.addRow([
    'Nomi',
    'Odam',
    'Davomat %',
    'Kechikish',
    "O'rtacha kelish",
    'Shubhali',
    'Ishlagan soat',
  ]).font = { bold: true };
  data.rows.forEach((row) =>
    sheet.addRow([
      row.label,
      row.people,
      row.rate,
      row.late_count,
      row.avg_arrival,
      row.suspicious,
      row.worked_hours,
    ]),
  );
  sheet.getColumn(1).width = 26;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="davomat-hisobot-${data.period.date_from}-${data.period.date_to}.xlsx"`,
  );
  await book.xlsx.write(res);
  return res.end();
});

/* ---------- Qo'lda belgilash ---------- */

async function findPerson(req, key) {
  const { people } = await loadPeople(req.user.organizationId);
  const person = people.find((p) => p.user_id === key);
  if (!person) throw notFound('person_not_found', { message: pick(req.lang, MSG.noPerson) });
  return person;
}

const manualSchema = z.object({
  user_id: z.string().min(3),
  kind: z.enum(['in', 'out']),
  date: z.string().regex(ISO).optional(),
  time: z.string().regex(TIME),
  note: z.string().trim().max(300).default(''),
});

davomatRouter.post('/manual/', async (req, res) => {
  const body = manualSchema.parse(req.body);
  const person = await findPerson(req, body.user_id);
  const date = body.date ?? todayIso();
  const [h, m] = body.time.split(':').map(Number);
  const [y, mo, d] = date.split('-').map(Number);
  const at = new Date(y, mo - 1, d, h, m);
  if (at > new Date()) throw badRequest('future', { message: pick(req.lang, MSG.future) });
  await query(
    `INSERT INTO dv_punches (organization_id, person_key, branch_id, date, kind, at, source, note, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, 'manual', $7, $8)`,
    [
      req.user.organizationId,
      person.user_id,
      person.branch_id,
      date,
      body.kind,
      at,
      body.note,
      req.user.id,
    ],
  );
  res.status(201).json({ message: pick(req.lang, MSG.marked) });
});

/* ---------- Tekshiruv ---------- */

davomatRouter.get('/review/', async (req, res) => {
  const org = req.user.organizationId;
  const { people } = await loadPeople(org);
  const rows = await query(
    `SELECT * FROM dv_punches WHERE organization_id = $1 AND trust = 'suspicious' AND review = 'none'
      ORDER BY at DESC`,
    [org],
  );
  const nameOf = new Map(people.map((p) => [p.user_id, personView(p)]));
  res.json({
    data: rows.map((row) => ({
      id: row.id,
      type: 'punch',
      person: nameOf.get(row.person_key) ?? null,
      kind: row.kind,
      at: row.at,
      date: row.date,
      source: row.source,
      note: row.note,
    })),
  });
});

davomatRouter.get('/punches/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(`SELECT * FROM dv_punches WHERE id = $1 AND organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  if (!row) throw notFound();
  res.json({ data: row });
});

davomatRouter.post('/punches/:id/decide/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const body = z
    .object({ action: z.enum(['approve', 'reject']), note: z.string().trim().max(300).default('') })
    .parse(req.body);
  const row = await queryOne(
    `UPDATE dv_punches SET review = $3, note = CASE WHEN $4 = '' THEN note ELSE $4 END
      WHERE id = $1 AND organization_id = $2 RETURNING id`,
    [
      req.params.id,
      req.user.organizationId,
      body.action === 'approve' ? 'approved' : 'rejected',
      body.note,
    ],
  );
  if (!row) throw notFound();
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- Ish vaqti ---------- */

const hhmm = (time) => (time ? String(time).slice(0, 5) : null);

const workView = (person, settings) => {
  const work = person.work;
  const own = Boolean(work?.own_schedule);
  return {
    person: personView(person),
    branch: person.branch,
    mode: modeOf(person),
    own_schedule: own,
    days: (own ? work.days : settings.center_days).map(Number),
    start: hhmm(own ? work.start_time : settings.center_start),
    end: hhmm(own ? work.end_time : settings.center_end),
    hours_norm:
      work?.hours_norm === null || work?.hours_norm === undefined ? null : Number(work.hours_norm),
  };
};

const centerView = (settings) => ({
  days: settings.center_days.map(Number),
  start: hhmm(settings.center_start),
  end: hhmm(settings.center_end),
});

davomatRouter.get('/work/', async (req, res) => {
  const org = req.user.organizationId;
  const [settings, { people }] = await Promise.all([
    loadSettings(org),
    loadPeople(org, filterOf(req)),
  ]);
  res.json({
    data: {
      center: centerView(settings),
      teacher_before: settings.teacher_before,
      rows: people.map((person) => workView(person, settings)),
    },
  });
});

const centerSchema = z.object({
  center_days: z.array(z.number().int().min(1).max(7)).min(1),
  center_start: z.string().regex(TIME).optional(),
  center_end: z.string().regex(TIME).optional(),
});

davomatRouter.put('/work/', async (req, res) => {
  const body = centerSchema.parse(req.body);
  await loadSettings(req.user.organizationId);
  await query(
    `UPDATE dv_settings SET center_days = $2, center_start = coalesce($3::time, center_start),
       center_end = coalesce($4::time, center_end), updated_at = now() WHERE organization_id = $1`,
    [req.user.organizationId, body.center_days, body.center_start ?? null, body.center_end ?? null],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

davomatRouter.get('/people/:id/work/', async (req, res) => {
  const person = await findPerson(req, req.params.id);
  const settings = await loadSettings(req.user.organizationId);
  res.json({ data: workView(person, settings) });
});

const workSchema = z.object({
  mode: z.enum(['lessons', 'schedule', 'free', 'hours']),
  own_schedule: z.boolean().default(false),
  days: z.array(z.number().int().min(1).max(7)).default([]),
  start: z.string().regex(TIME).nullish(),
  end: z.string().regex(TIME).nullish(),
  hours_norm: z.coerce.number().min(1).max(24).nullish(),
});

davomatRouter.put('/people/:id/work/', async (req, res) => {
  const person = await findPerson(req, req.params.id);
  const body = workSchema.parse(req.body);
  if (body.own_schedule && !body.days.length)
    throw badRequest('no_days', { message: pick(req.lang, MSG.noDays) });
  await query(
    `INSERT INTO dv_work (organization_id, person_key, mode, own_schedule, days, start_time, end_time,
       hours_norm, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT (organization_id, person_key) DO UPDATE SET mode = $3, own_schedule = $4, days = $5,
       start_time = $6, end_time = $7, hours_norm = $8, updated_by = $9, updated_at = now()`,
    [
      req.user.organizationId,
      person.user_id,
      body.mode,
      body.own_schedule,
      body.days,
      body.start ?? null,
      body.end ?? null,
      body.hours_norm ?? null,
      req.user.id,
    ],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- Dam kunlari ---------- */

davomatRouter.get('/day-offs/', async (req, res) => {
  const rows = await query(
    `SELECT * FROM dv_day_offs WHERE organization_id = $1 AND ($2::text IS NULL OR person_key = $2)
      ORDER BY date DESC`,
    [req.user.organizationId, req.query.user_id ? String(req.query.user_id) : null],
  );
  res.json({ data: rows });
});

const dayOffSchema = z.object({
  user_id: z.string().min(3),
  date: z.string().regex(ISO),
  date_to: z.string().regex(ISO).nullish(),
  swap_date: z.string().regex(ISO).nullish(),
  note: z.string().trim().max(300).default(''),
});

davomatRouter.post('/day-offs/add/', async (req, res) => {
  const body = dayOffSchema.parse(req.body);
  const person = await findPerson(req, body.user_id);
  const dates =
    body.date_to && body.date_to > body.date ? datesBetween(body.date, body.date_to) : [body.date];
  for (const date of dates) {
    await query(
      `INSERT INTO dv_day_offs (organization_id, person_key, date, swap_date, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (organization_id, person_key, date) DO UPDATE SET swap_date = $4, note = $5`,
      [
        req.user.organizationId,
        person.user_id,
        date,
        dates.length === 1 ? (body.swap_date ?? null) : null,
        body.note,
        req.user.id,
      ],
    );
  }
  res.status(201).json({ message: pick(req.lang, MSG.saved) });
});

davomatRouter.delete('/day-offs/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  await query(`DELETE FROM dv_day_offs WHERE id = $1 AND organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/* ---------- Ish vaqti o'zgarishlari (uzrli kechikishlar) ---------- */

davomatRouter.get('/shifts/', async (req, res) => {
  const org = req.user.organizationId;
  const today = todayIso();
  const from = ISO.test(req.query.date_from ?? '') ? req.query.date_from : `${today.slice(0, 8)}01`;
  const to = ISO.test(req.query.date_to ?? '') ? req.query.date_to : today;
  const { people } = await loadPeople(org, filterOf(req));
  const byKey = new Map(people.map((p) => [p.user_id, p]));
  const rows = await query(
    `SELECT s.*, NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS granted_by_name
       FROM dv_shifts s LEFT JOIN users u ON u.id = s.granted_by
      WHERE s.organization_id = $1 AND s.date BETWEEN $2 AND $3
        AND ($4::boolean IS FALSE OR s.status = 'approved')
      ORDER BY s.date DESC`,
    [org, from, to, req.query.approved === 'true'],
  );
  const visible = rows.filter((row) => byKey.has(row.person_key));
  const ctx = await loadContext(
    org,
    [...new Set(visible.map((r) => byKey.get(r.person_key)))],
    from,
    to,
  );
  const items = visible.map((row) => {
    const person = byKey.get(row.person_key);
    const day = dayStatus(person, row.date, ctx);
    const oldStart = row.old_start ? String(row.old_start).slice(0, 5) : null;
    const wouldBe =
      day.arrival !== null && oldStart
        ? Math.max(
            0,
            day.arrival - (Number(oldStart.slice(0, 2)) * 60 + Number(oldStart.slice(3, 5))),
          )
        : 0;
    return {
      id: row.id,
      date: row.date,
      person: personView(person),
      old_start: oldStart,
      new_start: String(row.new_start).slice(0, 5),
      arrived: day.in ? fromMinutes(day.arrival) : null,
      would_be_late: wouldBe,
      reason: row.reason,
      status: row.status,
      granted_by: row.granted_by_name,
    };
  });
  res.json({
    data: {
      period: { date_from: from, date_to: to },
      total: items.length,
      minutes: items.reduce((sum, item) => sum + item.would_be_late, 0),
      people: new Set(items.map((item) => item.person.user_id)).size,
      items,
    },
  });
});

const shiftSchema = z.object({
  user_id: z.string().min(3),
  date: z.string().regex(ISO),
  start: z.string().regex(TIME),
  end: z.string().regex(TIME).nullish(),
  reason: z.string().trim().max(300).default(''),
});

davomatRouter.post('/shifts/', async (req, res) => {
  const body = shiftSchema.parse(req.body);
  const person = await findPerson(req, body.user_id);
  const ctx = await loadContext(req.user.organizationId, [person], body.date, body.date);
  ctx.shifts.clear();
  const exp = expectationFor(person, body.date, ctx);
  await query(
    `INSERT INTO dv_shifts (organization_id, person_key, date, old_start, new_start, new_end, reason, granted_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (organization_id, person_key, date) DO UPDATE SET new_start = $5, new_end = $6,
       reason = $7, granted_by = $8, status = 'approved'`,
    [
      req.user.organizationId,
      person.user_id,
      body.date,
      fromMinutes(exp.start ?? null),
      body.start,
      body.end ?? null,
      body.reason,
      req.user.id,
    ],
  );
  res.status(201).json({ message: pick(req.lang, MSG.saved) });
});

davomatRouter.delete('/shifts/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  await query(`DELETE FROM dv_shifts WHERE id = $1 AND organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/* ---------- Sozlamalar ---------- */

const settingsView = (s) => ({
  teacher_before: s.teacher_before,
  teacher_gap: s.teacher_gap,
  teacher_out_required: s.teacher_out_required,
  teacher_empty_groups: s.teacher_empty_groups,
  late_grace: s.late_grace,
});

davomatRouter.get('/settings/', async (req, res) => {
  res.json({ data: settingsView(await loadSettings(req.user.organizationId)) });
});

const settingsSchema = z.object({
  teacher_before: z.coerce.number().int().min(0).max(180),
  teacher_gap: z.coerce.number().int().min(15).max(600),
  teacher_out_required: z.boolean(),
  teacher_empty_groups: z.boolean(),
  late_grace: z.coerce.number().int().min(0).max(120),
});

davomatRouter.put('/settings/', async (req, res) => {
  const org = req.user.organizationId;
  const body = onlySent(settingsSchema.partial().parse(req.body), req.body);
  const next = { ...settingsView(await loadSettings(org)), ...body };
  await query(
    `UPDATE dv_settings SET teacher_before = $2, teacher_gap = $3, teacher_out_required = $4,
       teacher_empty_groups = $5, late_grace = $6, updated_at = now() WHERE organization_id = $1`,
    [
      org,
      next.teacher_before,
      next.teacher_gap,
      next.teacher_out_required,
      next.teacher_empty_groups,
      next.late_grace,
    ],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- Ish joylari ---------- */

davomatRouter.get('/places/', async (req, res) => {
  const rows = await query(
    `SELECT p.*, b.name AS branch_name FROM dv_places p LEFT JOIN branches b ON b.id = p.branch_id
      WHERE p.organization_id = $1 ORDER BY p.created_at`,
    [req.user.organizationId],
  );
  res.json({ data: rows });
});

const placeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  branch_id: z.string().uuid().nullish(),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius: z.coerce.number().int().min(20).max(5000).default(150),
});

davomatRouter.post('/places/', async (req, res) => {
  const body = placeSchema.parse(req.body);
  const row = await queryOne(
    `INSERT INTO dv_places (organization_id, branch_id, name, lat, lng, radius)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [req.user.organizationId, body.branch_id ?? null, body.name, body.lat, body.lng, body.radius],
  );
  res.status(201).json({ data: row, message: pick(req.lang, MSG.saved) });
});

davomatRouter.patch('/places/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const current = await queryOne(`SELECT * FROM dv_places WHERE id = $1 AND organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  if (!current) throw notFound();
  const next = { ...current, ...onlySent(placeSchema.partial().parse(req.body), req.body) };
  await query(
    `UPDATE dv_places SET name = $2, branch_id = $3, lat = $4, lng = $5, radius = $6 WHERE id = $1`,
    [current.id, next.name, next.branch_id ?? null, next.lat, next.lng, next.radius],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

davomatRouter.delete('/places/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  await query(`DELETE FROM dv_places WHERE id = $1 AND organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/* ---------- Telegram bot ---------- */

davomatRouter.get('/bot/', async (req, res) => {
  const settings = await loadSettings(req.user.organizationId);
  res.json({
    data: { connected: Boolean(settings.bot_token), username: settings.bot_username, links: 0 },
  });
});

/** POST /davomat/bot/ { token } — Telegram getMe bilan tekshiriladi, token bazada saqlanadi */
davomatRouter.post('/bot/', async (req, res) => {
  const { token } = z
    .object({
      token: z
        .string()
        .trim()
        .regex(/^\d{5,}:[\w-]{30,}$/),
    })
    .parse(req.body);
  let me;
  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    me = await response.json();
  } catch {
    me = null;
  }
  if (!me?.ok) throw badRequest('bad_token', { message: pick(req.lang, MSG.badToken) });
  await loadSettings(req.user.organizationId);
  await query(
    `UPDATE dv_settings SET bot_token = $2, bot_username = $3, updated_at = now() WHERE organization_id = $1`,
    [req.user.organizationId, token, me.result.username],
  );
  res.json({
    data: { connected: true, username: me.result.username },
    message: pick(req.lang, MSG.saved),
  });
});

davomatRouter.delete('/bot/', async (req, res) => {
  await query(
    `UPDATE dv_settings SET bot_token = NULL, bot_username = NULL, updated_at = now() WHERE organization_id = $1`,
    [req.user.organizationId],
  );
  res.json({ message: pick(req.lang, MSG.deleted) });
});
