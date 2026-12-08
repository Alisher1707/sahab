/**
 * Ma'lumotnomalar: to'lov usullari, tayyor sabablar (arxiv, muzlatish, qaytarish, ushlab qolish,
 * guruhdan chiqish), SMS shablonlari.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest } from '#src/utils/httpError.js';
import { branchParam } from '#src/utils/request.js';

export const referenceRouter = Router();
referenceRouter.use(requireAuth);

const REASON_KINDS = ['archive', 'freeze', 'refund', 'deduction', 'leave'];

/** GET /finance/payment-methods/ */
referenceRouter.get('/finance/payment-methods/', async (req, res) => {
  res.json({
    data: await query(
      `SELECT id, name FROM payment_methods WHERE organization_id = $1 AND is_active
        ORDER BY sort, name`,
      [req.user.organizationId],
    ),
  });
});

/** GET /management/reasons/?kind=refund */
referenceRouter.get('/management/reasons/', async (req, res) => {
  const kind = z.enum(REASON_KINDS).parse(req.query.kind);
  res.json({
    data: await query(
      'SELECT id, name FROM reasons WHERE organization_id = $1 AND kind = $2 ORDER BY sort, name',
      [req.user.organizationId, kind],
    ),
  });
});

/** POST /management/reasons/ — { kind, name } */
referenceRouter.post('/management/reasons/', async (req, res) => {
  const body = z
    .object({ kind: z.enum(REASON_KINDS), name: z.string().trim().min(1) })
    .parse(req.body);
  const row = await queryOne(
    `INSERT INTO reasons (organization_id, kind, name, sort)
     VALUES ($1, $2, $3, (SELECT COALESCE(max(sort), 0) + 1 FROM reasons
                           WHERE organization_id = $1 AND kind = $2))
     RETURNING id, name`,
    [req.user.organizationId, body.kind, body.name],
  );
  res.status(201).json({ data: row });
});

/** GET /notifications/sms-templates/ */
referenceRouter.get('/notifications/sms-templates/', async (req, res) => {
  res.json({
    data: await query(
      'SELECT id, name, text FROM sms_templates WHERE organization_id = $1 ORDER BY created_at',
      [req.user.organizationId],
    ),
  });
});

/* ---------- Kurslar, xonalar, ustozlar (guruh formasi uchun) ---------- */

/** GET /management/courses/ */
referenceRouter.get('/management/courses/', async (req, res) => {
  res.json({
    data: await query(
      `SELECT id, name, price, lessons_per_month, lesson_duration, course_duration
         FROM courses WHERE organization_id = $1 ORDER BY name`,
      [req.user.organizationId],
    ),
  });
});

/** POST /management/courses/ — tezkor qo'shish (guruh formasidan) */
referenceRouter.post('/management/courses/', async (req, res) => {
  const body = z
    .object({
      name: z.string().trim().min(1).max(100),
      price: z.coerce.number().int().nonnegative(),
      lesson_duration: z.coerce.number().int().positive().default(120),
      course_duration: z.coerce.number().int().positive().default(6),
    })
    .parse(req.body);
  const row = await queryOne(
    `INSERT INTO courses (organization_id, name, price, lesson_duration, course_duration)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, price, lessons_per_month, lesson_duration, course_duration`,
    [req.user.organizationId, body.name, body.price, body.lesson_duration, body.course_duration],
  );
  res.status(201).json({ data: row });
});

/** GET /management/rooms/?branch= */
referenceRouter.get('/management/rooms/', async (req, res) => {
  res.json({
    data: await query(
      `SELECT r.id, r.name, r.capacity, r.branch_id AS branch FROM rooms r
         JOIN branches b ON b.id = r.branch_id
        WHERE b.organization_id = $1 AND ($2::uuid IS NULL OR r.branch_id = $2)
        ORDER BY r.name`,
      [req.user.organizationId, branchParam(req.query.branch)],
    ),
  });
});

referenceRouter.post('/management/rooms/', async (req, res) => {
  const body = z
    .object({
      name: z.string().trim().min(1).max(100),
      capacity: z.coerce.number().int().nonnegative().default(0),
      branch: z.string().uuid(),
    })
    .parse(req.body);
  const branch = await queryOne('SELECT id FROM branches WHERE id = $1 AND organization_id = $2', [
    body.branch,
    req.user.organizationId,
  ]);
  if (!branch) throw badRequest();
  const row = await queryOne(
    `INSERT INTO rooms (branch_id, name, capacity) VALUES ($1, $2, $3)
     RETURNING id, name, capacity, branch_id AS branch`,
    [branch.id, body.name, body.capacity],
  );
  res.status(201).json({ data: row });
});

/** GET /management/teachers/?branch= */
referenceRouter.get('/management/teachers/', async (req, res) => {
  res.json({
    data: await query(
      `SELECT id, full_name, phone_number, branch_id AS branch FROM teachers
        WHERE organization_id = $1 AND ($2::uuid IS NULL OR branch_id IS NULL OR branch_id = $2)
        ORDER BY full_name`,
      [req.user.organizationId, branchParam(req.query.branch)],
    ),
  });
});

referenceRouter.post('/management/teachers/', async (req, res) => {
  const body = z
    .object({
      full_name: z.string().trim().min(1).max(100),
      phone_number: z.string().trim().nullish(),
      branch: z.string().uuid().nullish(),
    })
    .parse(req.body);
  const row = await queryOne(
    `INSERT INTO teachers (organization_id, branch_id, full_name, phone_number)
     VALUES ($1, $2, $3, $4) RETURNING id, full_name, phone_number, branch_id AS branch`,
    [req.user.organizationId, body.branch ?? null, body.full_name, body.phone_number || null],
  );
  res.status(201).json({ data: row });
});
