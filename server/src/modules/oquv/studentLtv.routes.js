/**
 * Talaba LTV (prod `/oquv/students/:id/ltv/`): qancha to'lagan, necha oy o'qigan (yechuv bo'lgan
 * oylar), oyma-oy to'lovlar va qaysi ustoz qachon o'qitgani.
 */
import { Router } from 'express';

import { query } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { findStudent } from '#src/modules/students/studentDetail.routes.js';

export const studentLtvRouter = Router();
studentLtvRouter.use(requireAuth);

studentLtvRouter.get('/:id/ltv/', async (req, res) => {
  const student = await findStudent(req.user.organizationId, req.params.id);
  const payments = await query(
    `SELECT to_char(date, 'YYYY-MM') AS month,
            SUM(CASE kind WHEN 'payment' THEN amount ELSE -amount END) AS amount
       FROM transactions
      WHERE student_id = $1 AND deleted_at IS NULL AND kind IN ('payment', 'refund')
      GROUP BY 1 ORDER BY 1`,
    [student.id],
  );
  const charges = await query(
    `SELECT COALESCE(tx.period, to_char(tx.date, 'YYYY-MM')) AS month, tx.group_id,
            g.name AS group_name, te.id AS teacher_id, te.full_name AS teacher_name
       FROM transactions tx
       LEFT JOIN groups g ON g.id = tx.group_id
       LEFT JOIN teachers te ON te.id = g.teacher_id
      WHERE tx.student_id = $1 AND tx.deleted_at IS NULL AND tx.kind = 'charge' AND tx.amount > 0
      ORDER BY 1`,
    [student.id],
  );

  const paymentsByMonth = Object.fromEntries(
    payments.filter((p) => p.amount !== 0).map((p) => [p.month, p.amount]),
  );
  const chargeMonths = [...new Set(charges.map((c) => c.month))].sort();
  const periods = new Map();
  for (const c of charges) {
    const key = `${c.teacher_id ?? ''}-${c.group_id ?? ''}`;
    if (!periods.has(key)) {
      periods.set(key, {
        teacher_id: c.teacher_id,
        teacher_name: c.teacher_name,
        group_id: c.group_id,
        group_name: c.group_name,
        months: [],
      });
    }
    const period = periods.get(key);
    if (!period.months.includes(c.month)) period.months.push(c.month);
  }
  const paid = payments.reduce((sum, p) => sum + p.amount, 0);

  res.json({
    data: {
      can: { money: true, net: false },
      paid,
      net: null,
      net_exact: false,
      months_count: chargeMonths.length,
      charge_months: chargeMonths,
      payments_by_month: paymentsByMonth,
      teacher_periods: [...periods.values()],
      expected: null,
    },
  });
});
