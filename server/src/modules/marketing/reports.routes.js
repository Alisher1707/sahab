/**
 * Marketing → Hisobotlar (prod `/marketing/reports/...`): kanallar kesimida lid → aloqa → sinov →
 * to'lov voronkasi va xarajat (so'mda), kampaniya / e'lon / havola tafsilotlari, Facebook Lead Ads,
 * postlar natijasi, organik va target ulushi, Excel eksport.
 *
 * Xarajat: Meta kabinetidan (valyuta kursi bo'yicha so'mga) + qo'lda kiritilgan (davrga mutanosib).
 * Kampaniya xarajati Facebook / Instagram kanallariga shu kampaniya lidlari ulushida bo'linadi.
 */
import ExcelJS from 'exceljs';
import { Router } from 'express';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid, todayIso } from '#src/utils/request.js';

import { CHANNELS, shortUrl } from './common.js';

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

export const PAID_CHANNELS = [
  'facebook_ads',
  'instagram_ads',
  'messenger_ads',
  'telegram_ads',
  'youtube_ads',
  'link',
];
const META_CHANNELS = ['facebook_ads', 'instagram_ads', 'messenger_ads'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 864e5;

const CHANNEL_LABELS = {
  facebook_ads: { uz: 'Facebook reklama', ru: 'Реклама Facebook', en: 'Facebook ads' },
  instagram_ads: { uz: 'Instagram reklama', ru: 'Реклама Instagram', en: 'Instagram ads' },
  messenger_ads: { uz: 'Messenger reklama', ru: 'Реклама Messenger', en: 'Messenger ads' },
  instagram_organic: {
    uz: 'Instagram (organik)',
    ru: 'Instagram (органика)',
    en: 'Instagram (organic)',
  },
  facebook_organic: {
    uz: 'Facebook (organik)',
    ru: 'Facebook (органика)',
    en: 'Facebook (organic)',
  },
  messenger_organic: {
    uz: 'Messenger (organik)',
    ru: 'Messenger (органика)',
    en: 'Messenger (organic)',
  },
  telegram_ads: { uz: 'Telegram reklama', ru: 'Реклама Telegram', en: 'Telegram ads' },
  telegram_channel: { uz: 'Telegram kanal', ru: 'Telegram-канал', en: 'Telegram channel' },
  telegram_organic: {
    uz: 'Telegram (organik)',
    ru: 'Telegram (органика)',
    en: 'Telegram (organic)',
  },
  youtube_organic: { uz: 'YouTube (organik)', ru: 'YouTube (органика)', en: 'YouTube (organic)' },
  youtube_ads: { uz: 'YouTube reklama', ru: 'Реклама YouTube', en: 'YouTube ads' },
  website: { uz: 'Sayt', ru: 'Сайт', en: 'Website' },
  call: { uz: "Qo'ng'iroq", ru: 'Звонок', en: 'Call' },
  walk_in: { uz: "O'zi kelgan", ru: 'Пришёл сам', en: 'Walk-in' },
  referral: { uz: 'Tavsiya', ru: 'Рекомендация', en: 'Referral' },
  link: { uz: 'Havola / QR', ru: 'Ссылка / QR', en: 'Link / QR' },
  other: { uz: 'Boshqa', ru: 'Другое', en: 'Other' },
};
export const channelLabel = (lang, key) => pick(lang, CHANNEL_LABELS[key] ?? CHANNEL_LABELS.other);

/* ---------- Davr ---------- */

const iso = (date) => todayIso(date);
const addDays = (value, n) => iso(new Date(new Date(`${value}T00:00:00`).getTime() + n * DAY));

/** `?date_from&date_to` (standart — joriy oy) va solishtirish uchun oldingi teng davr */
export function periodsOf(params) {
  const today = todayIso();
  const from = ISO.test(params.date_from ?? '') ? params.date_from : `${today.slice(0, 7)}-01`;
  const to = ISO.test(params.date_to ?? '') ? params.date_to : today;
  if (from > to) throw badRequest();
  const days = Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / DAY) + 1;
  const prevTo = addDays(from, -1);
  return { from, to, days, prev: { from: addDays(prevTo, -(days - 1)), to: prevTo } };
}

/* ---------- Xarajat ---------- */

