/**
 * Guruhlar (prod `/management/groups/`): ro'yxat (qidiruv, universal filtr), yaratish,
 * tahrirlash, yakunlash, arxivlash, guruh o'quvchilari, izohlar va tarix.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { groupAccessors, matchesGroupSearch } from '#src/modules/filters/groupsSchema.js';
import { applyTree, parseTree } from '#src/utils/filterTree.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { message, toUzAlphabet } from '#src/utils/i18n.js';
import { branchParam, isUuid, pagination, todayIso } from '#src/utils/request.js';

import {
  dmy,
  headersOf,
  importStudentsFile,
  sendImportTemplate,
  sendWorkbook,
  styleHeader,
} from '#src/modules/students/bulk.routes.js';
import { singleFile } from '#src/utils/upload.js';
import ExcelJS from 'exceljs';

import { endTimeOf, findGroup, loadGroups, serializeGroup } from './groups.repo.js';

export const groupsRouter = Router();
groupsRouter.use(requireAuth);

/** Guruh tarixiga yozuv */
export function logGroup(client, { organizationId, groupId, actorId, action, payload = {} }) {
  return client.query(
    `INSERT INTO group_activities (organization_id, group_id, actor_id, action, payload)
     VALUES ($1, $2, $3, $4, $5)`,
    [organizationId, groupId, actorId, action, payload],
  );
}

const actorOf = (req, groupId) => ({
  organizationId: req.user.organizationId,
  groupId,
  actorId: req.user.id,
});

async function groupOr404(req, id = req.params.id) {
  if (!isUuid(id)) throw notFound();
  const group = await findGroup(req.user.organizationId, id);
  if (!group) throw notFound();
  return group;
}

/**
 * GET /management/groups/filter-list/?branch&search&status — guruh tanlash ro'yxati
 * (talaba qo'shish, guruhga qo'shish, o'tkazish oynalari).
 */
groupsRouter.get('/filter-list/', async (req, res) => {
  const needle = String(req.query.search ?? '')
    .trim()
    .toLowerCase();
  const rows = await query(
    `SELECT g.id, g.name, g.branch_id AS branch, b.name AS branch_name, g.days, g.price,
            g.status, g.start_date, to_char(g.start_time, 'HH24:MI') AS start_time,
            to_char(g.end_time, 'HH24:MI') AS end_time,
            c.id AS course_id, c.name AS course_name, t.id AS teacher_id,
            t.full_name AS teacher_name, r.name AS room_name,
            (SELECT count(*) FROM group_students m
              WHERE m.group_id = g.id AND m.status IN ('trial', 'studying'))::int AS students_count
       FROM groups g
       JOIN branches b ON b.id = g.branch_id
       LEFT JOIN courses c ON c.id = g.course_id
       LEFT JOIN teachers t ON t.id = g.teacher_id
       LEFT JOIN rooms r ON r.id = g.room_id
      WHERE g.organization_id = $1
        AND ($2::uuid IS NULL OR g.branch_id = $2)
        AND ($3::text IS NULL OR g.status = $3)
        AND ($4 = '' OR lower(g.name) LIKE '%' || $4 || '%' OR lower(c.name) LIKE '%' || $4 || '%'
             OR lower(t.full_name) LIKE '%' || $4 || '%')
      ORDER BY g.sort, g.created_at DESC`,
    [req.user.organizationId, branchParam(req.query.branch), req.query.status || null, needle],
  );
  res.json(rows);
});

/** GET /management/groups/?branch&search&f&page&page_size */
groupsRouter.get('/', async (req, res) => {
  const { page, size, offset } = pagination(req.query);
  const tree = parseTree(req.query.f);
  const rows = (
    await loadGroups(req.user.organizationId, { branchId: branchParam(req.query.branch) })
  ).filter((g) => matchesGroupSearch(g, req.query.search));
  // Holat bo'yicha shart bo'lmasa — arxivlanganlar ko'rsatilmaydi (prod)
  const statusRule = tree.rules.some((rule) => rule.field === 'status');
  const scoped = statusRule ? rows : rows.filter((g) => g.status !== 'archived');
  const filtered = applyTree(scoped, tree, groupAccessors);
  res.json({
    count: filtered.length,
    page,
    page_size: size,
    results: {
      data: filtered.slice(offset, offset + size).map((g) => serializeGroup(g, req.lang)),
    },
  });
});

const time = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optionalUuid = z
  .string()
  .nullish()
  .transform((v) => v || null)
  .pipe(z.string().uuid().nullable());
const optionalInt = z.coerce.number().int().positive().nullish();

const groupSchema = z.object({
  name: z.string().trim().min(1).max(100),
  course: z.string().uuid(),
  room: optionalUuid,
  teacher: optionalUuid,
  second_teacher: optionalUuid,
  days: z.array(z.coerce.number().int().min(1).max(7)).min(1),
  start_time: time,
  start_date: isoDate.nullish(),
  status: z.enum(['active', 'inactive', 'finished', 'frozen', 'archived']).default('active'),
  custom_price: z.coerce.number().int().nonnegative().nullish(),
  custom_capacity: optionalInt,
  custom_course_duration: optionalInt,
  custom_lesson_duration: optionalInt,
  tag_ids: z.array(z.string().uuid()).default([]),
  day_schedules: z
    .array(
      z.object({
        day: z.coerce.number().int().min(1).max(7),
        start_time: time,
        room: optionalUuid,
      }),
    )
    .default([]),
  branch: z.string().uuid().nullish(),
});

