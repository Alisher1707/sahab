/**
 * Talaba moliyasi (prod `/finance/students/:id/...`): to'lovlar, qaytarish, qarz, ushlab qolish,
 * guruhlar va talabalar o'rtasida o'tkazish, chegirmalar.
 * Hammasi `transactions` daftariga yoziladi; balans — kirimlar va chiqimlar yig'indisi.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { logActivity } from '#src/modules/students/activity.js';
import { findStudent } from '#src/modules/students/studentDetail.routes.js';
import { badRequest, HttpError, notFound } from '#src/utils/httpError.js';
import { message } from '#src/utils/i18n.js';
import { isUuid, todayIso } from '#src/utils/request.js';
import { saveUpload, singleFile, uploadPath } from '#src/utils/upload.js';

import { recalcCurrentCharge } from '#src/modules/billing/billing.js';

import { loadHistory, recordVersion, rememberOriginal } from './history.js';

export const studentFinanceRouter = Router({ mergeParams: true });
studentFinanceRouter.use(requireAuth);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const uuid = z.string().uuid();
const amount = z.coerce.number().int().positive();
const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((v) => v || null);
const optionalUuid = z
  .string()
  .nullish()
  .transform((v) => (v ? v : null))
  .pipe(uuid.nullable());

/** Daftar turi → prod `kind` (o'tkazmalar bitta "transfer" turida, belgisi bilan) */
const PUBLIC_KIND = { transfer_in: 'transfer', transfer_out: 'transfer' };
const INCOME = new Set(['payment', 'transfer_in']);

const PAYMENT_SQL = `
  SELECT tx.id, tx.kind AS ledger_kind, tx.amount, tx.date, tx.comment AS note,
         tx.group_id AS "group", g.name AS group_name, tx.payment_method_id AS payment_method,
         pm.name AS payment_method_name, tx.reason_id, r.name AS reason_name, tx.related_id,
         tx.created_by AS received_by, concat_ws(' ', u.first_name, u.last_name) AS received_by_name,
         tx.created_at, tx.updated_at,
         NULLIF(concat_ws(' ', uu.first_name, uu.last_name), '') AS updated_by_name
    FROM transactions tx
    LEFT JOIN groups g ON g.id = tx.group_id
    LEFT JOIN payment_methods pm ON pm.id = tx.payment_method_id
    LEFT JOIN reasons r ON r.id = tx.reason_id
    LEFT JOIN users u ON u.id = tx.created_by
    LEFT JOIN users uu ON uu.id = tx.updated_by`;

function serializePayment(row) {
  const kind = PUBLIC_KIND[row.ledger_kind] ?? row.ledger_kind;
  return {
    id: row.id,
    kind,
    direction:
      row.ledger_kind === 'transfer_in' ? 'in' : row.ledger_kind === 'transfer_out' ? 'out' : null,
    amount: row.amount,
    signed_amount: INCOME.has(row.ledger_kind) ? row.amount : -row.amount,
    date: row.date,
    note: row.note,
    group: row.group,
    group_name: row.group_name,
    payment_method: row.payment_method,
    payment_method_name: row.payment_method_name,
    refund_reason_id: row.ledger_kind === 'refund' ? row.reason_id : null,
    refund_reason_name: row.ledger_kind === 'refund' ? row.reason_name : null,
    deduction_reason_id: row.ledger_kind === 'deduction' ? row.reason_id : null,
    deduction_reason_name: row.ledger_kind === 'deduction' ? row.reason_name : null,
    related_id: row.related_id,
    received_by: row.received_by,
    received_by_name: row.received_by_name || null,
    created_at: row.created_at,
    updated_by_name: row.updated_by_name ?? null,
    updated_at: row.updated_at ?? null,
    history: (row.history ?? []).map((version) => ({
      reason: version.reason,
      at: version.at,
      actor_name: version.actor_name,
      kind: PUBLIC_KIND[version.kind] ?? version.kind,
      amount: Number(version.amount),
      signed_amount: INCOME.has(version.kind) ? Number(version.amount) : -Number(version.amount),
      group: version.group,
      group_name: version.group_name,
      date: version.date,
      payment_method_name: version.payment_method_name,
      received_by_name: row.received_by_name || null,
      note: version.note,
    })),
    proofs: row.proofs ?? [],
    can_attach_proof: INCOME.has(row.ledger_kind) || row.ledger_kind === 'refund',
  };
}

