/**
 * Davomat jurnali amallari (prod): darsni boshqa kunga ko'chirish, bekor qilish / qaytarish,
 * dars mavzulari (`/management/lesson-topics/`) va vaqtinchalik ustoz (`/management/substitutions/`).
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { lessonDates } from '#src/modules/billing/billing.js';
import { logGroup } from '#src/modules/groups/groups.routes.js';
import { badRequest, HttpError, notFound } from '#src/utils/httpError.js';
import { message } from '#src/utils/i18n.js';
import { isUuid } from '#src/utils/request.js';

import { logAttendance } from './attendance.routes.js';
import { isLessonDay, loadChanges } from './lessonChanges.js';

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const uuid = z.string().uuid();
const optionalText = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => v || null);

async function groupOf(req, id) {
  if (!isUuid(id)) throw notFound();
  const group = await queryOne(
    `SELECT g.id, g.name, g.days, g.start_date, g.end_date, g.teacher_id,
            to_char(g.start_time, 'HH24:MI') AS start_time, to_char(g.end_time, 'HH24:MI') AS end_time
       FROM groups g WHERE g.id = $1 AND g.organization_id = $2`,
    [id, req.user.organizationId],
  );
  if (!group) throw notFound();
  return group;
}

const scheduled = (group, date) =>
  lessonDates(
    { days: group.days, group_start_date: group.start_date, group_end_date: group.end_date },
    date,
    date,
  ).length > 0;

async function isLesson(group, date) {
  const changes = await loadChanges(group.id, date, date);
  return { changes, lesson: isLessonDay(scheduled(group, date), date, changes) };
}

const actor = (req, groupId) => ({
  organizationId: req.user.organizationId,
  groupId,
  actorId: req.user.id,
});

/* ---------- /management/attendance/... ---------- */

export const lessonActionsRouter = Router();
lessonActionsRouter.use(requireAuth);

/** POST /management/attendance/reschedule/ — { group_id, from_date, to_date } */
lessonActionsRouter.post('/reschedule/', async (req, res) => {
  const body = z.object({ group_id: uuid, from_date: isoDate, to_date: isoDate }).parse(req.body);
  const group = await groupOf(req, body.group_id);
  if (body.from_date === body.to_date) throw badRequest();
  const from = await isLesson(group, body.from_date);
  if (!from.lesson || from.changes.canceled.has(body.from_date)) {
    throw badRequest('attendance_not_lesson');
  }
  const to = await isLesson(group, body.to_date);
  if (to.lesson) throw badRequest('lesson_exists');

  await transaction(async (client) => {
    // Avval ko'chirilgan dars yana ko'chirilsa — asl sanadagi yozuv yangilanadi
    const original = from.changes.movedTo.get(body.from_date) ?? body.from_date;
    await client.query(
      "DELETE FROM lesson_changes WHERE group_id = $1 AND date = $2 AND kind = 'rescheduled'",
      [group.id, original],
    );
    if (original !== body.to_date) {
      await client.query(
        `INSERT INTO lesson_changes (group_id, date, kind, to_date, created_by)
         VALUES ($1, $2, 'rescheduled', $3, $4)`,
        [group.id, original, body.to_date, req.user.id],
      );
    }
    await client.query(
      `UPDATE attendance SET date = $3
        WHERE group_id = $1 AND date = $2
          AND NOT EXISTS (SELECT 1 FROM attendance b
                           WHERE b.group_id = $1 AND b.date = $3 AND b.student_id = attendance.student_id)`,
      [group.id, body.from_date, body.to_date],
    );
    await client.query('UPDATE lesson_topics SET date = $3 WHERE group_id = $1 AND date = $2', [
      group.id,
      body.from_date,
      body.to_date,
    ]);
    await logAttendance(client, {
      groupId: group.id,
      date: body.from_date,
      action: 'lesson_moved',
      payload: { to: body.to_date },
      actorId: req.user.id,
    });
    await logGroup(client, {
      ...actor(req, group.id),
      action: 'lesson_rescheduled',
      payload: { from: body.from_date, to: body.to_date },
    });
  });
  res.json({ message: message(req.lang, 'lesson_rescheduled') });
});