async function ratesOf(org) {
  const row = await queryOne(`SELECT settings FROM marketing_settings WHERE organization_id = $1`, [
    org,
  ]);
  return { UZS: 1, ...row?.settings?.currency_rates };
}

/**
 * Davrdagi xarajat (so'mda) kanal / kampaniya / e'lon / havola kesimida.
 * Kursi yo'q valyuta `unconverted`ga tushadi va so'm ustunlariga qo'shilmaydi.
 */
async function spendOf(org, { from, to }) {
  const rates = await ratesOf(org);
  const [insights, manual, split] = await Promise.all([
    query(
      `SELECT i.campaign_id, i.ad_id, a.currency, sum(i.spend)::float AS spend
         FROM ad_insights i JOIN ad_campaigns c ON c.id = i.campaign_id
         JOIN ad_accounts a ON a.id = c.ad_account_id
        WHERE c.organization_id = $1 AND a.is_active AND i.date BETWEEN $2 AND $3
        GROUP BY 1, 2, 3`,
      [org, from, to],
    ),
    query(
      `SELECT id, channel, campaign_id, link_id, amount::float AS amount,
              greatest(0, least(date_to, $3::date) - greatest(date_from, $2::date) + 1) AS overlap,
              date_to - date_from + 1 AS total
         FROM manual_spend WHERE organization_id = $1 AND date_from <= $3 AND date_to >= $2`,
      [org, from, to],
    ),
    // Kampaniya lidlari kanal bo'yicha — xarajatni Facebook / Instagram'ga bo'lish uchun
    query(
      `SELECT campaign_id, channel, count(*)::int AS n FROM leads
        WHERE organization_id = $1 AND deleted_at IS NULL AND campaign_id IS NOT NULL
          AND created_at::date BETWEEN $2 AND $3
        GROUP BY 1, 2`,
      [org, from, to],
    ),
  ]);
  const add = (map, key, value) => map.set(key, (map.get(key) ?? 0) + value);
  const byChannel = new Map();
  const byCampaign = new Map();
  const byAd = new Map();
  const byLink = new Map();
  const unconverted = new Map();

  // Insights e'lon kesimida (yoki e'lon bo'linmasi yo'q bo'lsa — kampaniya kesimida) saqlanadi
  for (const row of insights) {
    const rate = rates[row.currency];
    if (!rate) {
      add(unconverted, row.currency, row.spend);
      continue;
    }
    const uzs = row.spend * rate;
    add(byCampaign, row.campaign_id, uzs);
    if (row.ad_id) add(byAd, row.ad_id, uzs);
  }
  for (const [campaign, uzs] of byCampaign) {
    const rows = split.filter((row) => row.campaign_id === campaign);
    const total = rows.reduce((sum, row) => sum + row.n, 0);
    if (!total) add(byChannel, 'facebook_ads', uzs);
    else rows.forEach((row) => add(byChannel, row.channel, (uzs * row.n) / total));
  }
  for (const row of manual) {
    const part = row.total > 0 ? (row.amount * row.overlap) / row.total : 0;
    add(byChannel, row.channel, part);
    if (row.campaign_id) add(byCampaign, row.campaign_id, part);
    if (row.link_id) add(byLink, row.link_id, part);
  }
  return {
    byChannel,
    byCampaign,
    byAd,
    byLink,
    total: [...byChannel.values()].reduce((sum, value) => sum + value, 0),
    unconverted: [...unconverted].map(([currency, amount]) => ({
      currency,
      amount: Math.round(amount * 100) / 100,
    })),
  };
}

/* ---------- Lidlar voronkasi ---------- */

const EXACT = `l.attribution_kind IS NOT NULL AND l.attribution_kind <> 'manual'`;
const CONTACTED = `(coalesce(st.sort, 0) >= 1 OR l.trial_at IS NOT NULL OR l.paid_at IS NOT NULL)`;
const TRIAL = `(l.trial_at IS NOT NULL OR l.paid_at IS NOT NULL)`;
const PAID = `l.paid_at IS NOT NULL`;