async function refsOf(organizationId, body) {
  const course = await queryOne(
    'SELECT id, price, lesson_duration FROM courses WHERE id = $1 AND organization_id = $2',
    [body.course, organizationId],
  );
  if (!course) throw badRequest();
  for (const teacher of [body.teacher, body.second_teacher].filter(Boolean)) {
    const row = await queryOne('SELECT id FROM teachers WHERE id = $1 AND organization_id = $2', [
      teacher,
      organizationId,
    ]);
    if (!row) throw badRequest();
  }
  if (body.teacher && body.teacher === body.second_teacher) throw badRequest();
  const rooms = [body.room, ...body.day_schedules.map((d) => d.room)].filter(Boolean);
  for (const room of rooms) {
    const row = await queryOne(
      `SELECT r.id FROM rooms r JOIN branches b ON b.id = r.branch_id
        WHERE r.id = $1 AND b.organization_id = $2`,
      [room, organizationId],
    );
    if (!row) throw badRequest();
  }
  return course;
}

/** Bazaga yoziladigan qiymatlar: narx, tugash vaqti va boshqalar hisoblanadi */
function columnsOf(body, course) {
  const startTime = body.start_time.slice(0, 5);
  return {
    name: body.name,
    course_id: body.course,
    room_id: body.room,
    teacher_id: body.teacher,
    second_teacher_id: body.second_teacher,
    days: body.days.toSorted((a, b) => a - b),
    start_time: startTime,
    end_time: endTimeOf(startTime, body.custom_lesson_duration ?? course.lesson_duration ?? 120),
    start_date: body.start_date ?? null,
    status: body.status,
    price: body.custom_price ?? course.price ?? 0,
    custom_price: body.custom_price ?? null,
    custom_capacity: body.custom_capacity ?? null,
    custom_course_duration: body.custom_course_duration ?? null,
    custom_lesson_duration: body.custom_lesson_duration ?? null,
  };
}

async function saveRelations(client, groupId, organizationId, body) {
  await client.query('DELETE FROM group_tags WHERE group_id = $1', [groupId]);
  if (body.tag_ids.length) {
    await client.query(
      `INSERT INTO group_tags (group_id, tag_id)
       SELECT $1, t.id FROM tags t WHERE t.organization_id = $2 AND t.id = ANY($3)`,
      [groupId, organizationId, body.tag_ids],
    );
  }
  await client.query('DELETE FROM group_day_schedules WHERE group_id = $1', [groupId]);
  for (const day of body.day_schedules) {
    await client.query(
      `INSERT INTO group_day_schedules (group_id, day, start_time, room_id) VALUES ($1, $2, $3, $4)
       ON CONFLICT (group_id, day) DO UPDATE SET start_time = EXCLUDED.start_time,
                                                 room_id = EXCLUDED.room_id`,
      [groupId, day.day, day.start_time, day.room],
    );
  }
}

/** POST /management/groups/ — guruh yaratish */
groupsRouter.post('/', async (req, res) => {
  const body = groupSchema.parse(req.body);
  const orgId = req.user.organizationId;
  const branchId = body.branch && isUuid(body.branch) ? body.branch : req.user.currentBranch;
  const branch = await queryOne('SELECT id FROM branches WHERE id = $1 AND organization_id = $2', [
    branchId,
    orgId,
  ]);
  if (!branch) throw badRequest();
  const course = await refsOf(orgId, body);
  const values = columnsOf(body, course);
  const id = await transaction(async (client) => {
    const keys = Object.keys(values);
    const {
      rows: [row],
    } = await client.query(
      `INSERT INTO groups (organization_id, branch_id, created_by, ${keys.join(', ')})
       VALUES ($1, $2, $3, ${keys.map((_, i) => `$${i + 4}`).join(', ')}) RETURNING id`,
      [orgId, branch.id, req.user.id, ...Object.values(values)],
    );
    await saveRelations(client, row.id, orgId, body);
    await logGroup(client, {
      ...actorOf(req, row.id),
      action: 'group_created',
      payload: { name: body.name },
    });
    return row.id;
  });
  res.status(201).json({ data: serializeGroup(await findGroup(orgId, id), req.lang) });
});

/* ---------- Izohlar ---------- */

const NOTE_SQL = `
  SELECT n.id, n.group_id AS "group", n.note, n.hide_preview, n.created_at, n.updated_at,
         n.author_id, NULLIF(concat_ws(' ', u.first_name, u.last_name), '') AS created_by
    FROM group_notes n LEFT JOIN users u ON u.id = n.author_id`;

/** GET /management/groups/notes/?group= */
groupsRouter.get('/notes/', async (req, res) => {
  const group = await groupOr404(req, req.query.group);
  const rows = await query(`${NOTE_SQL} WHERE n.group_id = $1 ORDER BY n.created_at DESC`, [
    group.id,
  ]);
  res.json({ data: rows.map((row) => ({ ...row, can_edit: row.author_id === req.user.id })) });
});