/** POST /management/attendance/cancel/ — { group_id, date, reason? }: davomatlar o'chiriladi */
lessonActionsRouter.post('/cancel/', async (req, res) => {
  const body = z.object({ group_id: uuid, date: isoDate, reason: optionalText }).parse(req.body);
  const group = await groupOf(req, body.group_id);
  const { lesson, changes } = await isLesson(group, body.date);
  if (!lesson || changes.canceled.has(body.date)) throw badRequest('attendance_not_lesson');
  await transaction(async (client) => {
    await client.query(
      `INSERT INTO lesson_changes (group_id, date, kind, reason, created_by)
       VALUES ($1, $2, 'canceled', $3, $4)`,
      [group.id, body.date, body.reason, req.user.id],
    );
    await client.query('DELETE FROM attendance WHERE group_id = $1 AND date = $2', [
      group.id,
      body.date,
    ]);
    await logAttendance(client, {
      groupId: group.id,
      date: body.date,
      action: 'lesson_canceled',
      payload: { reason: body.reason },
      actorId: req.user.id,
    });
    await logGroup(client, {
      ...actor(req, group.id),
      action: 'lesson_canceled',
      payload: { date: body.date, note: body.reason },
    });
  });
  res.json({ message: message(req.lang, 'lesson_canceled') });
});

/** POST /management/attendance/uncancel/ — { group_id, date } */
lessonActionsRouter.post('/uncancel/', async (req, res) => {
  const body = z.object({ group_id: uuid, date: isoDate }).parse(req.body);
  const group = await groupOf(req, body.group_id);
  await transaction(async (client) => {
    const { rowCount } = await client.query(
      "DELETE FROM lesson_changes WHERE group_id = $1 AND date = $2 AND kind = 'canceled'",
      [group.id, body.date],
    );
    if (!rowCount) throw notFound();
    await logAttendance(client, {
      groupId: group.id,
      date: body.date,
      action: 'lesson_uncanceled',
      actorId: req.user.id,
    });
    await logGroup(client, {
      ...actor(req, group.id),
      action: 'lesson_uncanceled',
      payload: { date: body.date },
    });
  });
  res.json({ message: message(req.lang, 'lesson_uncanceled') });
});

/* ---------- /management/lesson-topics/ ---------- */

export const lessonTopicsRouter = Router();
lessonTopicsRouter.use(requireAuth);

/** GET /management/lesson-topics/?group_id&month=YYYY-MM */
lessonTopicsRouter.get('/', async (req, res) => {
  const group = await groupOf(req, req.query.group_id);
  const month = /^\d{4}-\d{2}$/.test(req.query.month ?? '') ? req.query.month : null;
  const rows = await query(
    `SELECT id, date, title FROM lesson_topics
      WHERE group_id = $1 AND ($2::text IS NULL OR to_char(date, 'YYYY-MM') = $2) ORDER BY date`,
    [group.id, month],
  );
  res.json({ data: rows });
});

const topicSchema = z.object({ title: z.string().trim().min(1).max(300) });

lessonTopicsRouter.post('/', async (req, res) => {
  const body = topicSchema.extend({ group: uuid, date: isoDate }).parse(req.body);
  const group = await groupOf(req, body.group);
  const row = await queryOne(
    `INSERT INTO lesson_topics (group_id, date, title, created_by) VALUES ($1, $2, $3, $4)
     ON CONFLICT (group_id, date) DO UPDATE SET title = EXCLUDED.title
     RETURNING id, date, title`,
    [group.id, body.date, body.title, req.user.id],
  );
  res.status(201).json({ data: row });
});