/** Lidlar soni kalit bo'yicha: lid, aloqa, sinov, to'lov, tushum, aniq atributsiya */
async function funnel(org, { from, to }, keyExpr, where = 'TRUE', params = []) {
  return query(
    `SELECT ${keyExpr} AS key, count(*)::int AS leads,
            count(*) FILTER (WHERE ${CONTACTED})::int AS contacted,
            count(*) FILTER (WHERE ${TRIAL})::int AS trials,
            count(*) FILTER (WHERE ${PAID})::int AS paid,
            coalesce(sum(l.paid_amount) FILTER (WHERE ${PAID}), 0)::float AS revenue,
            count(*) FILTER (WHERE ${EXACT})::int AS exact
       FROM leads l LEFT JOIN lead_stages st ON st.id = l.stage_id
      WHERE l.organization_id = $1 AND l.deleted_at IS NULL
        AND l.created_at::date BETWEEN $2 AND $3 AND ${where}
      GROUP BY 1`,
    [org, from, to, ...params],
  );
}

const round = (value) => Math.round(value);

/** Ko'rsatkichlar qatori: xarajat, lid narxi, o'quvchi narxi, aniq ulush */
function metrics(row = {}, spend = 0) {
  const leads = row.leads ?? 0;
  const paid = row.paid ?? 0;
  return {
    spend: round(spend),
    leads,
    cpl: leads > 0 && spend > 0 ? round(spend / leads) : null,
    contacted: row.contacted ?? 0,
    trials: row.trials ?? 0,
    paid,
    cps: paid > 0 && spend > 0 ? round(spend / paid) : null,
    revenue: round(row.revenue ?? 0),
    exact_share: leads > 0 ? Math.round(((row.exact ?? 0) / leads) * 100) : null,
  };
}

const sumRows = (rows) =>
  rows.reduce(
    (sum, row) => {
      ['leads', 'contacted', 'trials', 'paid', 'revenue', 'exact'].forEach((key) => {
        sum[key] += row[key] ?? 0;
      });
      return sum;
    },
    { leads: 0, contacted: 0, trials: 0, paid: 0, revenue: 0, exact: 0 },
  );

/* ---------- Umumiy kartalar ---------- */

async function cards(org, period) {
  const [spend, rows] = await Promise.all([spendOf(org, period), funnel(org, period, `'all'`)]);
  return { ...metrics(rows[0], spend.total), unconverted: spend.unconverted };
}

/** GET /marketing/reports/summary/ */
reportsRouter.get('/reports/summary/', async (req, res) => {
  const org = req.user.organizationId;
  const period = periodsOf(req.query);
  const [current, prev] = await Promise.all([cards(org, period), cards(org, period.prev)]);
  res.json({
    data: {
      period: { from: period.from, to: period.to },
      prev_period: period.prev,
      current,
      prev,
      unconverted: current.unconverted,
    },
  });
});

/* ---------- Kanallar ---------- */

async function channelRows(org, period, lang) {
  const [spend, rows] = await Promise.all([spendOf(org, period), funnel(org, period, 'l.channel')]);
  const keys = new Set([...rows.map((row) => row.key), ...spend.byChannel.keys()]);
  const list = [...keys]
    .filter((key) => CHANNELS.includes(key))
    .map((key) => ({
      key,
      label: channelLabel(lang, key),
      kind: PAID_CHANNELS.includes(key) ? 'paid' : 'organic',
      drill: META_CHANNELS.includes(key) ? 'campaigns' : key === 'link' ? 'links' : null,
      ...metrics(
        rows.find((row) => row.key === key),
        spend.byChannel.get(key) ?? 0,
      ),
    }))
    .sort((a, b) =>
      a.kind === b.kind ? b.leads - a.leads || b.spend - a.spend : a.kind === 'paid' ? -1 : 1,
    );
  return {
    rows: list,
    total: metrics(sumRows(rows), spend.total),
    unconverted: spend.unconverted,
  };
}

reportsRouter.get('/reports/channels/', async (req, res) => {
  const period = periodsOf(req.query);
  res.json({
    data: { ...(await channelRows(req.user.organizationId, period, req.lang)), social_pending: 0 },
  });
});