/** To'lovlarga cheklarni biriktiradi (prod proofs[]) */
async function withProofs(rows, userId) {
  if (!rows.length) return rows;
  const proofs = await query(
    `SELECT p.id, p.transaction_id, p.file_name, p.mime_type, p.size, p.created_at, p.uploaded_by,
            concat_ws(' ', u.first_name, u.last_name) AS uploaded_by_name
       FROM payment_proofs p
       LEFT JOIN users u ON u.id = p.uploaded_by
      WHERE p.transaction_id = ANY($1) AND p.deleted_at IS NULL
      ORDER BY p.created_at`,
    [rows.map((r) => r.id)],
  );
  const byTx = Map.groupBy(proofs, (p) => p.transaction_id);
  const history = await loadHistory(rows.map((r) => r.id));
  return rows.map((row) => ({
    ...row,
    history: history.get(row.id) ?? [],
    proofs: (byTx.get(row.id) ?? []).map((p) => serializeProof(p, userId)),
  }));
}

export const serializeProof = (p) => ({
  id: p.id,
  file_name: p.file_name,
  is_pdf: p.mime_type === 'application/pdf',
  size: p.size,
  source: 'manual',
  verdict: 'unchecked',
  read: {},
  shared_count: 1,
  uploaded_by_name: p.uploaded_by_name || null,
  created_at: p.created_at,
  can_delete: true,
});

async function studentOf(req) {
  return findStudent(req.user.organizationId, req.params.studentId);
}

/** Guruh talabaga tegishli (a'zoligi bor) ekanini tekshiradi */
function groupOf(student, groupId) {
  if (!groupId) return null;
  const member = student.groups_data.find((m) => m.group === groupId);
  if (!member) throw badRequest();
  return member;
}

async function ensureRef(table, id, organizationId, extra = '') {
  if (!id) return null;
  const row = await queryOne(
    `SELECT id FROM ${table} WHERE id = $1 AND organization_id = $2 ${extra}`,
    [id, organizationId],
  );
  if (!row) throw badRequest();
  return row.id;
}

