/**
 * Ma'lumotnomalar: to'lov usullari, tayyor sabablar (arxiv, muzlatish, qaytarish, ushlab qolish,
 * guruhdan chiqish), SMS shablonlari.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';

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
