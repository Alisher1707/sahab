import jwt from 'jsonwebtoken';

import { env } from '#src/config/env.js';

export function issueTokens(user) {
  const claims = { sub: user.id, org: user.organization_id };
  return {
    access: jwt.sign({ ...claims, type: 'access' }, env.jwt.accessSecret, {
      expiresIn: env.jwt.accessTtl,
    }),
    refresh: jwt.sign({ ...claims, type: 'refresh' }, env.jwt.refreshSecret, {
      expiresIn: env.jwt.refreshTtl,
    }),
  };
}

export function verifyRefresh(token) {
  const payload = jwt.verify(token, env.jwt.refreshSecret);
  if (payload.type !== 'refresh') throw new Error('not a refresh token');
  return payload;
}