const noteSchema = z.object({ note: z.string().trim().min(1).max(5000) });

groupsRouter.post('/notes/', async (req, res) => {
  const body = noteSchema.extend({ group: z.string().uuid() }).parse(req.body);
  const group = await groupOr404(req, body.group);
  const row = await transaction(async (client) => {
    const {
      rows: [note],
    } = await client.query(
      'INSERT INTO group_notes (group_id, author_id, note) VALUES ($1, $2, $3) RETURNING id',
      [group.id, req.user.id, body.note],
    );
    await logGroup(client, {
      ...actorOf(req, group.id),
      action: 'note_created',
      payload: { note: body.note },
    });
    return note;
  });
  res.status(201).json({ data: await queryOne(`${NOTE_SQL} WHERE n.id = $1`, [row.id]) });
});

async function noteOr404(req) {
  if (!isUuid(req.params.noteId)) throw notFound();
  const note = await queryOne(
    `${NOTE_SQL} JOIN groups g ON g.id = n.group_id WHERE n.id = $1 AND g.organization_id = $2`,
    [req.params.noteId, req.user.organizationId],
  );
  if (!note) throw notFound();
  return note;
}

groupsRouter.patch('/notes/:noteId/', async (req, res) => {
  const note = await noteOr404(req);
  const body = noteSchema.parse(req.body);
  await query('UPDATE group_notes SET note = $2, updated_at = now() WHERE id = $1', [
    note.id,
    body.note,
  ]);
  res.json({ data: await queryOne(`${NOTE_SQL} WHERE n.id = $1`, [note.id]) });
});

groupsRouter.delete('/notes/:noteId/', async (req, res) => {
  const note = await noteOr404(req);
  await transaction(async (client) => {
    await client.query('DELETE FROM group_notes WHERE id = $1', [note.id]);
    await logGroup(client, {
      ...actorOf(req, note.group),
      action: 'note_deleted',
      payload: { note: note.note },
    });
  });
  res.status(204).end();
});

groupsRouter.post('/notes/:noteId/hide-preview/', async (req, res) => {
  const note = await noteOr404(req);
  await query('UPDATE group_notes SET hide_preview = true WHERE id = $1', [note.id]);
  res.status(204).end();
});

/* ---------- Tarix ---------- */

/** GET /management/groups/activities/?group_id&page&page_size */
groupsRouter.get('/activities/', async (req, res) => {
  const group = await groupOr404(req, req.query.group_id);
  const { page, size, offset } = pagination(req.query, { defaultSize: 20 });
  const { count } = await queryOne(
    'SELECT count(*)::int AS count FROM group_activities WHERE group_id = $1',
    [group.id],
  );
  const rows = await query(
    `SELECT a.id, a.action, a.payload, a.created_at,
            NULLIF(concat_ws(' ', u.first_name, u.last_name), '') AS actor_name
       FROM group_activities a LEFT JOIN users u ON u.id = a.actor_id
      WHERE a.group_id = $1 ORDER BY a.created_at DESC LIMIT $2 OFFSET $3`,
    [group.id, size, offset],
  );
  res.json({ count, page, page_size: size, results: { data: rows } });
});

/* ---------- Excel ---------- */

/** GET /management/groups/import-template/ */
groupsRouter.get('/import-template/', (req, res) =>
  sendImportTemplate(req, res, { withGroup: false }),
);

/* ---------- Ommaviy amallar ---------- */

/** POST /management/groups/bulk-archive/ — { ids } */
groupsRouter.post('/bulk-archive/', async (req, res) => {
  const body = z.object({ ids: z.array(z.string().uuid()).min(1) }).parse(req.body);
  const groups = await loadGroups(req.user.organizationId, { ids: body.ids });
  await transaction(async (client) => {
    for (const group of groups) {
      if (group.status === 'archived') continue;
      await client.query(
        "UPDATE groups SET status = 'archived', archived_at = now() WHERE id = $1",
        [group.id],
      );
      await logGroup(client, { ...actorOf(req, group.id), action: 'group_archived' });
    }
  });
  res.json({ message: message(req.lang, 'updated'), data: { archived: groups.length } });
});

