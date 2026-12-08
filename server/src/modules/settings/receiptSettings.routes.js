/**
 * Kvitansiya sozlamalari (prod `/management/receipt-settings/`): qaysi maydonlar chop etiladi,
 * to'lovdan keyin avtomatik chop etish, qo'shimcha matn.
 */
import { Router } from 'express';
import { z } from 'zod';

import { queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { message } from '#src/utils/i18n.js';

export const receiptSettingsRouter = Router();
receiptSettingsRouter.use(requireAuth);

/** Prod standart qiymatlari (types chunk `D`) */
export const RECEIPT_DEFAULTS = {
  auto_print: true,
  show_logo: true,
  optional_image: null,
  optional_text: '',
  show_company_name: true,
  show_branch: true,
  show_student_name: true,
  show_student_phone: true,
  show_student_balance: true,
  show_group: true,
  show_course_price: true,
  show_teacher: true,
  show_payment_method: true,
  show_amount: true,
  show_payment_date: true,
  show_received_by: true,
  show_created_at: true,
};

const FLAGS = Object.keys(RECEIPT_DEFAULTS).filter(
  (key) => typeof RECEIPT_DEFAULTS[key] === 'boolean',
);

const updateSchema = z
  .object({
    ...Object.fromEntries(FLAGS.map((key) => [key, z.boolean()])),
    optional_text: z.string().trim().max(500),
  })
  .partial()
  .strict();

async function load(organizationId) {
  const row = await queryOne('SELECT settings FROM receipt_settings WHERE organization_id = $1', [
    organizationId,
  ]);
  return { ...RECEIPT_DEFAULTS, ...row?.settings };
}

/** GET /management/receipt-settings/ */
receiptSettingsRouter.get('/', async (req, res) => {
  res.json({ data: await load(req.user.organizationId) });
});

/** PATCH /management/receipt-settings/ — faqat yuborilgan maydonlar o'zgaradi */
receiptSettingsRouter.patch('/', async (req, res) => {
  const body = updateSchema.parse(req.body);
  const next = { ...(await load(req.user.organizationId)), ...body };
  await queryOne(
    `INSERT INTO receipt_settings (organization_id, settings) VALUES ($1, $2)
     ON CONFLICT (organization_id) DO UPDATE SET settings = EXCLUDED.settings, updated_at = now()`,
    [req.user.organizationId, next],
  );
  res.json({ message: message(req.lang, 'updated'), data: next });
});
