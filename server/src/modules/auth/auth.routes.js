import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';

import { queryOne } from '#src/db/pool.js';
import { HttpError, unauthorized } from '#src/utils/httpError.js';

import { issueTokens, verifyRefresh } from './tokens.js';

export const authRouter = Router();

const loginSchema = z.object({
  phone_number: z.string().trim().min(5),
  password: z.string().min(1),
});

/** POST /accounts/login/ — prod kabi: avval raqam, keyin parol tekshiriladi */
authRouter.post('/login/', async (req, res) => {
  const { phone_number: phone, password } = loginSchema.parse(req.body);
  const user = await queryOne(
    'SELECT id, organization_id, password_hash FROM users WHERE phone_number = $1 AND is_active',
    [phone],
  );
  if (!user) throw new HttpError(401, 'phone_not_registered');
  if (!(await bcrypt.compare(password, user.password_hash))) {
    throw new HttpError(401, 'invalid_password');
  }
  res.json({ data: issueTokens(user) });
});

/** POST /accounts/token/refresh/ — yangi access token */
authRouter.post('/token/refresh/', async (req, res) => {
  const { refresh } = z.object({ refresh: z.string().min(1) }).parse(req.body);
  let payload;
  try {
    payload = verifyRefresh(refresh);
  } catch {
    throw unauthorized('token_invalid');
  }
  const user = await queryOne('SELECT id, organization_id FROM users WHERE id = $1 AND is_active', [
    payload.sub,
  ]);
  if (!user) throw unauthorized('token_invalid');
  res.json({ data: { access: issueTokens(user).access } });
});

/**
 * POST /accounts/password-reset-telegram/ — Telegram bot uchun bir martalik havola.
 * Bot hali ulanmagan: havola markaz botiga olib boradi, token esa start parametri.
 */
authRouter.post('/password-reset-telegram/', async (req, res) => {
  const { phone_number: phone } = z.object({ phone_number: z.string().trim() }).parse(req.body);
  const user = await queryOne('SELECT id FROM users WHERE phone_number = $1 AND is_active', [
    phone,
  ]);
  if (!user) throw new HttpError(404, 'phone_not_registered');
  const token = crypto.randomUUID().replaceAll('-', '');
  res.json({ data: { link: `https://t.me/markaz_bot?start=${token}`, token } });
});
