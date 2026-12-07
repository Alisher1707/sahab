import jwt from 'jsonwebtoken';

import { env } from '#src/config/env.js';
import { queryOne } from '#src/db/pool.js';
import { unauthorized } from '#src/utils/httpError.js';

/** Bearer access token → req.user ({ id, organizationId, role, currentBranch }) */
export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw unauthorized();

  let payload;
  try {
    payload = jwt.verify(token, env.jwt.accessSecret);
  } catch {
    throw unauthorized('token_invalid');
  }
  if (payload.type !== 'access') throw unauthorized('token_invalid');

  const user = await queryOne(
    `SELECT id, organization_id, role, current_branch, first_name, last_name
       FROM users WHERE id = $1 AND is_active`,
    [payload.sub],
  );
  if (!user) throw unauthorized('token_invalid');

  req.user = {
    id: user.id,
    organizationId: user.organization_id,
    role: user.role,
    currentBranch: user.current_branch,
    name: [user.first_name, user.last_name].filter(Boolean).join(' '),
  };
  next();
}
