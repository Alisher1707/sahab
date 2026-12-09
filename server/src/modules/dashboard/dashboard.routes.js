import { Router } from 'express';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { buildReport } from '#src/modules/attendance/attendanceReport.routes.js';
import { qualityCounts } from '#src/modules/quality/quality.engine.js';

import { dashboardStats } from './dashboardStats.js';
import { paymentStates, studentStates } from '#src/modules/students/accessors.js';
import { loadStudents } from '#src/modules/students/students.repo.js';
import { branchParam, todayIso } from '#src/utils/request.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

/** GET /management/dashboard/stats/?branch — talabalar holati bo'yicha sonlar */
dashboardRouter.get('/stats/', async (req, res) => {
  const students = await loadStudents(req.user.organizationId, {
    branchId: branchParam(req.query.branch),
    archived: false,
  });
  const count = (fn, value) => students.filter((s) => fn(s).includes(value)).length;
  res.json({
    data: {
      active_students: count(studentStates, 'active'),
      trial_students: count(studentStates, 'trial'),
      frozen_students: count(studentStates, 'frozen'),
      debtors: count(paymentStates, 'debtor'),
      old_debtors: count(paymentStates, 'old_debtor'),
      new_debtors: count(paymentStates, 'new_debtor'),
      not_attending: count(studentStates, 'not_attending'),
      joined_this_month: count(studentStates, 'added_this_month'),
      paid_this_month: count(studentStates, 'paid_this_month'),
    },
  });
});

const isoMonthEnd = (year, month) => new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);

/**
 * GET /management/dashboard/?branch&year&month — bosh sahifa: kartalar raqamlari,
 * sifat nazorati va tanlangan oy davomati (foizlarda: qilindi / qolgan, keldi / kelmadi)
 */
dashboardRouter.get('/', async (req, res) => {
  const org = req.user.organizationId;
  const branch = branchParam(req.query.branch);
  const today = todayIso();
  const year = Number(req.query.year) || Number(today.slice(0, 4));
  const month = Math.min(12, Math.max(1, Number(req.query.month) || Number(today.slice(5, 7))));
  const from = `${year}-${String(month).padStart(2, '0')}-01`;
  const to = isoMonthEnd(year, month);
  const [stats, report, quality, mine] = await Promise.all([
    dashboardStats(org, branch ?? null, from, to),
    buildReport({
      user: req.user,
      lang: req.lang,
      query: { date_from: from, date_to: to, ...(branch ? { branch } : {}) },
    }),
    qualityCounts(org, { branch: branch ?? null, from, to }),
    queryOne(
      `SELECT count(*)::int AS n FROM quality_findings
        WHERE organization_id = $1 AND status = 'open' AND subject_key = $2`,
      [org, `u.${req.user.id}`],
    ),
  ]);
  const summary = report.summary;
  const marked = summary.marked + summary.unmarked;
  res.json({
    stats,
    quality: {
      errors: quality.open,
      mine: mine.n,
      fixed: quality.fixed,
      unfixable: quality.unfixable,
      queued: quality.queued,
    },
    attendance: marked
      ? {
          done: summary.marked_rate,
          pending: Math.round((100 - summary.marked_rate) * 10) / 10,
          came: summary.rate,
          missed: summary.missed_rate,
        }
      : null,
  });
});

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const shiftDays = (iso, days) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};
const daysBetween = (from, to) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);

/** Sanada faol (o'qiyotgan) o'quvchilar soni — a'zolik tarixidan */
async function activeAt(org, branch, date) {
  const row = await queryOne(
    `SELECT count(DISTINCT m.student_id)::int AS n
       FROM group_students m
       JOIN groups g ON g.id = m.group_id
       JOIN students s ON s.id = m.student_id AND NOT s.is_archived
      WHERE g.organization_id = $1 AND ($2::uuid IS NULL OR g.branch_id = $2)
        AND m.status <> 'trial'
        AND coalesce(m.activated_date, m.enrolled_date) <= $3
        AND (m.left_date IS NULL OR m.left_date > $3)
        AND (m.status <> 'frozen' OR m.frozen_date IS NULL OR m.frozen_date > $3)`,
    [org, branch ?? null, date],
  );
  return row.n;
}

/** GET /management/dashboard/growth/?branch&date_from&date_to — faol o'quvchilar o'sishi */
dashboardRouter.get('/growth/', async (req, res) => {
  const org = req.user.organizationId;
  const branch = branchParam(req.query.branch);
  const today = todayIso();
  const to = ISO_DATE.test(req.query.date_to ?? '') ? req.query.date_to : today;
  const from = ISO_DATE.test(req.query.date_from ?? '')
    ? req.query.date_from
    : `${to.slice(0, 8)}01`;
  const [y, m] = to.split('-').map(Number);
  // Oxirgi 6 oy: har oy oxiridagi (joriy oy — bugungi) faol o'quvchilar
  const months = await Promise.all(
    Array.from({ length: 6 }, async (_, i) => {
      const first = new Date(Date.UTC(y, m - 6 + i, 1));
      const last = new Date(Date.UTC(y, m - 5 + i, 0)).toISOString().slice(0, 10);
      const at = [last, to, today].sort()[0];
      return {
        year: first.getUTCFullYear(),
        month: first.getUTCMonth(),
        count: await activeAt(org, branch, at),
      };
    }),
  );
  res.json({
    start: await activeAt(org, branch, shiftDays(from, -1)),
    end: await activeAt(org, branch, to > today ? today : to),
    months,
  });
});