async function insertTx(client, req, student, values) {
  const {
    rows: [row],
  } = await client.query(
    `INSERT INTO transactions (organization_id, branch_id, student_id, group_id, kind, amount,
                               payment_method_id, reason_id, related_id, date, comment, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
    [
      req.user.organizationId,
      student.branch,
      student.id,
      values.group ?? null,
      values.kind,
      values.amount,
      values.payment_method ?? null,
      values.reason ?? null,
      values.related_id ?? null,
      values.date ?? todayIso(),
      values.note ?? null,
      req.user.id,
    ],
  );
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

/** GET /finance/students/:id/payments/?kind=payment */
studentFinanceRouter.get('/payments/', async (req, res) => {
  const student = await studentOf(req);
  const kind = req.query.kind ? String(req.query.kind) : null;
  const kinds = kind === 'transfer' ? ['transfer_in', 'transfer_out'] : kind ? [kind] : null;
  const rows = await query(
    `${PAYMENT_SQL}
      WHERE tx.student_id = $1 AND tx.deleted_at IS NULL AND ($2::text[] IS NULL OR tx.kind = ANY($2))
      ORDER BY tx.date DESC, tx.created_at DESC`,
    [student.id, kinds],
  );
  res.json({ data: (await withProofs(rows, req.user.id)).map(serializePayment) });
});

const paymentSchema = z.object({
  kind: z.enum(['payment', 'refund']).default('payment'),
  amount,
  date: isoDate.optional(),
  payment_method: optionalUuid,
  group: optionalUuid,
  note: optionalText,
  refund_reason: optionalUuid,
});

/** POST /finance/students/:id/payments/ — to'lov yoki qaytarish */
studentFinanceRouter.post('/payments/', async (req, res) => {
  const body = paymentSchema.parse(req.body);
  const student = await studentOf(req);
  const orgId = req.user.organizationId;
  groupOf(student, body.group);
  if (!body.payment_method) throw badRequest('validation_error');
  await ensureRef('payment_methods', body.payment_method, orgId);
  const reason = await ensureRef('reasons', body.refund_reason, orgId, "AND kind = 'refund'");

  const id = await transaction(async (client) => {
    const txId = await insertTx(client, req, student, {
      ...body,
      reason: body.kind === 'refund' ? reason : null,
    });
    await log(
      client,
      req,
      student.id,
      body.kind === 'refund' ? 'refund_created' : 'payment_created',
      {
        amount: body.amount,
        group: body.group,
      },
    );
    return txId;
  });
  const row = await queryOne(`${PAYMENT_SQL} WHERE tx.id = $1`, [id]);
  res.status(201).json({ data: serializePayment(row) });
});

async function findTx(req, student) {
  if (!isUuid(req.params.paymentId)) throw notFound();
  const row = await queryOne(
    `${PAYMENT_SQL} WHERE tx.id = $1 AND tx.student_id = $2 AND tx.deleted_at IS NULL`,
    [req.params.paymentId, student.id],
  );
  if (!row) throw notFound();
  return row;
}

const paymentUpdate = z.object({
  amount: amount.optional(),
  date: isoDate.optional(),
  payment_method: optionalUuid.optional(),
  group: optionalUuid.optional(),
  note: optionalText.optional(),
  refund_reason: optionalUuid.optional(),
  deduction_reason: optionalUuid.optional(),
});

/** PATCH /finance/students/:id/payments/:paymentId/ */
studentFinanceRouter.patch('/payments/:paymentId/', async (req, res) => {
  const student = await studentOf(req);
  const tx = await findTx(req, student);
  const body = paymentUpdate.parse(req.body);
  if (body.group) groupOf(student, body.group);
  if (body.payment_method) {
    await ensureRef('payment_methods', body.payment_method, req.user.organizationId);
  }
  // Qaytarish / ushlab qolish sababi (faqat o'sha turdagi yozuvda)
  const reasonKind =
    tx.ledger_kind === 'refund' ? 'refund' : tx.ledger_kind === 'deduction' ? 'deduction' : null;
  const reasonValue = reasonKind ? body[`${reasonKind}_reason`] : undefined;
  if (reasonValue) {
    await ensureRef('reasons', reasonValue, req.user.organizationId, `AND kind = '${reasonKind}'`);
  }
  await transaction(async (client) => {
    await rememberOriginal(client, tx.id);
    await client.query(
      `UPDATE transactions SET amount = COALESCE($2, amount), date = COALESCE($3, date),
              payment_method_id = CASE WHEN $4 THEN $5::uuid ELSE payment_method_id END,
              group_id = CASE WHEN $6 THEN $7::uuid ELSE group_id END,
              comment = CASE WHEN $8 THEN $9 ELSE comment END,
              reason_id = CASE WHEN $10 THEN $11::uuid ELSE reason_id END
        WHERE id = $1`,
      [
        tx.id,
        body.amount ?? null,
        body.date ?? null,
        'payment_method' in body,
        body.payment_method ?? null,
        'group' in body,
        body.group ?? null,
        'note' in body,
        body.note ?? null,
        reasonValue !== undefined,
        reasonValue ?? null,
      ],
    );
    await recordVersion(client, tx.id, 'edit', req.user.id);
    // O'tkazmaning ikkinchi tomoni ham shu summaga o'zgaradi
    if (tx.related_id && body.amount && body.amount !== Number(tx.amount)) {
      await rememberOriginal(client, tx.related_id);
      await client.query('UPDATE transactions SET amount = $2 WHERE id = $1', [
        tx.related_id,
        body.amount,
      ]);
      await recordVersion(client, tx.related_id, 'edit', req.user.id);
    }
    await log(client, req, student.id, 'payment_edited', {
      kind: tx.ledger_kind,
      from: tx.amount,
      amount: body.amount ?? tx.amount,
    });
  });
  const [row] = await withProofs(await query(`${PAYMENT_SQL} WHERE tx.id = $1`, [tx.id]));
  res.json({ data: serializePayment(row) });
});

/** DELETE /finance/students/:id/payments/:paymentId/ (o'tkazmaning juftligi ham o'chadi) */
studentFinanceRouter.delete('/payments/:paymentId/', async (req, res) => {
  const student = await studentOf(req);
  const tx = await findTx(req, student);
  await transaction(async (client) => {
    await client.query(
      `UPDATE transactions SET deleted_at = now()
        WHERE id = $1 OR ($2::uuid IS NOT NULL AND (id = $2 OR related_id = $1))`,
      [tx.id, tx.related_id],
    );
    await log(client, req, student.id, 'payment_deleted', {
      kind: tx.ledger_kind,
      amount: tx.amount,
    });
  });
  res.status(204).end();
});

const debtSchema = z.object({
  amount,
  note: z.string().trim().min(1),
  date: isoDate.optional(),
  group: optionalUuid,
});

/** POST /finance/students/:id/debts/ — qo'lda qarz yozish */
studentFinanceRouter.post('/debts/', async (req, res) => {
  const body = debtSchema.parse(req.body);
  const student = await studentOf(req);
  groupOf(student, body.group);
  await transaction(async (client) => {
    await insertTx(client, req, student, { ...body, kind: 'debt' });
    await log(client, req, student.id, 'debt_created', { amount: body.amount, group: body.group });
  });
  res.status(201).json({ ok: true });
});

const deductionSchema = z.object({
  amount,
  group: optionalUuid,
  deduction_reason: optionalUuid,
  note: optionalText,
  date: isoDate.optional(),
});

/** POST /finance/students/:id/deductions/ — balansdan ushlab qolish */
studentFinanceRouter.post('/deductions/', async (req, res) => {
  const body = deductionSchema.parse(req.body);
  const student = await studentOf(req);
  groupOf(student, body.group);
  const reason = await ensureRef(
    'reasons',
    body.deduction_reason,
    req.user.organizationId,
    "AND kind = 'deduction'",
  );
  await transaction(async (client) => {
    await insertTx(client, req, student, { ...body, kind: 'deduction', reason });
    await log(client, req, student.id, 'deduction_created', {
      amount: body.amount,
      group: body.group,
    });
  });
  res.status(201).json({ ok: true });
});

/** POST /finance/students/:id/payments/:paymentId/transfer/ — to'lovni boshqa guruhga o'tkazish */
studentFinanceRouter.post('/payments/:paymentId/transfer/', async (req, res) => {
  const body = z.object({ to_group: uuid, amount }).parse(req.body);
  const student = await studentOf(req);
  const tx = await findTx(req, student);
  if (tx.ledger_kind !== 'payment') throw badRequest();
  if (body.amount > tx.amount) throw new HttpError(400, 'insufficient_balance');
  if (body.to_group === tx.group) throw badRequest();
  groupOf(student, body.to_group);

  await transaction(async (client) => {
    const out = await insertTx(client, req, student, {
      kind: 'transfer_out',
      amount: body.amount,
      group: tx.group,
      note: tx.group_name ? `→ ${tx.group_name}` : null,
    });
    const target = student.groups_data.find((m) => m.group === body.to_group);
    await insertTx(client, req, student, {
      kind: 'transfer_in',
      amount: body.amount,
      group: body.to_group,
      related_id: out,
      note: tx.group_name ? `${tx.group_name} →` : null,
    });
    await client.query(
      `UPDATE transactions SET related_id = (SELECT id FROM transactions WHERE related_id = $1)
        WHERE id = $1`,
      [out],
    );
    await log(client, req, student.id, 'money_transferred_group', {
      amount: body.amount,
      from_group: tx.group,
      group: body.to_group,
      group_name: target?.group_name,
    });
  });
  res.status(201).json({ ok: true });
});

const toStudentSchema = z.object({
  from_group: optionalUuid,
  to_student: uuid,
  to_group: optionalUuid,
  amount,
});

/** POST /finance/students/:id/transfer-to-student/ — pulni boshqa talabaga o'tkazish */
studentFinanceRouter.post('/transfer-to-student/', async (req, res) => {
  const body = toStudentSchema.parse(req.body);
  const student = await studentOf(req);
  if (body.to_student === student.id) throw badRequest();
  const target = await findStudent(req.user.organizationId, body.to_student);
  groupOf(student, body.from_group);
  groupOf(target, body.to_group);
  if (body.amount > Math.max(0, student.balance)) throw new HttpError(400, 'insufficient_balance');

  await transaction(async (client) => {
    const out = await insertTx(client, req, student, {
      kind: 'transfer_out',
      amount: body.amount,
      group: body.from_group,
      note: `→ ${target.full_name}`,
    });
    const incoming = await insertTx(client, req, target, {
      kind: 'transfer_in',
      amount: body.amount,
      group: body.to_group,
      related_id: out,
      note: `${student.full_name} →`,
    });
    await client.query('UPDATE transactions SET related_id = $2 WHERE id = $1', [out, incoming]);
    await log(client, req, student.id, 'money_transferred_student', {
      amount: body.amount,
      to_student: target.id,
      to_student_name: target.full_name,
    });
    await log(client, req, target.id, 'money_received_student', {
      amount: body.amount,
      from_student: student.id,
      from_student_name: student.full_name,
    });
  });
  res.status(201).json({ ok: true });
});

/* ---------- Chegirmalar ---------- */

const DISCOUNT_SQL = `
  SELECT d.id, d.group_id AS "group", g.name AS group_name,
         CASE d.kind WHEN 'percent' THEN 'percentage' ELSE 'fixed' END AS discount_type,
         d.value, d.start_date, d.end_date, d.comment, d.created_at, d.is_active,
         concat_ws(' ', u.first_name, u.last_name) AS created_by_name
    FROM discounts d
    LEFT JOIN groups g ON g.id = d.group_id
    LEFT JOIN users u ON u.id = d.created_by`;

/** GET /finance/students/:id/discounts/ */
studentFinanceRouter.get('/discounts/', async (req, res) => {
  const student = await studentOf(req);
  res.json({
    data: await query(
      `${DISCOUNT_SQL} WHERE d.student_id = $1 AND d.deleted_at IS NULL ORDER BY d.created_at DESC`,
      [student.id],
    ),
  });
});

const discountSchema = z
  .object({
    group: uuid,
    discount_type: z.enum(['percentage', 'fixed']),
    value: z.coerce.number().positive(),
    start_date: isoDate,
    end_date: isoDate.nullish(),
    comment: optionalText,
  })
  .refine((d) => d.discount_type !== 'percentage' || d.value <= 100, { path: ['value'] })
  .refine((d) => !d.end_date || d.end_date >= d.start_date, { path: ['end_date'] });

/** POST /finance/students/:id/discounts/ — guruh narxiga chegirma (oldingisi almashtiriladi) */
studentFinanceRouter.post('/discounts/', async (req, res) => {
  const body = discountSchema.parse(req.body);
  const student = await studentOf(req);
  const member = groupOf(student, body.group);
  await transaction(async (client) => {
    await client.query(
      `UPDATE discounts SET deleted_at = now()
        WHERE student_id = $1 AND group_id = $2 AND deleted_at IS NULL`,
      [student.id, body.group],
    );
    await client.query(
      `INSERT INTO discounts (student_id, group_id, kind, value, start_date, end_date, comment,
                              created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        student.id,
        body.group,
        body.discount_type === 'percentage' ? 'percent' : 'amount',
        Math.round(body.value),
        body.start_date,
        body.end_date ?? null,
        body.comment,
        req.user.id,
      ],
    );
    await recalcCurrentCharge(client, member.id, req.user.id);
    await log(client, req, student.id, 'discount_created', {
      group: body.group,
      discount_type: body.discount_type,
      value: body.value,
    });
  });
  res.status(201).json({ ok: true });
});

