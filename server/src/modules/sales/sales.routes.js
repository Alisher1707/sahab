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

/**
 * GET /sales/chats/ — mijozlar bilan yozishmalar (Telegram bot, Instagram Direct, Messenger).
 * Kanallar ulanmaguncha ro'yxat bo'sh; ulanish Lid manbalari / Marketing → Ulash'da.
 */
salesRouter.get('/chats/', async (req, res) => {
  const connections = await query(
    `SELECT provider FROM marketing_connections WHERE organization_id = $1`,
    [req.user.organizationId],
  );
  res.json({
    data: {
      results: [],
      count: 0,
      summary: { unread: 0, awaiting: 0 },
      channels: {
        telegram: false,
        instagram: connections.some((row) => row.provider === 'meta'),
        messenger: connections.some((row) => row.provider === 'meta'),
      },
    },
  });
});
