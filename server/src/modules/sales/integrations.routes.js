/**
 * Sotuv → Lid manbalari: kanallar (Facebook Lead Ads, mijozlar boti, sayt formasi, Google Sheets,
 * telefoniya, Sahab platformasi) holati va "manba nomlari" — har kanal lidi qaysi manba bilan
 * tushishi (prod `/sales/integrations/standards/`). Marketing → Ulash sahifasida ham ko'rinadi.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';

export const integrationsRouter = Router();
integrationsRouter.use(requireAuth);

export const PROVIDERS = ['facebook', 'telegram', 'website', 'sheets', 'telephony', 'platform'];

const SAVED = { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' };

/** Kanallar holati: ulanganmi va nechta forma / bot / jadval sozlangan */
async function providerStatus(org) {
  const meta = await queryOne(
    `SELECT count(*)::int AS n FROM marketing_connections
      WHERE organization_id = $1 AND provider = 'meta'`,
    [org],
  );
  const forms = await queryOne(
    `SELECT count(*)::int AS n FROM web_forms WHERE organization_id = $1 AND is_active AND stage_id IS NOT NULL`,
    [org],
  );
  return {
    facebook: { connected: meta.n > 0, configured: meta.n },
    telegram: { connected: false, configured: 0 },
    website: { connected: forms.n > 0, configured: forms.n },
    sheets: { connected: false, configured: 0 },
    telephony: { connected: false, configured: 0 },
    platform: { connected: false, configured: 0, listed: false },
  };
}

async function standardsOf(org) {
  const [rows, sources, status] = await Promise.all([
    query(
      `SELECT st.provider, s.id AS source, s.name AS source_name, s.color AS source_color
         FROM lead_source_standards st JOIN lead_sources s ON s.id = st.source_id
        WHERE st.organization_id = $1`,
      [org],
    ),
    query(
      `SELECT id, name, color, channel FROM lead_sources
        WHERE organization_id = $1 AND is_active ORDER BY sort, name`,
      [org],
    ),
    providerStatus(org),
  ]);
  const byProvider = new Map(rows.map((row) => [row.provider, row]));
  return {
    standards: PROVIDERS.map((provider) => {
      const row = byProvider.get(provider);
      return {
        provider,
        source: row?.source ?? null,
        source_name: row?.source_name ?? null,
        source_color: row?.source_color ?? null,
        // Shu kanalning ulanishlari (bot, forma, sahifa) — hammasi standart nomda
        following_count: status[provider].configured,
        other_count: 0,
      };
    }),
    status,
    sources,
  };
}

/** GET /sales/integrations/standards/ */
integrationsRouter.get('/integrations/standards/', async (req, res) => {
  res.json({ data: await standardsOf(req.user.organizationId) });
});

const updateSchema = z.object({
  items: z
    .array(
      z.object({
        provider: z.enum(PROVIDERS),
        source: z.string().uuid(),
        move_others: z.boolean().optional(),
      }),
    )
    .min(1)
    .max(PROVIDERS.length),
});

/** PUT /sales/integrations/standards/ { items: [{ provider, source, move_others }] } */
integrationsRouter.put('/integrations/standards/', async (req, res) => {
  const org = req.user.organizationId;
  const { items } = updateSchema.parse(req.body);
  const ids = [...new Set(items.map((item) => item.source))];
  const found = await query(
    `SELECT id FROM lead_sources WHERE organization_id = $1 AND id = ANY($2::uuid[])`,
    [org, ids],
  );
  if (found.length !== ids.length) throw badRequest();

  await transaction(async (client) => {
    for (const item of items) {
      await client.query(
        `INSERT INTO lead_source_standards (organization_id, provider, source_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (organization_id, provider)
         DO UPDATE SET source_id = EXCLUDED.source_id, updated_at = now()`,
        [org, item.provider, item.source],
      );
    }
  });
  res.json({
    data: { ...(await standardsOf(org)), moved: 0 },
    message: pick(req.lang, SAVED),
  });
});