/** POST /management/groups/bulk-update/ — { ids, teacher_id?, course_id?, room_id?, tag_ids_add?, tag_ids_remove? } */
groupsRouter.post('/bulk-update/', async (req, res) => {
  const body = z
    .object({
      ids: z.array(z.string().uuid()).min(1),
      teacher_id: z.string().uuid().nullish(),
      course_id: z.string().uuid().nullish(),
      room_id: z.string().uuid().nullish(),
      tag_ids_add: z.array(z.string().uuid()).default([]),
      tag_ids_remove: z.array(z.string().uuid()).default([]),
    })
    .parse(req.body);
  const orgId = req.user.organizationId;
  const groups = await loadGroups(orgId, { ids: body.ids });
  const owned = async (sql, id) => {
    if (id && !(await queryOne(sql, [id, orgId]))) throw badRequest();
  };
  await owned('SELECT id FROM courses WHERE id = $1 AND organization_id = $2', body.course_id);
  await owned('SELECT id FROM teachers WHERE id = $1 AND organization_id = $2', body.teacher_id);
  if (body.room_id) {
    const room = await queryOne(
      'SELECT r.id FROM rooms r JOIN branches b ON b.id = r.branch_id WHERE r.id = $1 AND b.organization_id = $2',
      [body.room_id, orgId],
    );
    if (!room) throw badRequest();
  }
  await transaction(async (client) => {
    for (const group of groups) {
      if (body.course_id) {
        await client.query(
          `UPDATE groups g SET course_id = $2,
                  price = COALESCE(g.custom_price, (SELECT price FROM courses WHERE id = $2))
            WHERE g.id = $1`,
          [group.id, body.course_id],
        );
      }
      if (body.teacher_id) {
        await client.query('UPDATE groups SET teacher_id = $2 WHERE id = $1', [
          group.id,
          body.teacher_id,
        ]);
      }
      if (body.room_id) {
        await client.query('UPDATE groups SET room_id = $2 WHERE id = $1', [
          group.id,
          body.room_id,
        ]);
      }
      if (body.tag_ids_add.length) {
        await client.query(
          `INSERT INTO group_tags (group_id, tag_id)
           SELECT $1, t.id FROM tags t WHERE t.organization_id = $2 AND t.id = ANY($3)
           ON CONFLICT DO NOTHING`,
          [group.id, orgId, body.tag_ids_add],
        );
      }
      if (body.tag_ids_remove.length) {
        await client.query('DELETE FROM group_tags WHERE group_id = $1 AND tag_id = ANY($2)', [
          group.id,
          body.tag_ids_remove,
        ]);
      }
      await logGroup(client, {
        ...actorOf(req, group.id),
        action: 'group_updated',
        payload: { fields: Object.keys(req.body).filter((key) => key !== 'ids') },
      });
    }
  });
  res.json({ message: message(req.lang, 'updated'), data: { updated: groups.length } });
});

/** POST /management/groups/reorder/ — { orders: [{ id, order }] } (ro'yxatda sudrab tartiblash) */
groupsRouter.post('/reorder/', async (req, res) => {
  const body = z
    .object({ orders: z.array(z.object({ id: z.string().uuid(), order: z.number().int() })) })
    .parse(req.body);
  await transaction(async (client) => {
    for (const item of body.orders) {
      await client.query('UPDATE groups SET sort = $3 WHERE id = $1 AND organization_id = $2', [
        item.id,
        req.user.organizationId,
        item.order,
      ]);
    }
  });
  res.json({ ok: true });
});

const GROUP_IMPORT_KEYS = ['name', 'course', 'teacher', 'room', 'days', 'start_time', 'start_date'];
const GROUP_HEADERS = {
  uz: {
    name: 'Guruh nomi',
    course: 'Kurs',
    teacher: 'Ustoz',
    room: 'Xona',
    days: 'Dars kunlari',
    start_time: 'Boshlanish vaqti',
    start_date: 'Boshlanish sanasi',
    branch: 'Filial',
    students: "Faol o'quvchilar",
    trial: 'Sinovda',
    price: 'Narx',
    status: 'Holati',
  },
  ru: {
    name: 'Название группы',
    course: 'Курс',
    teacher: 'Учитель',
    room: 'Кабинет',
    days: 'Дни занятий',
    start_time: 'Время начала',
    start_date: 'Дата начала',
    branch: 'Филиал',
    students: 'Активные ученики',
    trial: 'На пробном',
    price: 'Цена',
    status: 'Статус',
  },
  en: {
    name: 'Group name',
    course: 'Course',
    teacher: 'Teacher',
    room: 'Room',
    days: 'Lesson days',
    start_time: 'Start time',
    start_date: 'Start date',
    branch: 'Branch',
    students: 'Active students',
    trial: 'Trial',
    price: 'Price',
    status: 'Status',
  },
};
const groupHeadersOf = (lang) =>
  lang === 'uz'
    ? Object.fromEntries(Object.entries(GROUP_HEADERS.uz).map(([k, v]) => [k, toUzAlphabet(v)]))
    : (GROUP_HEADERS[lang] ?? GROUP_HEADERS.en);

