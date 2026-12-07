/**
 * Talaba bo'yicha eslatmalar (prod `/management/students/tasks/`): qo'ng'iroq, uchrashuv, xabar,
 * to'lov va boshqa. Yopishda natija yoziladi; "keyingisi" bilan yangi eslatma ochiladi.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { message } from '#src/utils/i18n.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { isUuid } from '#src/utils/request.js';

import { logActivity } from './activity.js';
import { findStudent } from './studentDetail.routes.js';

export const studentTasksRouter = Router();
studentTasksRouter.use(requireAuth);

const KINDS = ['call', 'meeting', 'message', 'other', 'payment'];

const TASK_SQL = `
  SELECT t.*, now() > t.due_at AND NOT t.is_done AS is_overdue,
         ru.id AS r_id, NULLIF(concat_ws(' ', ru.first_name, ru.last_name), '') AS r_name,
         ru.photo AS r_photo,
         cu.id AS c_id, NULLIF(concat_ws(' ', cu.first_name, cu.last_name), '') AS c_name,
         NULLIF(concat_ws(' ', au.first_name, au.last_name), '') AS author_name
    FROM student_tasks t
    LEFT JOIN users ru ON ru.id = t.responsible_id
    LEFT JOIN users cu ON cu.id = t.completed_by
    LEFT JOIN users au ON au.id = t.created_by`;

const serialize = (row) => ({
  id: row.id,
  student: row.student_id,
  kind: row.kind,
  text: row.text,
  due_at: row.due_at,
  is_done: row.is_done,
  is_overdue: row.is_overdue,
  result: row.result,
  responsible: row.r_id ? { id: row.r_id, full_name: row.r_name, avatar: row.r_photo } : null,
  completed_by: row.c_id ? { id: row.c_id, full_name: row.c_name } : null,
  completed_at: row.completed_at,
  created_by_name: row.author_name,
  created_at: row.created_at,
  can_complete: true,
  can_delete: true,
});

async function findTask(req) {
  if (!isUuid(req.params.taskId)) throw notFound();
  const row = await queryOne(
    `${TASK_SQL} WHERE t.id = $1 AND t.organization_id = $2 AND t.deleted_at IS NULL`,
    [req.params.taskId, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

const taskSchema = z.object({
  kind: z.enum(KINDS).default('other'),
  text: z.string().trim().max(2000).nullish(),
  due_at: z.string().datetime({ offset: true }),
  responsible_id: z.string().uuid().nullish(),
});

async function ensureUser(organizationId, id) {
  if (!id) return null;
  const user = await queryOne('SELECT id FROM users WHERE id = $1 AND organization_id = $2', [
    id,
    organizationId,
  ]);
  if (!user) throw badRequest();
  return user.id;
}

async function insertTask(client, req, studentId, body) {
  const {
    rows: [row],
  } = await client.query(
    `INSERT INTO student_tasks (organization_id, student_id, kind, text, due_at, responsible_id,
                                created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [
      req.user.organizationId,
      studentId,
      body.kind,
      body.text || null,
      body.due_at,
      await ensureUser(req.user.organizationId, body.responsible_id),
      req.user.id,
    ],
  );
  await logActivity(client, {
    organizationId: req.user.organizationId,
    studentId,
    actorId: req.user.id,
    action: 'task_created',
    payload: { kind: body.kind, text: body.text || null, due_at: body.due_at },
  });
  return row.id;
}

/** GET /management/students/tasks/?student_id= */
studentTasksRouter.get('/', async (req, res) => {
  const student = await findStudent(req.user.organizationId, req.query.student_id);
  const rows = await query(
    `${TASK_SQL} WHERE t.student_id = $1 AND t.deleted_at IS NULL
      ORDER BY t.is_done, t.due_at`,
    [student.id],
  );
  res.json({ data: rows.map(serialize) });
});

/** GET /management/students/tasks/assignees/?search= — mas'ul xodimlar */
studentTasksRouter.get('/assignees/', async (req, res) => {
  const search = String(req.query.search ?? '').trim();
  const rows = await query(
    `SELECT id, concat_ws(' ', first_name, last_name) AS full_name, photo AS avatar, role
       FROM users
      WHERE organization_id = $1 AND is_active
        AND ($2 = '' OR concat_ws(' ', first_name, last_name) ILIKE '%' || $2 || '%')
      ORDER BY first_name, last_name`,
    [req.user.organizationId, search],
  );
  res.json({ data: rows });
});

/** POST /management/students/tasks/ — { student, kind, text, due_at, responsible_id } */
studentTasksRouter.post('/', async (req, res) => {
  const body = taskSchema.extend({ student: z.string().uuid() }).parse(req.body);
  const student = await findStudent(req.user.organizationId, body.student);
  const id = await transaction((client) => insertTask(client, req, student.id, body));
  const row = await queryOne(`${TASK_SQL} WHERE t.id = $1`, [id]);
  res.status(201).json({ message: message(req.lang, 'task_created'), data: serialize(row) });
});

/** POST /management/students/tasks/:taskId/complete/ — { result, next? } */
studentTasksRouter.post('/:taskId/complete/', async (req, res) => {
  const task = await findTask(req);
  const body = z
    .object({ result: z.string().trim().min(1).max(2000), next: taskSchema.nullish() })
    .parse(req.body);
  await transaction(async (client) => {
    await client.query(
      `UPDATE student_tasks SET is_done = true, result = $2, completed_by = $3,
              completed_at = now() WHERE id = $1`,
      [task.id, body.result, req.user.id],
    );
    await logActivity(client, {
      organizationId: req.user.organizationId,
      studentId: task.student_id,
      actorId: req.user.id,
      action: 'task_completed',
      payload: { kind: task.kind, text: task.text, result: body.result },
    });
    if (body.next) await insertTask(client, req, task.student_id, body.next);
  });
  res.json({ message: message(req.lang, 'task_completed') });
});

/** POST /management/students/tasks/:taskId/reopen/ */
studentTasksRouter.post('/:taskId/reopen/', async (req, res) => {
  const task = await findTask(req);
  await query(
    `UPDATE student_tasks SET is_done = false, result = NULL, completed_by = NULL,
            completed_at = NULL WHERE id = $1`,
    [task.id],
  );
  res.json({ message: message(req.lang, 'updated') });
});

/** DELETE /management/students/tasks/:taskId/ */
studentTasksRouter.delete('/:taskId/', async (req, res) => {
  const task = await findTask(req);
  await query('UPDATE student_tasks SET deleted_at = now() WHERE id = $1', [task.id]);
  res.json({ message: message(req.lang, 'updated') });
});
