import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';

export const accountRouter = Router();

const hhmm = (time) => (time ? String(time).slice(0, 5) : null);

/**
 * GET /accounts/organization/public/ — subdomen bo'yicha markazning ochiq ma'lumoti.
 * Lokal muhitda (localhost) — birinchi markaz.
 */
accountRouter.get('/organization/public/', async (req, res) => {
  const subdomain = String(req.hostname ?? '').split('.')[0];
  const org =
    (await queryOne('SELECT name, type, logo FROM organizations WHERE subdomain = $1', [
      subdomain,
    ])) ??
    (await queryOne('SELECT name, type, logo FROM organizations ORDER BY created_at LIMIT 1'));
  if (!org) throw notFound();
  res.json(org);
});

accountRouter.use(requireAuth);

/** GET /accounts/profile/ */
accountRouter.get('/profile/', async (req, res) => {
  const user = await queryOne(
    `SELECT id, first_name, last_name, role, photo, phone_number, current_branch
       FROM users WHERE id = $1`,
    [req.user.id],
  );
  let current = user.current_branch;
  if (current !== 'all') {
    const exists =
      current &&
      (await queryOne('SELECT 1 FROM branches WHERE id = $1 AND organization_id = $2', [
        current,
        req.user.organizationId,
      ]));
    if (!exists) {
      const first = await queryOne(
        'SELECT id FROM branches WHERE organization_id = $1 AND is_active ORDER BY sort, created_at LIMIT 1',
        [req.user.organizationId],
      );
      current = first?.id ?? 'all';
    }
  }
  res.json({ ...user, current_branch: current, unread_notifications: 0 });
});

/** GET /accounts/organization/ */
accountRouter.get('/organization/', async (req, res) => {
  const org = await queryOne(
    `SELECT id, name, logo, type, work_start, work_end,
            GREATEST(0, trial_ends_at - CURRENT_DATE) AS trial_days_left
       FROM organizations WHERE id = $1`,
    [req.user.organizationId],
  );
  res.json({ ...org, work_start: hhmm(org.work_start), work_end: hhmm(org.work_end) });
});

/** GET /accounts/branches/ */
accountRouter.get('/branches/', async (req, res) => {
  const branches = await query(
    `SELECT id, name, is_active FROM branches
      WHERE organization_id = $1 ORDER BY sort, created_at`,
    [req.user.organizationId],
  );
  res.json(branches);
});

/** POST /accounts/set-current-branch/ — { branch: uuid | 'all' } */
accountRouter.post('/set-current-branch/', async (req, res) => {
  const { branch } = z.object({ branch: z.string().min(1) }).parse(req.body);
  if (branch !== 'all') {
    const exists = await queryOne('SELECT 1 FROM branches WHERE id = $1 AND organization_id = $2', [
      branch,
      req.user.organizationId,
    ]).catch(() => null);
    if (!exists) throw badRequest();
  }
  await query('UPDATE users SET current_branch = $1 WHERE id = $2', [branch, req.user.id]);
  res.json({ current_branch: branch });
});
