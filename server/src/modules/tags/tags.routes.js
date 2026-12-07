import { Router } from 'express';

import { query } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { branchParam } from '#src/utils/request.js';

export const tagsRouter = Router();
tagsRouter.use(requireAuth);

/** GET /management/tags/?branch — filial teglari (filialsiz teglar hamma joyda) */
tagsRouter.get('/', async (req, res) => {
  const rows = await query(
    `SELECT id, name, color, branch_id AS branch FROM tags
      WHERE organization_id = $1 AND ($2::uuid IS NULL OR branch_id IS NULL OR branch_id = $2)
      ORDER BY name`,
    [req.user.organizationId, branchParam(req.query.branch)],
  );
  res.json(rows);
});