/** GET /management/groups/export-groups-excel/?branch&search&f — ro'yxat filtrlari bilan */
groupsRouter.get('/export-groups-excel/', async (req, res) => {
  const tree = parseTree(req.query.f);
  const rows = (
    await loadGroups(req.user.organizationId, { branchId: branchParam(req.query.branch) })
  ).filter((g) => matchesGroupSearch(g, req.query.search));
  const scoped = tree.rules.some((rule) => rule.field === 'status')
    ? rows
    : rows.filter((g) => g.status !== 'archived');
  const groups = applyTree(scoped, tree, groupAccessors).map((g) => serializeGroup(g, req.lang));
  const h = groupHeadersOf(req.lang);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Groups');
  sheet.columns = [
    { header: '№', key: 'index', width: 6 },
    { header: h.name, key: 'name', width: 24 },
    { header: h.course, key: 'course', width: 24 },
    { header: h.teacher, key: 'teacher', width: 22 },
    { header: h.days, key: 'days', width: 16 },
    { header: h.start_time, key: 'time', width: 14 },
    { header: h.room, key: 'room', width: 16 },
    { header: h.branch, key: 'branch', width: 20 },
    { header: h.students, key: 'students', width: 14 },
    { header: h.trial, key: 'trial', width: 12 },
    { header: h.price, key: 'price', width: 14, style: { numFmt: '#,##0' } },
    { header: h.start_date, key: 'start_date', width: 14 },
  ];
  groups.forEach((g, index) =>
    sheet.addRow({
      index: index + 1,
      name: g.name,
      course: g.course_name ?? '',
      teacher: g.teacher_name ?? '',
      days: g.days_display.join(', '),
      time: g.start_time ? `${g.start_time}–${g.end_time ?? ''}` : '',
      room: g.room_name ?? '',
      branch: g.branch_name,
      students: g.active_students_count,
      trial: g.trial_students_count,
      price: g.price,
      start_date: dmy(g.start_date),
    }),
  );
  styleHeader(sheet);
  await sendWorkbook(res, workbook, `groups-${todayIso()}.xlsx`);
});

/** GET /management/groups/import-groups-template/ */
groupsRouter.get('/import-groups-template/', async (req, res) => {
  const h = groupHeadersOf(req.lang);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Groups');
  sheet.columns = GROUP_IMPORT_KEYS.map((key) => ({
    header: ['name', 'course', 'days', 'start_time'].includes(key) ? `${h[key]} *` : h[key],
    key,
    width: 20,
  }));
  sheet.addRow({
    name: 'Frontend-03',
    course: 'Frontend dasturlash',
    teacher: '',
    room: '',
    days: 'Du, Chor, Ju',
    start_time: '14:00',
    start_date: '01.01.2027',
  });
  sheet.getColumn('start_time').numFmt = '@';
  sheet.getColumn('start_date').numFmt = '@';
  styleHeader(sheet);
  await sendWorkbook(res, workbook, 'groups_import_template.xlsx');
});

const DAY_ALIASES = [
  [1, ['du', 'dush', 'dushanba', 'пн', 'понедельник', 'mon', 'monday']],
  [2, ['se', 'sesh', 'seshanba', 'вт', 'вторник', 'tue', 'tuesday']],
  [3, ['chor', 'cho', 'chorshanba', 'ср', 'среда', 'wed', 'wednesday']],
  [4, ['pa', 'pay', 'payshanba', 'чт', 'четверг', 'thu', 'thursday']],
  [5, ['ju', 'juma', 'пт', 'пятница', 'fri', 'friday']],
  [6, ['sha', 'shan', 'shanba', 'сб', 'суббота', 'sat', 'saturday']],
  [7, ['ya', 'yak', 'yakshanba', 'вс', 'воскресенье', 'sun', 'sunday']],
];
/** "Du, Chor, Ju" | "Dushanba-Chorshanba" | "1,3,5" → [1, 3, 5] */
function parseDays(raw) {
  const parts = String(raw)
    .toLowerCase()
    .replace(/[öô]/g, 'o')
    .replace(/[şș]/g, 'sh')
    .replace(/[çč]/g, 'ch')
    .split(/[\s,;/|-]+/)
    .filter(Boolean);
  const days = new Set();
  for (const part of parts) {
    if (/^[1-7]$/.test(part)) days.add(Number(part));
    else {
      const found = DAY_ALIASES.find(([, aliases]) => aliases.includes(part));
      if (!found) return null;
      days.add(found[0]);
    }
  }
  return days.size ? [...days].sort((a, b) => a - b) : null;
}

