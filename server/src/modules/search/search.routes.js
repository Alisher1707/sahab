/**
 * Global qidiruv (prod `GET /management/global-search/?q&branch`): o'quvchilar, guruhlar,
 * ustozlar, xodimlar, kurslar, xonalar. Har bo'limda { count, results: [{ id, title, subtitle }] }.
 */
import { Router } from 'express';

import { query } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { branchParam } from '#src/utils/request.js';

export const searchRouter = Router();
searchRouter.use(requireAuth);

const LIMIT = 5;
/** Telefon va ismni bir xil solishtirish: kichik harf, bo'shliq va belgilarsiz */
const NORMALIZE = (column) => `regexp_replace(lower(${column}), '[[:space:]+()-]', '', 'g')`;

async function section(sql, params) {
  const rows = await query(sql, params);
  return { count: rows.length, results: rows.slice(0, LIMIT) };
}

searchRouter.get('/', async (req, res) => {
  const needle = String(req.query.q ?? '')
    .toLowerCase()
    .replace(/[\s+()-]/g, '');
  const empty = { count: 0, results: [] };
  if (needle.length < 2) {
    res.json({
      data: Object.fromEntries(
        ['students', 'groups', 'teachers', 'staff', 'courses', 'rooms', 'leads'].map((k) => [
          k,
          empty,
        ]),
      ),
    });
    return;
  }
  const orgId = req.user.organizationId;
  const branch = branchParam(req.query.branch);
  const params = [orgId, branch, needle];
  const like = (column) => `${NORMALIZE(column)} LIKE '%' || $3 || '%'`;

  const [students, groups, teachers, staff, courses, rooms] = await Promise.all([
    section(
      `SELECT id, full_name AS title, phone_number AS subtitle FROM students
        WHERE organization_id = $1 AND NOT is_archived AND ($2::uuid IS NULL OR branch_id = $2)
          AND (${like('full_name')} OR ${like('phone_number')})
        ORDER BY full_name LIMIT 200`,
      params,
    ),
    section(
      `SELECT g.id, g.name AS title,
              concat_ws(' · ', c.name, to_char(g.start_time, 'HH24:MI')) AS subtitle
         FROM groups g LEFT JOIN courses c ON c.id = g.course_id
        WHERE g.organization_id = $1 AND g.status <> 'archived'
          AND ($2::uuid IS NULL OR g.branch_id = $2) AND (${like('g.name')} OR ${like('c.name')})
        ORDER BY g.name LIMIT 200`,
      params,
    ),
    section(
      `SELECT id, full_name AS title, phone_number AS subtitle FROM teachers
        WHERE organization_id = $1 AND ($2::uuid IS NULL OR branch_id IS NULL OR branch_id = $2)
          AND (${like('full_name')} OR ${like("COALESCE(phone_number, '')")})
        ORDER BY full_name LIMIT 200`,
      params,
    ),
    section(
      `SELECT id, concat_ws(' ', first_name, last_name) AS title, phone_number AS subtitle
         FROM users
        WHERE organization_id = $1 AND is_active AND ($2::uuid IS NULL OR TRUE)
          AND (${like("concat_ws(' ', first_name, last_name)")} OR ${like('phone_number')})
        ORDER BY 2 LIMIT 200`,
      params,
    ),
    section(
      `SELECT id, name AS title, NULL::text AS subtitle FROM courses
        WHERE organization_id = $1 AND ($2::uuid IS NULL OR TRUE) AND ${like('name')}
        ORDER BY name LIMIT 200`,
      params,
    ),
    section(
      `SELECT r.id, r.name AS title, b.name AS subtitle FROM rooms r JOIN branches b ON b.id = r.branch_id
        WHERE b.organization_id = $1 AND ($2::uuid IS NULL OR r.branch_id = $2) AND ${like('r.name')}
        ORDER BY r.name LIMIT 200`,
      params,
    ),
  ]);
  res.json({ data: { students, groups, teachers, staff, courses, rooms, leads: empty } });
});