async function topicOf(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `SELECT t.id FROM lesson_topics t JOIN groups g ON g.id = t.group_id
      WHERE t.id = $1 AND g.organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

lessonTopicsRouter.patch('/:id/', async (req, res) => {
  const topic = await topicOf(req);
  const body = topicSchema.parse(req.body);
  const row = await queryOne(
    'UPDATE lesson_topics SET title = $2 WHERE id = $1 RETURNING id, date, title',
    [topic.id, body.title],
  );
  res.json({ data: row });
});

lessonTopicsRouter.delete('/:id/', async (req, res) => {
  const topic = await topicOf(req);
  await query('DELETE FROM lesson_topics WHERE id = $1', [topic.id]);
  res.status(204).end();
});

/* ---------- /management/substitutions/ ---------- */

export const substitutionsRouter = Router();
substitutionsRouter.use(requireAuth);

const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** Ustozning shu kuni shu vaqtdagi boshqa guruh darslari (ustma-ust tushish) */
async function overlapsOf(organizationId, teacherId, group, date) {
  if (!group.start_time) return [];
  const others = await query(
    `SELECT g.id, g.name, g.days, g.start_date, g.end_date,
            to_char(g.start_time, 'HH24:MI') AS start_time, to_char(g.end_time, 'HH24:MI') AS end_time
       FROM groups g
      WHERE g.organization_id = $1 AND g.id <> $2 AND g.status = 'active'
        AND (g.teacher_id = $3 OR g.second_teacher_id = $3)`,
    [organizationId, group.id, teacherId],
  );
  const start = toMinutes(group.start_time);
  const end = group.end_time ? toMinutes(group.end_time) : start + 60;
  const result = [];
  for (const other of others) {
    if (!other.start_time) continue;
    const { lesson, changes } = await isLesson(other, date);
    if (!lesson || changes.canceled.has(date)) continue;
    const otherStart = toMinutes(other.start_time);
    const otherEnd = other.end_time ? toMinutes(other.end_time) : otherStart + 60;
    if (otherStart < end && start < otherEnd) result.push({ id: other.id, name: other.name });
  }
  return result;
}

/**
 * POST /management/substitutions/ — { group_id, teacher_id, dates, reason?, overlap_decision? }
 * Ustoz shu vaqtda boshqa guruhda ham darsda bo'lsa va qaror berilmagan bo'lsa — 409.
 */
substitutionsRouter.post('/', async (req, res) => {
  const body = z
    .object({
      group_id: uuid,
      teacher_id: uuid,
      dates: z.array(isoDate).min(1),
      reason: optionalText,
      overlap_decision: z.enum(['here', 'other', 'both']).nullish(),
    })
    .parse(req.body);
  const group = await groupOf(req, body.group_id);
  const teacher = await queryOne(
    'SELECT id, full_name FROM teachers WHERE id = $1 AND organization_id = $2',
    [body.teacher_id, req.user.organizationId],
  );
  if (!teacher) throw badRequest();
  if (teacher.id === group.teacher_id) throw badRequest();

  for (const date of body.dates) {
    const overlaps = await overlapsOf(req.user.organizationId, teacher.id, group, date);
    if (overlaps.length && !body.overlap_decision) {
      throw new HttpError(409, 'teacher_overlap', {
        details: {
          code: 'teacher_overlap',
          teacher: teacher.full_name,
          date,
          group: group.name,
          others: overlaps.map((o) => o.name),
        },
      });
    }
  }
  await transaction(async (client) => {
    for (const date of body.dates) {
      await client.query(
        `INSERT INTO substitutions (group_id, teacher_id, date, reason, overlap_decision, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (group_id, date) DO UPDATE SET teacher_id = EXCLUDED.teacher_id,
           reason = EXCLUDED.reason, overlap_decision = EXCLUDED.overlap_decision`,
        [group.id, teacher.id, date, body.reason, body.overlap_decision ?? null, req.user.id],
      );
    }
    for (const date of body.dates) {
      await logAttendance(client, {
        groupId: group.id,
        date,
        action: 'substitute_set',
        payload: { name: teacher.full_name },
        actorId: req.user.id,
      });
    }
    await logGroup(client, {
      ...actor(req, group.id),
      action: 'substitute_assigned',
      payload: { name: teacher.full_name, dates: body.dates },
    });
  });
  res.status(201).json({ message: message(req.lang, 'substitute_assigned') });
});

async function substitutionOf(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `SELECT s.*, t.full_name AS teacher_name, g.name AS group_name,
            to_char(g.start_time, 'HH24:MI') AS start_time, to_char(g.end_time, 'HH24:MI') AS end_time
       FROM substitutions s JOIN groups g ON g.id = s.group_id JOIN teachers t ON t.id = s.teacher_id
      WHERE s.id = $1 AND g.organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

substitutionsRouter.delete('/:id/', async (req, res) => {
  const row = await substitutionOf(req);
  await transaction(async (client) => {
    await client.query('DELETE FROM substitutions WHERE id = $1', [row.id]);
    await logAttendance(client, {
      groupId: row.group_id,
      date: row.date,
      action: 'substitute_removed',
      payload: { name: row.teacher_name },
      actorId: req.user.id,
    });
    await logGroup(client, {
      ...actor(req, row.group_id),
      action: 'substitute_removed',
      payload: { name: row.teacher_name, date: row.date },
    });
  });
  res.json({ message: message(req.lang, 'substitute_removed') });
});

/** GET /management/substitutions/:id/overlap/ — ustma-ust tushish ma'lumoti va joriy qaror */
substitutionsRouter.get('/:id/overlap/', async (req, res) => {
  const row = await substitutionOf(req);
  const others = await overlapsOf(
    req.user.organizationId,
    row.teacher_id,
    { id: row.group_id, start_time: row.start_time, end_time: row.end_time },
    row.date,
  );
  res.json({
    data: {
      teacher: row.teacher_name,
      date: row.date,
      group: row.group_name,
      others: others.map((o) => o.name),
      decision: row.overlap_decision,
    },
  });
});

/** POST /management/substitutions/:id/overlap/ — { decision } */
substitutionsRouter.post('/:id/overlap/', async (req, res) => {
  const row = await substitutionOf(req);
  const body = z.object({ decision: z.enum(['here', 'other', 'both']) }).parse(req.body);
  await query('UPDATE substitutions SET overlap_decision = $2 WHERE id = $1', [
    row.id,
    body.decision,
  ]);
  res.json({ message: message(req.lang, 'substitute_assigned') });
});