/** Filiallar bo'yicha tushum (to'lovlar) va qarz (manfiy balans) */
async function incomeDebt(org, branch, from, to) {
  const [income, debt] = await Promise.all([
    query(
      `SELECT s.branch_id, coalesce(sum(tx.amount), 0)::bigint AS amount,
              count(DISTINCT tx.student_id)::int AS count
         FROM transactions tx JOIN students s ON s.id = tx.student_id
        WHERE tx.organization_id = $1 AND tx.deleted_at IS NULL AND tx.kind = 'payment'
          AND tx.date BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR s.branch_id = $4)
        GROUP BY s.branch_id`,
      [org, from, to, branch ?? null],
    ),
    query(
      `SELECT branch_id, coalesce(sum(-balance), 0)::bigint AS amount, count(*)::int AS count
         FROM (SELECT s.id, s.branch_id,
                      sum(CASE WHEN tx.kind IN ('payment', 'transfer_in') THEN tx.amount ELSE -tx.amount END)
                        AS balance
                 FROM students s JOIN transactions tx ON tx.student_id = s.id AND tx.deleted_at IS NULL
                WHERE s.organization_id = $1 AND NOT s.is_archived AND tx.date <= $2
                  AND ($3::uuid IS NULL OR s.branch_id = $3)
                GROUP BY s.id, s.branch_id) b
        WHERE balance < 0 GROUP BY branch_id`,
      [org, to, branch ?? null],
    ),
  ]);
  const value = (rows, id) => {
    const row = rows.find((r) => r.branch_id === id);
    return { amount: Number(row?.amount ?? 0), count: row?.count ?? 0 };
  };
  return { income, debt, value };
}

/** GET /management/dashboard/income-debt/?branch&date_from&date_to — joriy va oldingi davr */
dashboardRouter.get('/income-debt/', async (req, res) => {
  const org = req.user.organizationId;
  const branch = branchParam(req.query.branch);
  const today = todayIso();
  const to = ISO_DATE.test(req.query.date_to ?? '') ? req.query.date_to : today;
  const from = ISO_DATE.test(req.query.date_from ?? '')
    ? req.query.date_from
    : `${to.slice(0, 8)}01`;
  const length = daysBetween(from, to);
  const prevTo = shiftDays(from, -1);
  const prevFrom = shiftDays(prevTo, -length);
  const [current, previous, branches] = await Promise.all([
    incomeDebt(org, branch, from, to),
    incomeDebt(org, branch, prevFrom, prevTo),
    query(
      `SELECT id, name FROM branches WHERE organization_id = $1 AND ($2::uuid IS NULL OR id = $2)
        ORDER BY sort, created_at`,
      [org, branch ?? null],
    ),
  ]);
  const row = (kind) => (b) => ({
    branchId: b.id,
    branchName: b.name,
    current: current.value(current[kind], b.id),
    previous: previous.value(previous[kind], b.id),
  });
  const sum = (rows) => ({
    amount: rows.reduce((total, r) => total + r.amount, 0),
    count: rows.reduce((total, r) => total + r.count, 0),
  });
  const income = branches.map(row('income'));
  const debt = branches.map(row('debt'));
  res.json({
    total: branch
      ? null
      : {
          income: {
            current: sum(income.map((r) => r.current)),
            previous: sum(income.map((r) => r.previous)),
          },
          debt: {
            current: sum(debt.map((r) => r.current)),
            previous: sum(debt.map((r) => r.previous)),
          },
        },
    income,
    debt,
  });
});

/**
 * GET /finance/payments/monthly-chart/?branch&months — oylar kesimida tushum, xarajat, sof foyda.
 * Xarajatlar moduli hali yo'q — xarajat 0, foyda = tushum. Faqat ma'lumoti bor oylar qaytadi.
 */
export const financeChartRouter = Router();
financeChartRouter.use(requireAuth);
financeChartRouter.get('/monthly-chart/', async (req, res) => {
  const org = req.user.organizationId;
  const branch = branchParam(req.query.branch);
  const months = Math.min(24, Math.max(1, Number(req.query.months) || 6));
  const today = todayIso();
  const [y, m] = today.split('-').map(Number);
  const from = new Date(Date.UTC(y, m - months, 1)).toISOString().slice(0, 10);
  const rows = await query(
    `SELECT to_char(tx.date, 'YYYY-MM') AS period, coalesce(sum(tx.amount), 0)::bigint AS income
       FROM transactions tx JOIN students s ON s.id = tx.student_id
      WHERE tx.organization_id = $1 AND tx.deleted_at IS NULL AND tx.kind = 'payment'
        AND tx.date >= $2 AND ($3::uuid IS NULL OR s.branch_id = $3)
      GROUP BY 1 ORDER BY 1`,
    [org, from, branch ?? null],
  );
  res.json({
    range: months,
    months: rows.map((r) => {
      const [year, month] = r.period.split('-').map(Number);
      const income = Number(r.income);
      return { year, month: month - 1, income, expenses: 0, profit: income };
    }),
  });
});
