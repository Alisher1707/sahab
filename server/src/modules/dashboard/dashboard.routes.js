import { Router } from 'express';

import { requireAuth } from '#src/middleware/auth.js';
import { paymentStates, studentStates } from '#src/modules/students/accessors.js';
import { loadStudents } from '#src/modules/students/students.repo.js';
import { branchParam } from '#src/utils/request.js';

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
