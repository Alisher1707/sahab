import { Router } from 'express';

import { query } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';

export const salesRouter = Router();
salesRouter.use(requireAuth);

/** GET /sales/leads/entry-plan/preview/ — "Filial varonkasi"ning oddiy ustunlari */
salesRouter.get('/leads/entry-plan/preview/', async (req, res) => {
  const rows = await query(
    'SELECT id, name, color FROM lead_stages WHERE organization_id = $1 ORDER BY sort',
    [req.user.organizationId],
  );
  res.json(rows);
});
