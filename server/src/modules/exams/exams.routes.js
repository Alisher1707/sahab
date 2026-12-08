/**
 * Imtihonlar (prod `/management/exams/`): guruh imtihonlari, natijalarni kiritish va
 * "tugallangan" deb belgilash. Holat: completed / canceled — qo'lda, aks holda sanadan.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { logGroup } from '#src/modules/groups/groups.routes.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { message } from '#src/utils/i18n.js';
import { isUuid, todayIso } from '#src/utils/request.js';

export const examsRouter = Router();
examsRouter.use(requireAuth);

const ACTIVE = "('trial', 'studying', 'frozen')";

const EXAM_SQL = `
  SELECT e.id, e.group_id AS "group", g.name AS group_name, e.name, e.date, e.max_score,
         e.passing_score, e.description, e.status AS stored_status, e.created_at,
         (SELECT count(*) FROM group_students m
           WHERE m.group_id = e.group_id AND m.enrolled_date <= e.date
             AND (m.status IN ${ACTIVE} OR m.left_date > e.date))::int AS participants_count,
         (SELECT count(*) FROM exam_results r WHERE r.exam_id = e.id AND r.attended)::int
           AS exam_participants_count,
         (SELECT round(avg(r.score), 1) FROM exam_results r
           WHERE r.exam_id = e.id AND r.attended AND r.score IS NOT NULL) AS average_score
    FROM exams e JOIN groups g ON g.id = e.group_id`;

function serialize(row) {
  const today = todayIso();
  return {
    id: row.id,
    group: row.group,
    group_name: row.group_name,
    name: row.name,
    date: row.date,
    max_score: Number(row.max_score),
    passing_score: Number(row.passing_score),
    description: row.description,
    status: row.stored_status ?? (row.date > today ? 'scheduled' : 'in_progress'),
    participants_count: row.participants_count,
    exam_participants_count: row.exam_participants_count,
    average_score: row.average_score === null ? null : Number(row.average_score),
    created_at: row.created_at,
  };
}

async function groupOf(req, id) {
  if (!isUuid(id)) throw notFound();
  const group = await queryOne('SELECT id FROM groups WHERE id = $1 AND organization_id = $2', [
    id,
    req.user.organizationId,
  ]);
  if (!group) throw notFound();
  return group;
}

async function examOf(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(`${EXAM_SQL} WHERE e.id = $1 AND g.organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  if (!row) throw notFound();
  return row;
}

/** GET /management/exams/?group= */
examsRouter.get('/', async (req, res) => {
  const group = await groupOf(req, req.query.group);
  const rows = await query(`${EXAM_SQL} WHERE e.group_id = $1 ORDER BY e.date DESC`, [group.id]);
  res.json({ data: rows.map(serialize) });
});

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const examSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    date: isoDate,
    max_score: z.coerce.number().positive(),
    passing_score: z.coerce.number().nonnegative(),
    description: z
      .string()
      .trim()
      .nullish()
      .transform((v) => v || null),
  })
  .refine((e) => e.passing_score <= e.max_score, { path: ['passing_score'] });

examsRouter.post('/', async (req, res) => {
  const body = examSchema.and(z.object({ group: z.string().uuid() })).parse(req.body);
  const group = await groupOf(req, body.group);
  const id = await transaction(async (client) => {
    const {
      rows: [row],
    } = await client.query(
      `INSERT INTO exams (group_id, name, date, max_score, passing_score, description, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        group.id,
        body.name,
        body.date,
        body.max_score,
        body.passing_score,
        body.description,
        req.user.id,
      ],
    );
    await logGroup(client, {
      organizationId: req.user.organizationId,
      groupId: group.id,
      actorId: req.user.id,
      action: 'exam_created',
      payload: { name: body.name, date: body.date },
    });
    return row.id;
  });
  res.status(201).json({ data: serialize(await queryOne(`${EXAM_SQL} WHERE e.id = $1`, [id])) });
});

examsRouter.get('/:id/', async (req, res) => {
  res.json({ data: serialize(await examOf(req)) });
});

/** PATCH /management/exams/:id/ — maydonlar yoki { status: completed | canceled | null } */
examsRouter.patch('/:id/', async (req, res) => {
  const exam = await examOf(req);
  const current = {
    name: exam.name,
    date: exam.date,
    max_score: Number(exam.max_score),
    passing_score: Number(exam.passing_score),
    description: exam.description,
  };
  const body = examSchema.parse({ ...current, ...req.body });
  const status =
    'status' in req.body
      ? z.enum(['completed', 'canceled']).nullable().parse(req.body.status)
      : exam.stored_status;
  await query(
    `UPDATE exams SET name = $2, date = $3, max_score = $4, passing_score = $5, description = $6,
            status = $7 WHERE id = $1`,
    [exam.id, body.name, body.date, body.max_score, body.passing_score, body.description, status],
  );
  res.json({
    message: message(req.lang, 'updated'),
    data: serialize(await queryOne(`${EXAM_SQL} WHERE e.id = $1`, [exam.id])),
  });
});

examsRouter.delete('/:id/', async (req, res) => {
  const exam = await examOf(req);
  await transaction(async (client) => {
    await client.query('DELETE FROM exams WHERE id = $1', [exam.id]);
    await logGroup(client, {
      organizationId: req.user.organizationId,
      groupId: exam.group,
      actorId: req.user.id,
      action: 'exam_deleted',
      payload: { name: exam.name },
    });
  });
  res.status(204).end();
});

/** GET /management/exams/:id/results/ — imtihon sanasida guruhda bo'lgan o'quvchilar */
examsRouter.get('/:id/results/', async (req, res) => {
  const exam = await examOf(req);
  const rows = await query(
    `SELECT s.id AS student_id, s.full_name, s.photo, r.score, COALESCE(r.attended, false) AS attended
       FROM students s
       LEFT JOIN exam_results r ON r.exam_id = $1 AND r.student_id = s.id
      WHERE s.id IN (
              SELECT m.student_id FROM group_students m
               WHERE m.group_id = $2 AND m.enrolled_date <= $3
                 AND (m.status IN ${ACTIVE} OR m.left_date > $3))
         OR r.student_id IS NOT NULL
      ORDER BY s.full_name`,
    [exam.id, exam.group, exam.date],
  );
  res.json({
    data: rows.map((row) => ({ ...row, score: row.score === null ? null : Number(row.score) })),
  });
});

/** POST /management/exams/:id/results/ — { results: [{ student_id, score, attended }] } */
examsRouter.post('/:id/results/', async (req, res) => {
  const exam = await examOf(req);
  const body = z
    .object({
      results: z.array(
        z.object({
          student_id: z.string().uuid(),
          score: z.coerce.number().nonnegative().nullable(),
          attended: z.boolean(),
        }),
      ),
    })
    .parse(req.body);
  if (body.results.some((r) => r.score !== null && r.score > Number(exam.max_score))) {
    throw badRequest('validation_error');
  }
  await transaction(async (client) => {
    for (const result of body.results) {
      await client.query(
        `INSERT INTO exam_results (exam_id, student_id, score, attended)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (exam_id, student_id) DO UPDATE
           SET score = EXCLUDED.score, attended = EXCLUDED.attended, updated_at = now()`,
        [exam.id, result.student_id, result.attended ? result.score : null, result.attended],
      );
    }
  });
  res.json({ message: message(req.lang, 'updated') });
});
