/**
 * Kampaniyalar (prod `/marketing/campaigns/`): Meta kabinetidan sinxronlangan kampaniya va
 * e'lonlar ko'rsatkichlari + Sahab'dagi lidlar, sinov va sotuv; qo'lda kiritilgan xarajat
 * (`/marketing/manual-spend/`), reklama auditoriyalari va boostlar ro'yxati.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid, todayIso } from '#src/utils/request.js';

import { CHANNELS, shortUrl } from './common.js';

export const campaignsRouter = Router();
campaignsRouter.use(requireAuth);

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** `?date_from&date_to` — standart: oxirgi 30 kun */
export function periodOf(params) {
  const to = ISO.test(params.date_to ?? '') ? params.date_to : todayIso();
  const fallback = new Date(`${to}T00:00:00`);
  fallback.setDate(fallback.getDate() - 29);
  const from = ISO.test(params.date_from ?? '') ? params.date_from : todayIso(fallback);
  if (from > to) throw badRequest();
  return { from, to };
}

const round2 = (n) => Math.round(n * 100) / 100;
const cplOf = (spend, leads) => (leads > 0 && spend > 0 ? round2(spend / leads) : null);

/** Lidlar bo'yicha natija: kampaniya / e'lon kesimida (davrda kelgan lidlar) */
async function leadStats(org, { from, to }) {
  return query(
    `SELECT campaign_id, ad_id, count(*)::int AS leads,
            count(*) FILTER (WHERE trial_at IS NOT NULL OR paid_at IS NOT NULL)::int AS trial,
            count(*) FILTER (WHERE paid_at IS NOT NULL)::int AS sales
       FROM leads
      WHERE organization_id = $1 AND deleted_at IS NULL AND campaign_id IS NOT NULL
        AND created_at::date BETWEEN $2 AND $3
      GROUP BY campaign_id, ad_id`,
    [org, from, to],
  );
}

