import { Router } from 'express';

import { query } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { branchParam } from '#src/utils/request.js';

export const groupsRouter = Router();
groupsRouter.use(requireAuth);

/**
 * GET /management/groups/filter-list/?branch&search&status — guruh tanlash ro'yxati
 * (talaba qo'shish, guruhga qo'shish, o'tkazish oynalari).
 */
groupsRouter.get('/filter-list/', async (req, res) => {
  const needle = String(req.query.search ?? '')
    .trim()
    .toLowerCase();
  const rows = await query(
    `SELECT g.id, g.name, g.branch_id AS branch, b.name AS branch_name, g.days, g.price,
            g.status, g.start_date, to_char(g.start_time, 'HH24:MI') AS start_time,
            to_char(g.end_time, 'HH24:MI') AS end_time,
            c.id AS course_id, c.name AS course_name, t.id AS teacher_id,
            t.full_name AS teacher_name, r.name AS room_name,
            (SELECT count(*) FROM group_students m
              WHERE m.group_id = g.id AND m.status IN ('trial', 'studying'))::int AS students_count
       FROM groups g
       JOIN branches b ON b.id = g.branch_id
       LEFT JOIN courses c ON c.id = g.course_id
       LEFT JOIN teachers t ON t.id = g.teacher_id
       LEFT JOIN rooms r ON r.id = g.room_id
      WHERE g.organization_id = $1
        AND ($2::uuid IS NULL OR g.branch_id = $2)
        AND ($3::text IS NULL OR g.status = $3)
        AND ($4 = '' OR lower(g.name) LIKE '%' || $4 || '%' OR lower(c.name) LIKE '%' || $4 || '%'
             OR lower(t.full_name) LIKE '%' || $4 || '%')
      ORDER BY g.sort, g.created_at DESC`,
    [req.user.organizationId, branchParam(req.query.branch), req.query.status || null, needle],
  );
  res.json(rows);
});
