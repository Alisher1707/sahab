/**
 * Chegirmalar (prod `/finance/discounts/`): guruh yoki talaba bo'yicha ro'yxat, yaratish,
 * tahrirlash (faol/nofaol), o'chirish. Joriy oy yechuvi chegirmaga qarab qayta hisoblanadi.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { recalcCurrentCharge } from '#src/modules/billing/billing.js';
import { logActivity } from '#src/modules/students/activity.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { message } from '#src/utils/i18n.js';
import { isUuid } from '#src/utils/request.js';

export const discountsRouter = Router();
discountsRouter.use(requireAuth);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const uuid = z.string().uuid();

const SQL = `
  SELECT d.id, d.student_id AS student, s.full_name AS student_name, d.group_id AS "group",
         g.name AS group_name,
         CASE d.kind WHEN 'percent' THEN 'percentage' ELSE 'fixed_per_month' END AS discount_type,
         d.value, d.start_date, d.end_date, d.comment, d.is_active, d.created_at,
         NULLIF(concat_ws(' ', u.first_name, u.last_name), '') AS created_by_name,
         NULL::json AS condition,
         NOT EXISTS (SELECT 1 FROM group_students m
                      WHERE m.student_id = d.student_id AND m.group_id = d.group_id
                        AND m.status IN ('trial', 'studying', 'frozen')) AS membership_closed
    FROM discounts d
    JOIN students s ON s.id = d.student_id
    LEFT JOIN groups g ON g.id = d.group_id
    LEFT JOIN users u ON u.id = d.created_by`;

/** GET /finance/discounts/?group_id | ?student_id */
discountsRouter.get('/', async (req, res) => {
  const groupId = isUuid(req.query.group_id) ? req.query.group_id : null;
  const studentId = isUuid(req.query.student_id) ? req.query.student_id : null;
  if (!groupId && !studentId) throw badRequest();
  const rows = await query(
    `${SQL} WHERE s.organization_id = $1 AND d.deleted_at IS NULL
        AND ($2::uuid IS NULL OR d.group_id = $2) AND ($3::uuid IS NULL OR d.student_id = $3)
      ORDER BY d.created_at DESC`,
    [req.user.organizationId, groupId, studentId],
  );
  res.json({ data: rows.map((row) => ({ ...row, value: Number(row.value) })) });
});

async function membershipOf(organizationId, studentId, groupId) {
  const row = await queryOne(
    `SELECT m.id FROM group_students m JOIN students s ON s.id = m.student_id
      WHERE m.student_id = $1 AND m.group_id = $2 AND s.organization_id = $3
      ORDER BY m.enrolled_date DESC LIMIT 1`,
    [studentId, groupId, organizationId],
  );
  if (!row) throw badRequest();
  return row.id;
}

const log = (client, req, studentId, action, payload) =>
  logActivity(client, {
    organizationId: req.user.organizationId,
    studentId,
    actorId: req.user.id,
    action,
    payload,
  });

const createSchema = z
  .object({
    student: uuid,
    group: uuid,
    discount_type: z.enum(['percentage', 'fixed', 'fixed_per_month']),
    value: z.coerce.number().nonnegative(),
    start_date: isoDate,
    end_date: isoDate.nullish(),
    comment: z
      .string()
      .trim()
      .nullish()
      .transform((v) => v || null),
  })
  .refine((d) => d.discount_type !== 'percentage' || (d.value > 0 && d.value <= 100), {
    path: ['value'],
  })
  .refine((d) => !d.end_date || d.end_date >= d.start_date, { path: ['end_date'] });

/** POST /finance/discounts/ — talabaning shu guruhdagi oldingi chegirmasi almashtiriladi */
discountsRouter.post('/', async (req, res) => {
  const body = createSchema.parse(req.body);
  const membershipId = await membershipOf(req.user.organizationId, body.student, body.group);
  const id = await transaction(async (client) => {
    await client.query(
      `UPDATE discounts SET deleted_at = now()
        WHERE student_id = $1 AND group_id = $2 AND deleted_at IS NULL`,
      [body.student, body.group],
    );
    const {
      rows: [row],
    } = await client.query(
      `INSERT INTO discounts (student_id, group_id, kind, value, start_date, end_date, comment, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [
        body.student,
        body.group,
        body.discount_type === 'percentage' ? 'percent' : 'amount',
        body.value,
        body.start_date,
        body.end_date ?? null,
        body.comment,
        req.user.id,
      ],
    );
    await recalcCurrentCharge(client, membershipId, req.user.id);
    await log(client, req, body.student, 'discount_created', {
      group: body.group,
      discount_type: body.discount_type === 'percentage' ? 'percentage' : 'fixed',
      value: body.value,
    });
    return row.id;
  });
  res.status(201).json({
    message: message(req.lang, 'updated'),
    data: await queryOne(`${SQL} WHERE d.id = $1`, [id]),
  });
});

async function discountOf(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `${SQL} WHERE d.id = $1 AND s.organization_id = $2 AND d.deleted_at IS NULL`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

/** PATCH /finance/discounts/:id/ — { value?, start_date?, end_date?, comment?, is_active? } */
discountsRouter.patch('/:id/', async (req, res) => {
  const discount = await discountOf(req);
  const body = z
    .object({
      value: z.coerce.number().nonnegative().optional(),
      start_date: isoDate.optional(),
      end_date: isoDate.nullish(),
      comment: z.string().trim().nullish(),
      is_active: z.boolean().optional(),
    })
    .parse(req.body);
  if (discount.discount_type === 'percentage' && body.value !== undefined) {
    if (body.value <= 0 || body.value > 100) throw badRequest('validation_error');
  }
  await transaction(async (client) => {
    await client.query(
      `UPDATE discounts SET value = COALESCE($2, value), start_date = COALESCE($3, start_date),
              end_date = CASE WHEN $4 THEN $5::date ELSE end_date END,
              comment = CASE WHEN $6 THEN $7 ELSE comment END,
              is_active = COALESCE($8, is_active)
        WHERE id = $1`,
      [
        discount.id,
        body.value ?? null,
        body.start_date ?? null,
        'end_date' in body,
        body.end_date ?? null,
        'comment' in body,
        body.comment || null,
        body.is_active ?? null,
      ],
    );
    if (discount.group) {
      const membershipId = await membershipOf(
        req.user.organizationId,
        discount.student,
        discount.group,
      );
      await recalcCurrentCharge(client, membershipId, req.user.id);
    }
    await log(client, req, discount.student, 'discount_updated', { group: discount.group });
  });
  res.json({
    message: message(req.lang, 'updated'),
    data: await queryOne(`${SQL} WHERE d.id = $1`, [discount.id]),
  });
});

/** DELETE /finance/discounts/:id/?recalculate=false */
discountsRouter.delete('/:id/', async (req, res) => {
  const discount = await discountOf(req);
  const recalculate = req.query.recalculate !== 'false';
  await transaction(async (client) => {
    await client.query('UPDATE discounts SET deleted_at = now() WHERE id = $1', [discount.id]);
    if (recalculate && discount.group && !discount.membership_closed) {
      const membershipId = await membershipOf(
        req.user.organizationId,
        discount.student,
        discount.group,
      );
      await recalcCurrentCharge(client, membershipId, req.user.id);
    }
    await log(client, req, discount.student, 'discount_deleted', { group: discount.group });
  });
  res.status(204).end();
});