/** GET /marketing/campaigns/?date_from&date_to&ad_account */
campaignsRouter.get('/campaigns/', async (req, res) => {
  const org = req.user.organizationId;
  const period = periodOf(req.query);
  const account = isUuid(req.query.ad_account) ? req.query.ad_account : null;

  const accounts = await query(
    `SELECT id, name, currency FROM ad_accounts WHERE organization_id = $1 AND is_active AND EXISTS (SELECT 1 FROM marketing_connections mc WHERE mc.organization_id = $1 AND mc.provider = 'meta')
      ORDER BY name`,
    [org],
  );
  const campaigns = await query(
    `SELECT c.id, c.name, c.objective, c.status, c.daily_budget, a.currency
       FROM ad_campaigns c JOIN ad_accounts a ON a.id = c.ad_account_id
      WHERE c.organization_id = $1 AND a.is_active AND ($2::uuid IS NULL OR a.id = $2)
        AND EXISTS (SELECT 1 FROM marketing_connections mc WHERE mc.organization_id = $1 AND mc.provider = 'meta')
      ORDER BY (c.status = 'ACTIVE') DESC, c.started_at DESC NULLS LAST`,
    [org, account],
  );
  const ids = campaigns.map((c) => c.id);
  const [ads, insights, stats, links, manualRows] = await Promise.all([
    query(
      `SELECT id, campaign_id, name, status, thumbnail_url, title, body FROM ads
        WHERE campaign_id = ANY($1::uuid[]) ORDER BY created_at`,
      [ids],
    ),
    query(
      `SELECT campaign_id, ad_id, sum(spend)::float AS spend, sum(impressions)::int AS impressions,
              sum(clicks)::int AS clicks, sum(reach)::int AS reach, sum(leads_meta)::int AS leads_meta
         FROM ad_insights
        WHERE campaign_id = ANY($1::uuid[]) AND date BETWEEN $2 AND $3
        GROUP BY campaign_id, ad_id`,
      [ids, period.from, period.to],
    ),
    leadStats(org, period),
    query(
      `SELECT l.id, l.code, l.name, l.campaign_id,
              (SELECT count(*) FROM link_clicks k WHERE k.link_id = l.id
                 AND k.created_at::date BETWEEN $2 AND $3)::int AS clicks,
              (SELECT count(*) FROM leads d WHERE d.link_id = l.id AND d.deleted_at IS NULL
                 AND d.created_at::date BETWEEN $2 AND $3)::int AS leads_count
         FROM tracked_links l
        WHERE l.organization_id = $1 AND l.deleted_at IS NULL AND l.campaign_id IS NOT NULL`,
      [org, period.from, period.to],
    ),
    query(
      `SELECT m.id, m.channel, m.date_from, m.date_to, m.amount, m.note, m.campaign_id,
              COALESCE(l.name, c.name) AS link_name, NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS created_by_name
         FROM manual_spend m
         LEFT JOIN tracked_links l ON l.id = m.link_id
         LEFT JOIN ad_campaigns c ON c.id = m.campaign_id
         LEFT JOIN users u ON u.id = m.created_by
        WHERE m.organization_id = $1 AND m.date_from <= $3 AND m.date_to >= $2
        ORDER BY m.date_from DESC, m.created_at DESC`,
      [org, period.from, period.to],
    ),
  ]);

  const metric = (campaignId, adId) => {
    const rows = insights.filter(
      (r) => r.campaign_id === campaignId && (adId === undefined || r.ad_id === adId),
    );
    const sum = (key) => rows.reduce((acc, r) => acc + Number(r[key] ?? 0), 0);
    const lead = stats.filter(
      (r) => r.campaign_id === campaignId && (adId === undefined || r.ad_id === adId),
    );
    const count = (key) => lead.reduce((acc, r) => acc + r[key], 0);
    return {
      spend: round2(sum('spend')),
      impressions: sum('impressions'),
      clicks: sum('clicks'),
      reach: sum('reach'),
      leads_meta: sum('leads_meta'),
      leads: count('leads'),
      trial: count('trial'),
      sales: count('sales'),
    };
  };

  const rows = campaigns.map((campaign) => {
    const totals = metric(campaign.id);
    const manual = manualRows
      .filter((m) => m.campaign_id === campaign.id)
      .reduce((acc, m) => acc + m.amount, 0);
    return {
      id: campaign.id,
      kind: 'campaign',
      name: campaign.name,
      objective: campaign.objective,
      status: campaign.status,
      effective_status: campaign.status,
      daily_budget: campaign.daily_budget,
      currency: campaign.currency,
      ...totals,
      manual_spend: manual,
      cpl: cplOf(totals.spend, totals.leads),
      ads: ads
        .filter((ad) => ad.campaign_id === campaign.id)
        .map((ad) => {
          const m = metric(campaign.id, ad.id);
          return {
            id: ad.id,
            kind: 'ad',
            name: ad.name,
            adset_name: null,
            status: ad.status,
            currency: campaign.currency,
            creative_image_url: ad.thumbnail_url,
            creative_title: ad.title,
            creative_body: ad.body,
            ...m,
            cpl: cplOf(m.spend, m.leads),
          };
        }),
      links: links
        .filter((link) => link.campaign_id === campaign.id)
        .map((link) => ({ ...link, url: shortUrl(link.code) })),
    };
  });

  // Jami: valyuta bo'yicha xarajat (Meta — kabinet valyutasi, qo'lda — so'm)
  const spendByCurrency = new Map();
  const addSpend = (currency, amount) => {
    if (amount > 0) spendByCurrency.set(currency, (spendByCurrency.get(currency) ?? 0) + amount);
  };
  rows.forEach((row) => addSpend(row.currency, row.spend));
  manualRows.forEach((m) => addSpend('UZS', m.amount));
  const sumRows = (key) => rows.reduce((acc, row) => acc + row[key], 0);

  // Kampaniyaga bog'lanmagan qo'lda xarajat kanallaridagi lidlar ham hisoblanadi
  const manualChannels = [
    ...new Set(manualRows.filter((m) => !m.campaign_id).map((m) => m.channel)),
  ];
  const channelLeads = manualChannels.length
    ? await queryOne(
        `SELECT count(*)::int AS leads,
                count(*) FILTER (WHERE trial_at IS NOT NULL OR paid_at IS NOT NULL)::int AS trial,
                count(*) FILTER (WHERE paid_at IS NOT NULL)::int AS sales
           FROM leads WHERE organization_id = $1 AND deleted_at IS NULL AND campaign_id IS NULL
            AND channel = ANY($2::text[]) AND created_at::date BETWEEN $3 AND $4`,
        [org, manualChannels, period.from, period.to],
      )
    : { leads: 0, trial: 0, sales: 0 };

  const spendItems = [...spendByCurrency].map(([currency, amount]) => ({
    currency,
    amount: round2(amount),
  }));
  const leadsTotal = sumRows('leads') + channelLeads.leads;
  const single = spendItems.length === 1 ? spendItems[0] : null;
  const metaCurrency = rows[0]?.currency ?? 'UZS';
  const totals = {
    spend_items: spendItems,
    leads: leadsTotal,
    trial: sumRows('trial') + channelLeads.trial,
    sales: sumRows('sales') + channelLeads.sales,
    currency: single ? single.currency : metaCurrency,
    cpl: single ? cplOf(single.amount, leadsTotal) : cplOf(sumRows('spend'), sumRows('leads')),
  };

  const groups = [];
  for (const row of manualRows) {
    let group = groups.find((g) => g.channel === row.channel);
    if (!group) {
      group = { channel: row.channel, label: null, amount: 0, rows: [] };
      groups.push(group);
    }
    group.amount += row.amount;
    group.rows.push({
      id: row.id,
      date_from: row.date_from,
      date_to: row.date_to,
      amount: row.amount,
      note: row.note,
      link_name: row.link_name,
      created_by_name: row.created_by_name,
    });
  }

  res.json({
    data: {
      period: { date_from: period.from, date_to: period.to },
      ad_accounts: accounts.map(({ id, name }) => ({ id, name })),
      rows,
      totals,
      manual: groups,
    },
  });
});

