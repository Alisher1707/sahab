/**
 * Havola va QR (prod `/marketing/links/`): banner, flayer, vizitka uchun qisqa havola —
 * bosishlar va kelgan lidlar sanaladi. QR — PNG va A4 PDF.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { HttpError, notFound } from '#src/utils/httpError.js';
import { isUuid, onlySent } from '#src/utils/request.js';

import {
  instagramUrl,
  newCode,
  normalizeUrl,
  PLACEMENT_VALUES,
  placementLabel,
  placementOptions,
  shortUrl,
  TARGET_VALUES,
  targetOptions,
} from './common.js';
import { qrPdf, qrPng } from './qr.js';

export const linksRouter = Router();
linksRouter.use(requireAuth);

const LINK_SELECT = `
  SELECT l.id, l.code, l.name, l.placement, l.placement_note, l.target_kind, l.target_url,
         l.source_id AS source, s.name AS source_name,
         l.branch_id AS branch, b.name AS branch_name,
         l.campaign_id AS campaign, c.name AS campaign_name,
         l.ad_id AS ad, a.name AS ad_name,
         l.is_active, l.created_at,
         (SELECT count(*) FROM link_clicks k WHERE k.link_id = l.id)::int AS clicks,
         (SELECT count(*) FROM leads d WHERE d.link_id = l.id AND d.deleted_at IS NULL)::int AS leads_count
    FROM tracked_links l
    LEFT JOIN lead_sources s ON s.id = l.source_id
    LEFT JOIN branches b ON b.id = l.branch_id
    LEFT JOIN ad_campaigns c ON c.id = l.campaign_id
    LEFT JOIN ads a ON a.id = l.ad_id`;

/** Havola bosilganda qayerga olib borishi (manzil bo'lmasa — bo'sh satr) */
export function resolveTarget(link) {
  if (link.target_kind === 'url') return normalizeUrl(link.target_url);
  if (link.target_kind === 'instagram') return instagramUrl(link.target_url);
  // Telegram bot, sayt formasi va landing — tegishli bo'limlar ulanganda manzil paydo bo'ladi
  return '';
}

const apiPath = (id, kind) => `/api/v1/marketing/links/${id}/qr/${kind}/`;

const serialize = (lang) => (row) => ({
  ...row,
  label: placementLabel(lang, row.placement),
  bot: null,
  bot_name: null,
  website_form: null,
  website_form_name: null,
  target: resolveTarget(row),
  url: shortUrl(row.code),
  qr_png_url: apiPath(row.id, 'png'),
  qr_pdf_url: apiPath(row.id, 'pdf'),
});

/** GET /marketing/links/?q&placement&active=1 */
linksRouter.get('/', async (req, res) => {
  const params = [req.user.organizationId];
  const where = ['l.organization_id = $1', 'l.deleted_at IS NULL', 'l.referrer_student_id IS NULL'];
  const q = String(req.query.q ?? '').trim();
  if (q) {
    params.push(`%${q}%`);
    where.push(`(l.name ILIKE $${params.length} OR l.placement_note ILIKE $${params.length})`);
  }
  if (PLACEMENT_VALUES.includes(req.query.placement)) {
    params.push(req.query.placement);
    where.push(`l.placement = $${params.length}`);
  }
  if (req.query.active === '1') where.push('l.is_active');
  const rows = await query(
    `${LINK_SELECT} WHERE ${where.join(' AND ')} ORDER BY l.created_at DESC`,
    params,
  );
  res.json({ data: rows.map(serialize(req.lang)) });
});

/** GET /marketing/links/options/ — forma uchun ro'yxatlar */
linksRouter.get('/options/', async (req, res) => {
  const org = req.user.organizationId;
  const [sources, branches, campaigns, ads] = await Promise.all([
    query(
      'SELECT id, name FROM lead_sources WHERE organization_id = $1 AND is_active ORDER BY sort, name',
      [org],
    ),
    query('SELECT id, name FROM branches WHERE organization_id = $1 ORDER BY name', [org]),
    query(
      `SELECT id, name FROM ad_campaigns WHERE organization_id = $1
        ORDER BY (status = 'ACTIVE') DESC, created_at DESC`,
      [org],
    ),
    query(
      `SELECT a.id, a.name, a.campaign_id AS campaign FROM ads a
         JOIN ad_campaigns c ON c.id = a.campaign_id
        WHERE c.organization_id = $1 ORDER BY a.created_at DESC`,
      [org],
    ),
  ]);
  res.json({
    data: {
      placements: placementOptions(req.lang),
      targets: targetOptions(req.lang),
      bots: [],
      forms: [],
      landing_url: null,
      sources,
      branches,
      campaigns,
      ads,
    },
  });
});

const optionalId = z
  .string()
  .uuid()
  .nullish()
  .transform((v) => v || null);