/** DELETE /finance/students/:id/discounts/:discountId/ */
studentFinanceRouter.delete('/discounts/:discountId/', async (req, res) => {
  const student = await studentOf(req);
  if (!isUuid(req.params.discountId)) throw notFound();
  const row = await queryOne(
    'SELECT id, group_id FROM discounts WHERE id = $1 AND student_id = $2 AND deleted_at IS NULL',
    [req.params.discountId, student.id],
  );
  if (!row) throw notFound();
  await transaction(async (client) => {
    await client.query('UPDATE discounts SET deleted_at = now() WHERE id = $1', [row.id]);
    const member = student.groups_data.find((m) => m.group === row.group_id);
    if (member && req.query.recalculate !== 'false') {
      await recalcCurrentCharge(client, member.id, req.user.id);
    }
    await log(client, req, student.id, 'discount_deleted', { group: row.group_id });
  });
  res.status(204).end();
});

/* ------------------------------ To'lov cheklari ------------------------------ */

const PROOF_TYPES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'application/pdf': '.pdf',
};

/** POST /finance/students/:id/payments/:paymentId/proofs/ — multipart `file` (rasm yoki PDF, 10 MB) */
studentFinanceRouter.post(
  '/payments/:paymentId/proofs/',
  singleFile(10 * 1024 * 1024),
  async (req, res) => {
    const student = await studentOf(req);
    const tx = await findTx(req, student);
    const extension = PROOF_TYPES[req.file.mimetype];
    if (!extension) throw badRequest('file_invalid');
    const filePath = await saveUpload('proofs', req.file, extension);
    const proof = await transaction(async (client) => {
      const {
        rows: [row],
      } = await client.query(
        `INSERT INTO payment_proofs (transaction_id, file_path, file_name, mime_type, size, uploaded_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, file_name, mime_type, size, created_at`,
        [tx.id, filePath, req.file.originalname, req.file.mimetype, req.file.size, req.user.id],
      );
      await log(client, req, student.id, 'payment_proof_added', { payment: tx.id });
      return row;
    });
    res.status(201).json({ data: serializeProof({ ...proof, uploaded_by_name: req.user.name }) });
  },
);