/** GET /marketing/reports/channels/:key/campaigns/ — Meta kanali kampaniyalari yoki havolalar */
reportsRouter.get('/reports/channels/:key/campaigns/', async (req, res) => {
  const org = req.user.organizationId;
  const key = req.params.key;
  if (!CHANNELS.includes(key)) throw notFound();
  const period = periodsOf(req.query);
  const spend = await spendOf(org, period);

  if (key === 'link') {
    const [rows, links] = await Promise.all([
      funnel(org, period, `coalesce(l.link_id::text, 'none')`, `l.channel = 'link'`),
      query(
        `SELECT id, code, name, placement, placement_note FROM tracked_links
          WHERE organization_id = $1 AND deleted_at IS NULL AND referrer_student_id IS NULL`,
        [org],
      ),
    ]);
    const list = links
      .map((link) => ({
        id: link.id,
        name: link.name || link.code,
        note: link.placement_note,
        url: shortUrl(link.code),
        ...metrics(
          rows.find((row) => row.key === link.id),
          spend.byLink.get(link.id) ?? 0,
        ),
      }))
      .filter((row) => row.leads > 0 || row.spend > 0);
    const none = rows.find((row) => row.key === 'none');
    if (none) list.push({ id: 'none', name: null, ...metrics(none, 0) });
    res.json({ data: { kind: 'links', rows: list.sort((a, b) => b.leads - a.leads) } });
    return;
  }

  const [rows, campaigns] = await Promise.all([
    funnel(org, period, `coalesce(l.campaign_id::text, 'none')`, `l.channel = $4`, [key]),
    query(`SELECT c.id, c.name, c.status FROM ad_campaigns c WHERE c.organization_id = $1`, [org]),
  ]);
  // Kampaniya xarajati kanallar orasida lidlar ulushida bo'lingan — shu kanal ulushi
  const shares = await query(
    `SELECT campaign_id, count(*) FILTER (WHERE channel = $4)::float / count(*) AS share
       FROM leads WHERE organization_id = $1 AND deleted_at IS NULL AND campaign_id IS NOT NULL
        AND created_at::date BETWEEN $2 AND $3 GROUP BY 1`,
    [org, period.from, period.to, key],
  );
  const shareOf = (id) => {
    const row = shares.find((item) => item.campaign_id === id);
    if (row) return row.share;
    return key === 'facebook_ads' ? 1 : 0;
  };
  const list = campaigns
    .map((campaign) => ({
      id: campaign.id,
      name: campaign.name,
      status: campaign.status,
      ...metrics(
        rows.find((row) => row.key === campaign.id),
        (spend.byCampaign.get(campaign.id) ?? 0) * shareOf(campaign.id),
      ),
    }))
    .filter((row) => row.leads > 0 || row.spend > 0);
  const none = rows.find((row) => row.key === 'none');
  if (none) list.push({ id: 'none', name: null, status: null, ...metrics(none, 0) });
  res.json({
    data: { kind: 'campaigns', rows: list.sort((a, b) => b.spend - a.spend || b.leads - a.leads) },
  });
});

/** Kampaniya xarajatining shu kanalga tushadigan ulushi (lidlar ulushida; lid yo'q bo'lsa — Facebook) */
async function channelShare(org, period, campaignId, channel) {
  if (!channel) return 1;
  const row = await queryOne(
    `SELECT count(*) FILTER (WHERE channel = $5)::float / nullif(count(*), 0) AS share FROM leads
      WHERE organization_id = $1 AND deleted_at IS NULL AND campaign_id = $4
        AND created_at::date BETWEEN $2 AND $3`,
    [org, period.from, period.to, campaignId, channel],
  );
  if (row?.share !== null && row?.share !== undefined) return row.share;
  return channel === 'facebook_ads' ? 1 : 0;
}