/** POST /management/groups/import-groups/ — multipart `file`: Excel'dan guruhlar */
groupsRouter.post('/import-groups/', singleFile(5 * 1024 * 1024), async (req, res) => {
  const orgId = req.user.organizationId;
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(req.file.buffer);
  } catch {
    throw badRequest('file_invalid');
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) throw badRequest('import_empty');
  const branchId =
    branchParam(req.query.branch) ??
    (isUuid(req.user.currentBranch) ? req.user.currentBranch : null) ??
    (
      await queryOne(
        'SELECT id FROM branches WHERE organization_id = $1 ORDER BY sort, created_at LIMIT 1',
        [orgId],
      )
    )?.id;
  const [courses, teachers, rooms, existing] = await Promise.all([
    query(
      'SELECT id, lower(name) AS name, price, lesson_duration FROM courses WHERE organization_id = $1',
      [orgId],
    ),
    query('SELECT id, lower(full_name) AS name FROM teachers WHERE organization_id = $1', [orgId]),
    query('SELECT id, lower(name) AS name FROM rooms WHERE branch_id = $1', [branchId]),
    query('SELECT lower(name) AS name FROM groups WHERE organization_id = $1 AND branch_id = $2', [
      orgId,
      branchId,
    ]),
  ]);
  const known = new Set(existing.map((g) => g.name));
  const text = (cell) => {
    const value = cell?.value;
    if (value instanceof Date) return value;
    if (value && typeof value === 'object') return String(value.text ?? value.result ?? '').trim();
    return String(value ?? '').trim();
  };
  const all = [...Object.values(GROUP_HEADERS), groupHeadersOf('uz')];
  const columns = {};
  sheet.getRow(1).eachCell((cell, col) => {
    const header = String(text(cell)).replace('*', '').trim().toLowerCase();
    for (const key of GROUP_IMPORT_KEYS) {
      if (all.some((h) => h[key].toLowerCase() === header)) columns[key] = col;
    }
  });
  GROUP_IMPORT_KEYS.forEach((key, index) => {
    columns[key] ??= index + 1;
  });

  const parsed = [];
  const errors = [];
  let skipped = 0;
  const rowError = (row, code) => errors.push({ row, error: message(req.lang, code) });
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const get = (key) => text(row.getCell(columns[key]));
    const name = String(get('name')).replace(/\s+/g, ' ').trim();
    if (!name && !get('course')) return;
    if (!name) return rowError(rowNumber, 'import_row_group_name');
    const course = courses.find((c) => c.name === String(get('course')).toLowerCase());
    if (!course) return rowError(rowNumber, 'import_row_course');
    const days = parseDays(get('days'));
    if (!days) return rowError(rowNumber, 'import_row_days');
    const rawTime = get('start_time');
    const time =
      rawTime instanceof Date
        ? `${String(rawTime.getUTCHours()).padStart(2, '0')}:${String(rawTime.getUTCMinutes()).padStart(2, '0')}`
        : /^(\d{1,2})[:.](\d{2})$/.exec(String(rawTime))
          ? String(rawTime).replace('.', ':').padStart(5, '0')
          : null;
    if (!time) return rowError(rowNumber, 'import_row_time');
    const rawDate = get('start_date');
    let startDate = null;
    if (rawDate instanceof Date)
      startDate = todayIso(new Date(rawDate.getTime() + rawDate.getTimezoneOffset() * 60000));
    else if (rawDate) {
      const m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(String(rawDate));
      if (!m) return rowError(rowNumber, 'import_row_date');
      startDate = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    }
    const teacherName = String(get('teacher')).toLowerCase();
    const teacher = teacherName ? teachers.find((t) => t.name === teacherName) : null;
    if (teacherName && !teacher) return rowError(rowNumber, 'import_row_teacher');
    const roomName = String(get('room')).toLowerCase();
    const room = roomName ? rooms.find((r) => r.name === roomName) : null;
    if (roomName && !room) return rowError(rowNumber, 'import_row_room');
    if (known.has(name.toLowerCase())) {
      skipped += 1;
      return undefined;
    }
    known.add(name.toLowerCase());
    parsed.push({ name, course, days, time, startDate, teacher, room });
    return undefined;
  });
  if (!parsed.length && !errors.length && !skipped) throw badRequest('import_empty');

  await transaction(async (client) => {
    for (const g of parsed) {
      const {
        rows: [row],
      } = await client.query(
        `INSERT INTO groups (organization_id, branch_id, name, course_id, teacher_id, room_id, days,
                             start_time, end_time, start_date, price, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
        [
          orgId,
          branchId,
          g.name,
          g.course.id,
          g.teacher?.id ?? null,
          g.room?.id ?? null,
          g.days,
          g.time,
          endTimeOf(g.time, g.course.lesson_duration ?? 120),
          g.startDate,
          g.course.price ?? 0,
          req.user.id,
        ],
      );
      await logGroup(client, {
        ...actorOf(req, row.id),
        action: 'group_created',
        payload: { name: g.name, source: 'import' },
      });
    }
  });
  res.json({
    message: message(req.lang, 'import_groups_done', { created: parsed.length, skipped }),
    data: { created: parsed.length, skipped, errors },
  });
});

/**
 * GET /management/groups/:id/custom-days-impact/?days=1,3,5 — yangi dars kunlarida o'quvchilarning
 * alohida kunlari qanday o'zgaradi (prod customDaysImpact)
 */
groupsRouter.get('/:id/custom-days-impact/', async (req, res) => {
  const group = await groupOr404(req);
  const days = String(req.query.days ?? '')
    .split(',')
    .map(Number)
    .filter((d) => d >= 1 && d <= 7);
  const rows = await query(
    `SELECT s.id AS student_id, s.full_name AS student_name, m.custom_days
       FROM group_students m JOIN students s ON s.id = m.student_id
      WHERE m.group_id = $1 AND cardinality(m.custom_days) > 0
        AND m.status IN ('trial', 'studying', 'frozen')
      ORDER BY s.full_name`,
    [group.id],
  );
  const students = rows
    .map((row) => {
      const next = row.custom_days.filter((d) => days.includes(d));
      return {
        student_id: row.student_id,
        student_name: row.student_name,
        old_days: row.custom_days,
        new_days: next,
        cleared: next.length === 0,
      };
    })
    .filter((row) => row.cleared || row.new_days.length !== row.old_days.length);
  res.json({ data: { count: students.length, students } });
});

/* ---------- Bitta guruh ---------- */

groupsRouter.get('/:id/', async (req, res) => {
  const group = await groupOr404(req);
  const lastNote = await queryOne(
    `${NOTE_SQL} WHERE n.group_id = $1 AND NOT n.hide_preview ORDER BY n.created_at DESC LIMIT 1`,
    [group.id],
  );
  res.json({ data: { ...serializeGroup(group, req.lang), last_note: lastNote } });
});

/** PATCH /management/groups/:id/ — tahrirlash (qisman) */
groupsRouter.patch('/:id/', async (req, res) => {
  const group = await groupOr404(req);
  const current = {
    name: group.name,
    course: group.course_id,
    room: group.room_id,
    teacher: group.teacher_id,
    second_teacher: group.second_teacher_id,
    days: group.days,
    start_time: group.start_time_text,
    start_date: group.start_date,
    status: group.status,
    custom_price: group.custom_price,
    custom_capacity: group.custom_capacity,
    custom_course_duration: group.custom_course_duration,
    custom_lesson_duration: group.custom_lesson_duration,
    tag_ids: (group.tags ?? []).map((t) => t.id),
    day_schedules: (group.day_schedules ?? []).map((d) => ({
      day: d.day,
      start_time: d.start_time,
      room: d.room,
    })),
  };
  const body = groupSchema.parse({ ...current, ...req.body });
  const orgId = req.user.organizationId;
  const course = await refsOf(orgId, body);
  const values = columnsOf(body, course);
  const changed = Object.keys(req.body).filter((key) => key in current);
  await transaction(async (client) => {
    const keys = Object.keys(values);
    await client.query(
      `UPDATE groups SET ${keys.map((key, i) => `${key} = $${i + 2}`).join(', ')} WHERE id = $1`,
      [group.id, ...Object.values(values)],
    );
    await saveRelations(client, group.id, orgId, body);
    // Dars kunlari o'zgarsa — o'quvchilarning alohida kunlari faqat guruh kunlari ichida qoladi
    await client.query(
      `UPDATE group_students SET custom_days = ARRAY(
         SELECT unnest(custom_days) INTERSECT SELECT unnest($2::smallint[]) ORDER BY 1)
        WHERE group_id = $1 AND cardinality(custom_days) > 0`,
      [group.id, values.days],
    );
    await logGroup(client, {
      ...actorOf(req, group.id),
      action: 'group_updated',
      payload: { fields: changed },
    });
  });
  res.json({ data: serializeGroup(await findGroup(orgId, group.id), req.lang) });
});

/** POST /management/groups/:id/finish/ — yakunlash */
groupsRouter.post('/:id/finish/', async (req, res) => {
  const group = await groupOr404(req);
  await transaction(async (client) => {
    await client.query(
      "UPDATE groups SET status = 'finished', finished_at = now(), end_date = COALESCE(end_date, CURRENT_DATE) WHERE id = $1",
      [group.id],
    );
    await logGroup(client, { ...actorOf(req, group.id), action: 'group_finished' });
  });
  res.json({ message: message(req.lang, 'updated') });
});

/** POST /management/groups/:id/restore/ — arxivdan / yakunlangandan qaytarish */
groupsRouter.post('/:id/restore/', async (req, res) => {
  const group = await groupOr404(req);
  await transaction(async (client) => {
    await client.query(
      "UPDATE groups SET status = 'active', archived_at = NULL, finished_at = NULL WHERE id = $1",
      [group.id],
    );
    await logGroup(client, { ...actorOf(req, group.id), action: 'group_restored' });
  });
  res.json({ message: message(req.lang, 'updated') });
});

/** DELETE /management/groups/:id/ — arxivlash (prod delete/details) */
groupsRouter.delete('/:id/', async (req, res) => {
  const group = await groupOr404(req);
  await transaction(async (client) => {
    await client.query("UPDATE groups SET status = 'archived', archived_at = now() WHERE id = $1", [
      group.id,
    ]);
    await logGroup(client, { ...actorOf(req, group.id), action: 'group_archived' });
  });
  res.status(204).end();
});

/**
 * GET /management/groups/:id/students/?ordering=newest|oldest&show_all=true
 * Guruh o'quvchilari: guruhdagi balans, holat, sanalar, oxirgi izoh, chegirma.
 */
groupsRouter.get('/:id/students/', async (req, res) => {
  const group = await groupOr404(req);
  const showAll = req.query.show_all === 'true';
  const order =
    {
      newest: 'm.enrolled_date DESC, s.full_name',
      oldest: 'm.enrolled_date, s.full_name',
      z_a: 's.full_name DESC',
    }[req.query.ordering] ?? 's.full_name';
  const rows = await query(
    `SELECT s.id, m.id AS student_group_id, s.full_name, s.phone_number, s.photo, s.is_archived,
            m.status, m.enrolled_date, m.activated_date AS active_from, m.frozen_date AS freeze_from,
            m.frozen_until, m.left_date, m.exit_reason_key, m.custom_days, m.come_back_date,
            CASE WHEN m.status = 'transferred' THEN m.left_date END AS transferred_date,
            r.name AS exit_reason,
            (SELECT COALESCE(sum(CASE WHEN tx.kind IN ('payment', 'transfer_in') THEN tx.amount
                                      ELSE -tx.amount END), 0)
               FROM transactions tx
              WHERE tx.student_id = s.id AND tx.group_id = m.group_id AND tx.deleted_at IS NULL
            )::bigint AS balance,
            (SELECT json_build_object('note', n.note, 'created_at', n.created_at,
                                      'created_by', NULLIF(concat_ws(' ', nu.first_name, nu.last_name), ''))
               FROM student_notes n LEFT JOIN users nu ON nu.id = n.author_id
              WHERE n.student_id = s.id AND NOT n.hide_preview
              ORDER BY n.created_at DESC LIMIT 1) AS last_note,
            (SELECT json_build_object('id', d.id,
                      'discount_type', CASE d.kind WHEN 'percent' THEN 'percentage' ELSE 'fixed' END,
                      'value', d.value, 'start_date', d.start_date, 'end_date', d.end_date)
               FROM discounts d
              WHERE d.student_id = s.id AND (d.group_id IS NULL OR d.group_id = m.group_id)
                AND d.deleted_at IS NULL AND d.is_active
                AND (d.end_date IS NULL OR d.end_date >= CURRENT_DATE)
              ORDER BY d.created_at DESC LIMIT 1) AS discount,
            (SELECT json_build_object('id', e.id, 'kind', e.kind, 'date', e.date)
               FROM scheduled_exits e
              WHERE e.membership_id = m.id AND e.applied_at IS NULL AND e.cancelled_at IS NULL
              LIMIT 1) AS scheduled_exit
       FROM group_students m
       JOIN students s ON s.id = m.student_id
       LEFT JOIN reasons r ON r.id = m.exit_reason_id
      WHERE m.group_id = $1
        AND ($2 OR (NOT s.is_archived AND (m.status IN ('trial', 'studying', 'frozen')
                                           OR (m.status = 'left' AND m.exit_reason_key = 'frozen'))))
      ORDER BY ${order}`,
    [group.id, showAll],
  );
  res.json({
    data: {
      students: rows.map((row) => ({ ...row, balance: Number(row.balance) })),
      days: group.days ?? [],
    },
  });
});

/** GET /management/groups/:id/export-excel/?show_all — guruh o'quvchilari ro'yxati */
groupsRouter.get('/:id/export-excel/', async (req, res) => {
  const group = await groupOr404(req);
  const showAll = req.query.show_all === 'true';
  const rows = await query(
    `SELECT s.full_name, s.phone_number, m.status, m.exit_reason_key, m.enrolled_date,
            m.activated_date,
            (SELECT c.contact_value FROM student_contacts c
              WHERE c.student_id = s.id AND c.contact_type = 'parent_phone_number') AS parent_phone,
            (SELECT COALESCE(sum(CASE WHEN tx.kind IN ('payment', 'transfer_in') THEN tx.amount
                                      ELSE -tx.amount END), 0)
               FROM transactions tx
              WHERE tx.student_id = s.id AND tx.group_id = m.group_id AND tx.deleted_at IS NULL
            )::bigint AS balance
       FROM group_students m JOIN students s ON s.id = m.student_id
      WHERE m.group_id = $1
        AND ($2 OR (NOT s.is_archived AND (m.status IN ('trial', 'studying', 'frozen')
                                           OR (m.status = 'left' AND m.exit_reason_key = 'frozen'))))
      ORDER BY s.full_name`,
    [group.id, showAll],
  );
  const h = headersOf(req.lang);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(group.name.slice(0, 31));
  sheet.columns = [
    { header: h.index, key: 'index', width: 6 },
    { header: h.full_name, key: 'full_name', width: 32 },
    { header: h.phone, key: 'phone', width: 18 },
    { header: h.parent_phone, key: 'parent_phone', width: 18 },
    { header: h.status, key: 'status', width: 14 },
    { header: h.enrolled_date, key: 'enrolled_date', width: 14 },
    { header: h.activated_date, key: 'activated_date', width: 14 },
    { header: h.group_balance, key: 'balance', width: 16, style: { numFmt: '#,##0' } },
  ];
  rows.forEach((row, index) => {
    const status =
      row.status === 'left' && row.exit_reason_key === 'frozen' ? 'frozen' : row.status;
    sheet.addRow({
      index: index + 1,
      full_name: row.full_name,
      phone: row.phone_number,
      parent_phone: row.parent_phone ?? '',
      status: h[`st_${status}`] ?? status,
      enrolled_date: dmy(row.enrolled_date),
      activated_date: dmy(row.activated_date),
      balance: Number(row.balance),
    });
  });
  styleHeader(sheet);
  await sendWorkbook(res, workbook, `${group.name}.xlsx`);
});

/** POST /management/groups/:id/import-students/ — multipart `file`: o'quvchilar shu guruhga */
groupsRouter.post('/:id/import-students/', singleFile(5 * 1024 * 1024), async (req, res) => {
  const group = await groupOr404(req);
  const result = await importStudentsFile(req, {
    forceGroup: { id: group.id, branch_id: group.branch_id },
  });
  await query(
    `INSERT INTO group_activities (organization_id, group_id, actor_id, action, payload)
       VALUES ($1, $2, $3, 'students_imported', $4)`,
    [req.user.organizationId, group.id, req.user.id, result.data],
  );
  res.json(result);
});