/** GET /marketing/campaigns/:id/leads/?date_from&date_to&ad&limit&offset */
campaignsRouter.get('/campaigns/:id/leads/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const org = req.user.organizationId;
  const campaign = await queryOne(
    'SELECT id FROM ad_campaigns WHERE id = $1 AND organization_id = $2',
    [req.params.id, org],
  );
  if (!campaign) throw notFound();
  const period = periodOf(req.query);
  const ad = isUuid(req.query.ad) ? req.query.ad : null;
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
  const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
  const where = `l.organization_id = $1 AND l.deleted_at IS NULL AND l.campaign_id = $2
    AND ($3::uuid IS NULL OR l.ad_id = $3) AND l.created_at::date BETWEEN $4 AND $5`;
  const params = [org, campaign.id, ad, period.from, period.to];
  const [{ count }] = await query(
    `SELECT count(*)::int AS count FROM leads l WHERE ${where}`,
    params,
  );
  const results = await query(
    `SELECT l.id, l.full_name, l.phone_number, l.created_at, l.status,
            s.name AS stage_name, s.color AS stage_color, NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS responsible_name
       FROM leads l
       LEFT JOIN lead_stages s ON s.id = l.stage_id
       LEFT JOIN users u ON u.id = l.created_by
      WHERE ${where}
      ORDER BY l.created_at DESC LIMIT $6 OFFSET $7`,
    [...params, limit, offset],
  );
  res.json({ data: { results, count, limit, offset, has_more: offset + results.length < count } });
});

/* ---------- Qo'lda kiritilgan xarajat ---------- */

const MANUAL_SAVED = { uz: "Xarajat qo'shildi", ru: 'Расход добавлен', en: 'Expense added' };
const MANUAL_DELETED = { uz: "Xarajat o'chirildi", ru: 'Расход удалён', en: 'Expense deleted' };

/** POST /marketing/manual-spend/ — { channel, date_from, date_to, amount, note?, campaign? } */
campaignsRouter.post('/manual-spend/', async (req, res) => {
  const body = z
    .object({
      channel: z.enum(CHANNELS),
      date_from: z.string().regex(ISO),
      date_to: z.string().regex(ISO),
      amount: z.number().int().positive().max(1e12),
      note: z.string().trim().max(500).default(''),
      campaign: z
        .string()
        .uuid()
        .nullish()
        .transform((v) => v || null),
    })
    .refine((v) => v.date_to >= v.date_from, { path: ['date_to'] })
    .parse(req.body);
  const org = req.user.organizationId;
  let campaign = null;
  if (body.campaign) {
    const row = await queryOne(
      'SELECT id FROM ad_campaigns WHERE id = $1 AND organization_id = $2',
      [body.campaign, org],
    );
    campaign = row?.id ?? null;
  }
  const row = await queryOne(
    `INSERT INTO manual_spend (organization_id, channel, date_from, date_to, amount, note,
       campaign_id, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      org,
      body.channel,
      body.date_from,
      body.date_to,
      body.amount,
      body.note,
      campaign,
      req.user.id,
    ],
  );
  res.status(201).json({ data: row, message: pick(req.lang, MANUAL_SAVED) });
});

/** DELETE /marketing/manual-spend/:id/ */
campaignsRouter.delete('/manual-spend/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    'DELETE FROM manual_spend WHERE id = $1 AND organization_id = $2 RETURNING id',
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  res.json({ message: pick(req.lang, MANUAL_DELETED) });
});

/* ---------- Reklama auditoriyalari va boostlar (Meta Marketing API) ---------- */

const META_ADS_OFF = {
  uz: "Meta reklama API'si serverda sozlanmagan — auditoriya yuborib bo'lmaydi",
  ru: 'Meta Marketing API не настроен на сервере — аудиторию отправить нельзя',
  en: 'Meta Marketing API is not configured on the server — audiences cannot be sent',
};

/** GET /marketing/audiences/ — Meta'ga yuborilgan auditoriyalar */
campaignsRouter.get('/audiences/', async (req, res) => {
  res.json({
    data: {
      enabled: false,
      reason: pick(req.lang, META_ADS_OFF),
      results: [],
      ratios: [0.01, 0.02, 0.03, 0.05, 0.1],
    },
  });
});

/** GET /marketing/boosts/ — postlardan ishga tushirilgan reklamalar */
campaignsRouter.get('/boosts/', async (req, res) => {
  res.json({ data: { results: [], can_manage: false } });
});