/** GET /marketing/reports/campaigns/:id/ads/?channel */
reportsRouter.get('/reports/campaigns/:id/ads/', async (req, res) => {
  const org = req.user.organizationId;
  if (!isUuid(req.params.id)) throw notFound();
  const period = periodsOf(req.query);
  const channel = CHANNELS.includes(req.query.channel) ? req.query.channel : null;
  const [spend, rows, ads] = await Promise.all([
    spendOf(org, period),
    funnel(
      org,
      period,
      `coalesce(l.ad_id::text, 'none')`,
      `l.campaign_id = $4 AND ($5::text IS NULL OR l.channel = $5)`,
      [req.params.id, channel],
    ),
    query(
      `SELECT id, name, status, thumbnail_url FROM ads WHERE campaign_id = $1 ORDER BY created_at`,
      [req.params.id],
    ),
  ]);
  const share = await channelShare(org, period, req.params.id, channel);
  const list = ads.map((ad) => ({
    id: ad.id,
    name: ad.name,
    status: ad.status,
    thumbnail_url: ad.thumbnail_url,
    ...metrics(
      rows.find((row) => row.key === ad.id),
      (spend.byAd.get(ad.id) ?? 0) * share,
    ),
  }));
  const none = rows.find((row) => row.key === 'none');
  if (none) list.push({ id: 'none', name: null, status: null, ...metrics(none, 0) });
  res.json({ data: { rows: list } });
});

/* ---------- Lidlar ro'yxati ---------- */

const METRIC_WHERE = { lead: 'TRUE', contacted: CONTACTED, trial: TRIAL, paid: PAID };