/** GET /finance/students/:id/ungrouped-payments/ — guruhsiz to'lov va qaytarimlar */
studentFinanceRouter.get('/ungrouped-payments/', async (req, res) => {
  const student = await studentOf(req);
  const rows = await query(
    `${PAYMENT_SQL}
      WHERE tx.student_id = $1 AND tx.deleted_at IS NULL AND tx.group_id IS NULL
        AND tx.kind IN ('payment', 'refund')
      ORDER BY tx.date DESC, tx.created_at DESC`,
    [student.id],
  );
  const payments = rows.map(serializePayment);
  const groups = student.groups_data
    .filter((m) => ['trial', 'studying', 'frozen'].includes(m.status))
    .map((m) => ({ id: m.group, name: m.group_name }));
  res.json({
    data: {
      count: payments.length,
      total: payments.reduce((sum, p) => sum + p.signed_amount, 0),
      payments,
      groups,
    },
  });
});

/** POST /finance/students/:id/ungrouped-payments/attach/ — { group, payment_ids } */
studentFinanceRouter.post('/ungrouped-payments/attach/', async (req, res) => {
  const body = z.object({ group: uuid, payment_ids: z.array(uuid).min(1) }).parse(req.body);
  const student = await studentOf(req);
  const member = groupOf(student, body.group);
  const updated = await transaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE transactions SET group_id = $3
        WHERE student_id = $1 AND id = ANY($2) AND group_id IS NULL AND deleted_at IS NULL
          AND kind IN ('payment', 'refund')
        RETURNING id`,
      [student.id, body.payment_ids, body.group],
    );
    if (rows.length) {
      await log(client, req, student.id, 'payments_attached', {
        group: member.group,
        count: rows.length,
      });
    }
    return rows.length;
  });
  res.json({
    message: message(req.lang, 'payments_attached', { count: updated }),
    data: { attached: updated },
  });
});

/** /finance/payment-proofs/:id/ — chek faylini ko'rish va o'chirish */
export const paymentProofsRouter = Router();
paymentProofsRouter.use(requireAuth);

async function findProof(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const proof = await queryOne(
    `SELECT p.*, tx.student_id FROM payment_proofs p
       JOIN transactions tx ON tx.id = p.transaction_id
      WHERE p.id = $1 AND p.deleted_at IS NULL AND tx.organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!proof) throw notFound();
  return proof;
}

paymentProofsRouter.get('/:id/file/', async (req, res) => {
  const proof = await findProof(req);
  res.type(proof.mime_type);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(uploadPath(proof.file_path), (error) => {
    if (error && !res.headersSent) res.status(404).json({ code: 'not_found' });
  });
});

paymentProofsRouter.delete('/:id/', async (req, res) => {
  const proof = await findProof(req);
  await transaction(async (client) => {
    await client.query('UPDATE payment_proofs SET deleted_at = now() WHERE id = $1', [proof.id]);
    await logActivity(client, {
      organizationId: req.user.organizationId,
      studentId: proof.student_id,
      actorId: req.user.id,
      action: 'payment_proof_deleted',
      payload: { payment: proof.transaction_id },
    });
  });
  res.status(204).end();
});