const linkSchema = z.object({
  name: z.string().trim().min(1).max(200),
  placement: z.enum(PLACEMENT_VALUES).default('banner'),
  placement_note: z.string().trim().max(200).default(''),
  target_kind: z.enum(TARGET_VALUES).default('url'),
  target_url: z.string().trim().max(1000).default(''),
  bot: optionalId,
  website_form: optionalId,
  source: optionalId,
  branch: optionalId,
  campaign: optionalId,
  ad: optionalId,
  is_active: z.boolean().optional(),
});

/** Tanlangan manba/filial/kampaniya/e'lon shu markazniki ekanini tekshiradi */
async function ownedRefs(org, body) {
  const check = async (table, id) => {
    if (!id) return null;
    const row = await queryOne(`SELECT id FROM ${table} WHERE id = $1 AND organization_id = $2`, [
      id,
      org,
    ]);
    return row ? id : null;
  };
  const campaign = await check('ad_campaigns', body.campaign);
  let ad = null;
  if (campaign && body.ad) {
    const row = await queryOne('SELECT id FROM ads WHERE id = $1 AND campaign_id = $2', [
      body.ad,
      campaign,
    ]);
    ad = row?.id ?? null;
  }
  return {
    source: await check('lead_sources', body.source),
    branch: await check('branches', body.branch),
    campaign,
    ad,
  };
}

const targetUrlOf = (body) =>
  body.target_kind === 'url' || body.target_kind === 'instagram' ? body.target_url : '';

async function findLink(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `${LINK_SELECT} WHERE l.id = $1 AND l.organization_id = $2 AND l.deleted_at IS NULL`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

/** POST /marketing/links/ */
linksRouter.post('/', async (req, res) => {
  const body = linkSchema
    .refine((v) => v.target_kind !== 'url' || v.target_url, { path: ['target_url'] })
    .parse(req.body);
  const refs = await ownedRefs(req.user.organizationId, body);
  let created = null;
  // Kod noyob bo'lishi kerak — to'qnashuv juda kam, bir necha urinish yetarli
  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    created = await queryOne(
      `INSERT INTO tracked_links (organization_id, code, name, placement, placement_note,
         target_kind, target_url, source_id, branch_id, campaign_id, ad_id, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (code) DO NOTHING RETURNING id`,
      [
        req.user.organizationId,
        newCode(),
        body.name,
        body.placement,
        body.placement_note,
        body.target_kind,
        targetUrlOf(body),
        refs.source,
        refs.branch,
        refs.campaign,
        refs.ad,
        req.user.id,
      ],
    );
  }
  req.params.id = created.id;
  const row = await findLink(req);
  res.status(201).json({ data: serialize(req.lang)(row) });
});

/** PATCH /marketing/links/:id/ */
linksRouter.patch('/:id/', async (req, res) => {
  const link = await findLink(req);
  const body = onlySent(
    linkSchema
      .partial()
      .extend({ name: z.string().trim().min(1).max(200).optional() })
      .parse(req.body),
    req.body,
  );
  const merged = { ...link, ...body };
  if (merged.target_kind === 'url' && !merged.target_url) {
    throw new HttpError(400, 'validation_error', { details: { target_url: 'Required' } });
  }
  const refs = await ownedRefs(req.user.organizationId, {
    source: 'source' in body ? body.source : link.source,
    branch: 'branch' in body ? body.branch : link.branch,
    campaign: 'campaign' in body ? body.campaign : link.campaign,
    ad: 'ad' in body ? body.ad : link.ad,
  });
  await query(
    `UPDATE tracked_links SET name = $2, placement = $3, placement_note = $4, target_kind = $5,
       target_url = $6, source_id = $7, branch_id = $8, campaign_id = $9, ad_id = $10,
       is_active = $11, updated_at = now()
     WHERE id = $1`,
    [
      link.id,
      merged.name,
      merged.placement,
      merged.placement_note,
      merged.target_kind,
      targetUrlOf(merged),
      refs.source,
      refs.branch,
      refs.campaign,
      refs.ad,
      merged.is_active,
    ],
  );
  const row = await findLink(req);
  res.json({ data: serialize(req.lang)(row) });
});

/** DELETE /marketing/links/:id/ — havola o'chiriladi (statistika saqlanadi) */
linksRouter.delete('/:id/', async (req, res) => {
  const link = await findLink(req);
  await query('UPDATE tracked_links SET deleted_at = now(), is_active = false WHERE id = $1', [
    link.id,
  ]);
  res.status(204).end();
});

/** GET /marketing/links/:id/qr/png/?size=512 · /qr/pdf/ */
linksRouter.get('/:id/qr/:kind/', async (req, res) => {
  const link = await findLink(req);
  const url = shortUrl(link.code);
  res.setHeader('Cache-Control', 'private, max-age=600');
  if (req.params.kind === 'pdf') {
    res.type('application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="qr-${link.code}.pdf"`);
    return res.send(qrPdf(url, { title: link.name, caption: url.replace(/^https?:\/\//, '') }));
  }
  if (req.params.kind !== 'png') throw notFound();
  res.type('image/png');
  return res.send(await qrPng(url, req.query.size));
});