/** GET /marketing/reports/leads/?channel&kind&campaign&ad&link&metric&limit&offset */
reportsRouter.get('/reports/leads/', async (req, res) => {
  const org = req.user.organizationId;
  const period = periodsOf(req.query);
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const metric = METRIC_WHERE[req.query.metric] ?? 'TRUE';
  const params = [org, period.from, period.to];
  const where = [
    `l.organization_id = $1`,
    `l.deleted_at IS NULL`,
    `l.created_at::date BETWEEN $2 AND $3`,
    metric,
  ];
  const bind = (sql, value) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };
  if (CHANNELS.includes(req.query.channel)) bind('l.channel = ?', req.query.channel);
  if (req.query.kind === 'paid') bind('l.channel = ANY(?)', PAID_CHANNELS);
  if (req.query.kind === 'organic') bind('NOT (l.channel = ANY(?))', PAID_CHANNELS);
  for (const [param, column] of [
    ['campaign', 'campaign_id'],
    ['ad', 'ad_id'],
    ['link', 'link_id'],
  ]) {
    const value = req.query[param];
    if (value === 'none') where.push(`l.${column} IS NULL`);
    else if (isUuid(value)) bind(`l.${column} = ?`, value);
  }
  const condition = where.join(' AND ');
  const [rows, total] = await Promise.all([
    query(
      `SELECT l.id, l.full_name, l.phone_number, l.created_at, l.status, l.channel, l.attribution_kind,
              st.name AS stage_name, st.color AS stage_color,
              NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS responsible_name
         FROM leads l LEFT JOIN lead_stages st ON st.id = l.stage_id
         LEFT JOIN users u ON u.id = l.created_by
        WHERE ${condition}
        ORDER BY l.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
      params,
    ),
    queryOne(
      `SELECT count(*)::int AS n FROM leads l LEFT JOIN lead_stages st ON st.id = l.stage_id WHERE ${condition}`,
      params,
    ),
  ]);
  res.json({
    data: {
      results: rows.map((row) => ({
        ...row,
        channel_label: channelLabel(req.lang, row.channel),
        approx: !row.attribution_kind || row.attribution_kind === 'manual',
      })),
      count: total.n,
      limit,
      offset,
    },
  });
});

/* ---------- Facebook Lead Ads ---------- */

reportsRouter.get('/reports/facebook/', async (req, res) => {
  const org = req.user.organizationId;
  const period = periodsOf(req.query);
  const where = `l.channel = ANY($4) AND l.campaign_id IS NOT NULL`;
  const [spend, byCampaign, byAd, lost, campaigns, ads] = await Promise.all([
    spendOf(org, period),
    funnel(org, period, 'l.campaign_id::text', where, [META_CHANNELS]),
    funnel(org, period, `coalesce(l.ad_id::text, 'none')`, where, [META_CHANNELS]),
    query(
      `SELECT coalesce(ad_id::text, campaign_id::text) AS key, count(*)::int AS n FROM leads
        WHERE organization_id = $1 AND deleted_at IS NULL AND status = 'lost' AND channel = ANY($4)
          AND created_at::date BETWEEN $2 AND $3 GROUP BY 1`,
      [org, period.from, period.to, META_CHANNELS],
    ),
    query(`SELECT id, name, status FROM ad_campaigns WHERE organization_id = $1`, [org]),
    query(
      `SELECT a.id, a.campaign_id, a.name, a.status, a.thumbnail_url FROM ads a
         JOIN ad_campaigns c ON c.id = a.campaign_id WHERE c.organization_id = $1`,
      [org],
    ),
  ]);
  const lostOf = (id) => lost.find((row) => row.key === id)?.n ?? 0;
  const rows = campaigns
    .map((campaign) => {
      const children = ads
        .filter((ad) => ad.campaign_id === campaign.id)
        .map((ad) => ({
          id: ad.id,
          name: ad.name,
          status: ad.status,
          thumbnail_url: ad.thumbnail_url,
          form: null,
          lost: lostOf(ad.id),
          ...metrics(
            byAd.find((row) => row.key === ad.id),
            spend.byAd.get(ad.id) ?? 0,
          ),
        }))
        .filter((ad) => ad.leads > 0);
      return {
        id: campaign.id,
        name: campaign.name,
        status: campaign.status,
        lost: children.reduce((sum, ad) => sum + ad.lost, 0),
        ...metrics(
          byCampaign.find((row) => row.key === campaign.id),
          spend.byCampaign.get(campaign.id) ?? 0,
        ),
        ads: children,
      };
    })
    .filter((row) => row.leads > 0)
    .sort((a, b) => b.leads - a.leads);
  res.json({ data: { rows } });
});

reportsRouter.get('/reports/facebook/ads/:id/lost-reasons/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const period = periodsOf(req.query);
  const rows = await query(
    `SELECT coalesce(NULLIF(trim(lost_reason), ''), '—') AS reason, count(*)::int AS n FROM leads
      WHERE organization_id = $1 AND ad_id = $2 AND status = 'lost' AND deleted_at IS NULL
        AND created_at::date BETWEEN $3 AND $4
      GROUP BY 1 ORDER BY 2 DESC`,
    [req.user.organizationId, req.params.id, period.from, period.to],
  );
  res.json({ data: { rows } });
});

/* ---------- Postlar natijasi ---------- */

const POST_METRICS = [
  'reach',
  'impressions',
  'likes',
  'comments',
  'saves',
  'shares',
  'video_views',
];

reportsRouter.get('/reports/instagram/', async (req, res) => {
  const period = periodsOf(req.query);
  const network = ['instagram', 'facebook', 'telegram', 'youtube'].includes(req.query.network)
    ? req.query.network
    : null;
  const rows = await query(
    `SELECT t.id, t.network, t.external_url, t.published_at, t.metrics, p.text, p.kind,
            (SELECT m.file_path FROM marketing_post_media m WHERE m.post_id = p.id ORDER BY m.sort LIMIT 1) AS thumb
       FROM marketing_post_targets t JOIN marketing_posts p ON p.id = t.post_id
      WHERE p.organization_id = $1 AND t.status = 'published' AND p.deleted_at IS NULL
        AND t.published_at::date BETWEEN $2 AND $3 AND ($4::text IS NULL OR t.network = $4)
      ORDER BY t.published_at DESC`,
    [req.user.organizationId, period.from, period.to, network],
  );
  const items = rows.map((row) => ({
    id: row.id,
    network: row.network,
    url: row.external_url,
    published_at: row.published_at,
    caption: row.text,
    media_type: row.kind,
    thumbnail_url: row.thumb ? `/media/${row.thumb}` : null,
    leads: 0,
    ...Object.fromEntries(POST_METRICS.map((key) => [key, Number(row.metrics?.[key] ?? 0)])),
  }));
  const totals = Object.fromEntries(
    ['reach', 'likes', 'comments', 'leads'].map((key) => [
      key,
      items.reduce((sum, item) => sum + item[key], 0),
    ]),
  );
  res.json({ data: { items, totals: { posts: items.length, ...totals } } });
});

/* ---------- Organik va target ---------- */

reportsRouter.get('/reports/organic/', async (req, res) => {
  const org = req.user.organizationId;
  const custom = ISO.test(req.query.date_from ?? '') && ISO.test(req.query.date_to ?? '');
  let from;
  let to;
  if (custom) {
    ({ from, to } = periodsOf(req.query));
  } else {
    const now = new Date();
    from = iso(new Date(now.getFullYear(), now.getMonth() - 5, 1));
    to = todayIso();
  }
  const rows = await query(
    `SELECT to_char(created_at, 'YYYY-MM') AS month,
            count(*) FILTER (WHERE channel = ANY($4))::int AS paid,
            count(*) FILTER (WHERE NOT (channel = ANY($4)) AND channel <> 'other')::int AS organic,
            count(*) FILTER (WHERE channel = 'other')::int AS unknown,
            count(*) FILTER (WHERE NOT (channel = ANY($4)) AND channel <> 'other' AND attribution_kind <> 'manual')::int AS organic_exact
       FROM leads WHERE organization_id = $1 AND deleted_at IS NULL AND created_at::date BETWEEN $2 AND $3
      GROUP BY 1 ORDER BY 1`,
    [org, from, to, PAID_CHANNELS],
  );
  const months = [];
  for (
    let d = new Date(`${from.slice(0, 7)}-01T00:00:00`);
    iso(d) <= to;
    d.setMonth(d.getMonth() + 1)
  ) {
    const key = iso(d).slice(0, 7);
    const row = rows.find((item) => item.month === key);
    months.push({
      month: key,
      paid: row?.paid ?? 0,
      organic: row?.organic ?? 0,
      organic_exact: row?.organic_exact ?? 0,
      unknown: row?.unknown ?? 0,
    });
  }
  const paid = months.reduce((sum, row) => sum + row.paid, 0);
  const organic = months.reduce((sum, row) => sum + row.organic, 0);
  res.json({
    data: {
      period: { from, to, custom },
      months,
      paid,
      organic,
      unknown: months.reduce((sum, row) => sum + row.unknown, 0),
      share: paid + organic > 0 ? Math.round((organic / (paid + organic)) * 100) : null,
      top_posts: [],
    },
  });
});

/* ---------- Excel ---------- */

const HEADERS = {
  uz: [
    'Kanal',
    'Turi',
    'Xarajat',
    'Lidlar',
    'Lid narxi',
    'Aloqa bo‘ldi',
    'Sinovga keldi',
    'To‘lov qildi',
    "O'quvchi narxi",
    'Tushum',
    'Aniq, %',
  ],
  ru: [
    'Канал',
    'Тип',
    'Расход',
    'Лиды',
    'Цена лида',
    'Связались',
    'Пришли на пробный',
    'Оплатили',
    'Цена ученика',
    'Выручка',
    'Точно, %',
  ],
  en: [
    'Channel',
    'Type',
    'Spend',
    'Leads',
    'CPL',
    'Contacted',
    'Trials',
    'Paid',
    'Cost per student',
    'Revenue',
    'Exact, %',
  ],
};
const KIND = {
  paid: { uz: 'Reklama', ru: 'Реклама', en: 'Paid' },
  organic: { uz: 'Organik', ru: 'Органика', en: 'Organic' },
};

reportsRouter.get('/reports/export.xlsx', async (req, res) => {
  const period = periodsOf(req.query);
  const data = await channelRows(req.user.organizationId, period, req.lang);
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet(pick(req.lang, { uz: 'Kanallar', ru: 'Каналы', en: 'Channels' }));
  sheet.addRow([`${period.from} — ${period.to}`]);
  sheet.addRow([]);
  const header = sheet.addRow(HEADERS[req.lang] ?? HEADERS.uz);
  header.font = { bold: true };
  const line = (row, label, kind) =>
    sheet.addRow([
      label,
      kind,
      row.spend,
      row.leads,
      row.cpl,
      row.contacted,
      row.trials,
      row.paid,
      row.cps,
      row.revenue,
      row.exact_share,
    ]);
  data.rows.forEach((row) => line(row, row.label, pick(req.lang, KIND[row.kind])));
  const total = line(data.total, pick(req.lang, { uz: 'Jami', ru: 'Итого', en: 'Total' }), '');
  total.font = { bold: true };
  sheet.columns.forEach((column, index) => {
    column.width = index === 0 ? 24 : 14;
    if (index >= 2) column.numFmt = '#,##0';
  });
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="marketing-${period.from}-${period.to}.xlsx"`,
  );
  await book.xlsx.write(res);
  res.end();
});
