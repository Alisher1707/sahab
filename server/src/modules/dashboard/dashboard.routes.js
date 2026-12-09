import { Router } from 'express';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { buildReport } from '#src/modules/attendance/attendanceReport.routes.js';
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
  const [students, groups, members, report] = await Promise.all([
    loadStudents(org, { branchId: branch, archived: false }),
    queryOne(
      `SELECT count(*)::int AS n FROM groups g
        WHERE g.organization_id = $1 AND g.status = 'active' AND ($2::uuid IS NULL OR g.branch_id = $2)`,
      [org, branch ?? null],
    ),
    query(
      `SELECT m.status, m.enrolled_date, m.activated_date, m.left_date, m.frozen_date, m.updated_at,
              m.exit_reason_key
         FROM group_students m JOIN groups g ON g.id = m.group_id
        WHERE g.organization_id = $1 AND ($2::uuid IS NULL OR g.branch_id = $2)`,
      [org, branch ?? null],
    ),
    buildReport({
      user: req.user,
      lang: req.lang,
      query: { date_from: from, date_to: to, ...(branch ? { branch } : {}) },
    }),
  ]);
  const count = (fn, value) => students.filter((s) => fn(s).includes(value)).length;
  const inMonth = (date) => Boolean(date) && date >= from && date <= to;
  const leftThisMonth = members.filter((m) => m.status === 'left' && inMonth(m.left_date));
  // Sinov muddati: sinovga qo'shilganiga 7 kundan oshgan va hali faollashtirilmagan a'zolar
  const trialLimit = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const summary = report.summary;
  const marked = summary.marked + summary.unmarked;
  res.json({
    stats: {
      activeGroups: groups.n,
      activeStudents: count(studentStates, 'active'),
      paidThisMonth: count(studentStates, 'paid_this_month'),
      debtors: count(paymentStates, 'debtor'),
      oldDebtors: count(paymentStates, 'old_debtor'),
      joinedThisMonth: count(studentStates, 'added_this_month'),
      newDebtors: count(paymentStates, 'new_debtor'),
      trial: count(studentStates, 'trial'),
      trialExpired: members.filter((m) => m.status === 'trial' && m.enrolled_date <= trialLimit)
        .length,
      notAttending: report.absentees.filter((row) => row.streak >= 3).length,
      frozen: count(studentStates, 'frozen'),
      leftFromActive: leftThisMonth.filter((m) => m.activated_date).length,
      leftFromTrial: leftThisMonth.filter((m) => !m.activated_date).length,
      leftButActive: count(studentStates, 'left_but_active'),
      restoredFromFrozen: members.filter(
        (m) => m.status === 'studying' && m.frozen_date && inMonth(m.activated_date),
      ).length,
      restoredFromArchive: 0,
    },
    // Sifat nazoratchisi (qo'ng'iroqlar sifati) moduli hali yo'q — hisoblagichlar bo'sh
    quality: { errors: 0, fixed: 0, unfixable: 0, queued: 0 },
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
