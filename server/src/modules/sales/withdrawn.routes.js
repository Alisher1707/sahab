/**
 * Sotuv → Chiqib ketganlar (prod `/management/withdrawn-students/`): guruhdan chiqib ketgan
 * o'quvchilar — qaysi holatdan (sinov / faol / muzlatilgan), sababi, izohi va sanalari.
 * Sabab va izohni tahrirlash mumkin.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid } from '#src/utils/request.js';

export const withdrawnRouter = Router();
withdrawnRouter.use(requireAuth);

const PAGE = 50;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const STATUS = `CASE
  WHEN gs.exit_reason_key = 'frozen' OR (gs.frozen_date IS NOT NULL AND gs.frozen_date <= gs.left_date) THEN 'left_from_frozen'
  WHEN gs.activated_date IS NULL THEN 'left_from_trial'
  ELSE 'left_from_active' END`;

function filters(req) {
  const params = [req.user.organizationId];
  const where = [`s.organization_id = $1`, `gs.status = 'left'`];
  const bind = (sql, value) => {
    params.push(value);
    where.push(sql.replaceAll('?', `$${params.length}`));
  };
  const q = String(req.query.search ?? '').trim();
  if (q) bind(`(s.full_name ILIKE ? OR s.phone_number ILIKE ?)`, `%${q}%`);
  if (ISO.test(req.query.date_from ?? '')) bind(`gs.left_date >= ?`, req.query.date_from);
  if (ISO.test(req.query.date_to ?? '')) bind(`gs.left_date <= ?`, req.query.date_to);
  if (isUuid(req.query.course)) bind(`g.course_id = ?`, req.query.course);
  if (isUuid(req.query.group)) bind(`g.id = ?`, req.query.group);
  if (isUuid(req.query.teacher)) bind(`g.teacher_id = ?`, req.query.teacher);
  if (isUuid(req.query.reason)) bind(`gs.exit_reason_id = ?`, req.query.reason);
  if (['left_from_trial', 'left_from_active', 'left_from_frozen'].includes(req.query.status)) {
    bind(`(${STATUS}) = ?`, req.query.status);
  }
  return { where: where.join(' AND '), params };
}

const FROM = `FROM group_students gs
  JOIN students s ON s.id = gs.student_id
  JOIN groups g ON g.id = gs.group_id
  LEFT JOIN courses c ON c.id = g.course_id
  LEFT JOIN teachers t ON t.id = g.teacher_id
  LEFT JOIN reasons r ON r.id = gs.exit_reason_id`;

/** GET /management/withdrawn-students/?search&date_from&date_to&course&group&teacher&reason&status&page */
withdrawnRouter.get('/', async (req, res) => {
  const { where, params } = filters(req);
  const page = Math.max(1, Number(req.query.page) || 1);
  const [rows, total, options] = await Promise.all([
    query(
      `SELECT gs.id, gs.enrolled_date, gs.left_date, gs.exit_note, gs.updated_at, ${STATUS} AS status,
              s.id AS student_id, s.full_name, s.phone_number, g.id AS group_id, g.name AS group_name,
              c.name AS course_name, t.full_name AS teacher_name, r.id AS reason_id, r.name AS reason_name
         ${FROM} WHERE ${where}
        ORDER BY gs.left_date DESC NULLS LAST, s.full_name LIMIT ${PAGE} OFFSET ${(page - 1) * PAGE}`,
      params,
    ),
    queryOne(`SELECT count(*)::int AS n ${FROM} WHERE ${where}`, params),
    Promise.all([
      query(`SELECT id, name FROM courses WHERE organization_id = $1 ORDER BY name`, [
        req.user.organizationId,
      ]),
      query(`SELECT id, name FROM groups WHERE organization_id = $1 ORDER BY name`, [
        req.user.organizationId,
      ]),
      query(
        `SELECT id, full_name AS name FROM teachers WHERE organization_id = $1 ORDER BY full_name`,
        [req.user.organizationId],
      ),
      query(
        `SELECT id, name FROM reasons WHERE organization_id = $1 AND kind = 'leave' ORDER BY sort`,
        [req.user.organizationId],
      ),
    ]),
  ]);
  const [courses, groups, teachers, reasons] = options;
  res.json({
    data: {
      count: total.n,
      page_size: PAGE,
      results: rows.map((row) => ({
        id: row.id,
        student: { id: row.student_id, full_name: row.full_name, phone_number: row.phone_number },
        group: { id: row.group_id, name: row.group_name },
        course: row.course_name,
        teacher: row.teacher_name,
        status: row.status,
        reason: row.reason_id ? { id: row.reason_id, name: row.reason_name } : null,
        comment: row.exit_note ?? '',
        enrolled_date: row.enrolled_date,
        left_date: row.left_date,
        updated_at: row.updated_at,
      })),
      options: { courses, groups, teachers, reasons },
    },
  });
});

/** PATCH /management/withdrawn-students/:id/ { reason, comment } */
withdrawnRouter.patch('/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const body = z
    .object({
      reason: z.string().uuid().nullable().optional(),
      comment: z.string().trim().max(1000).optional(),
    })
    .parse(req.body);
  const row = await queryOne(
    `SELECT gs.id FROM group_students gs JOIN students s ON s.id = gs.student_id
      WHERE gs.id = $1 AND s.organization_id = $2 AND gs.status = 'left'`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  if (body.reason) {
    const reason = await queryOne(
      `SELECT 1 FROM reasons WHERE id = $1 AND organization_id = $2 AND kind = 'leave'`,
      [body.reason, req.user.organizationId],
    );
    if (!reason) throw badRequest();
  }
  await query(
    `UPDATE group_students SET
        exit_reason_id = CASE WHEN $2::boolean THEN $3::uuid ELSE exit_reason_id END,
        exit_note = coalesce($4, exit_note), updated_at = now()
      WHERE id = $1`,
    [row.id, 'reason' in body, body.reason ?? null, body.comment ?? null],
  );
  res.json({ message: pick(req.lang, { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' }) });
});
