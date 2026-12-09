/**
 * Ijtimoiy tarmoqlar doskasi (prod `/sales/social`, API `/marketing/social/...`):
 * Instagram Direct, Messenger va Mijozlar boti yozishmalari tushadigan tizim varonkasi,
 * AI suhbatdosh sozlamalari va holati, AI javoblari (tasdiq), eski yozishmalar, izoh avtomati.
 *
 * Xabarlar Meta webhook orqali keladi — Meta ilovasi "pages_messaging" ruxsatini olmaguncha
 * ulangan kanal holati `no_permission` bo'lib turadi (prod ham shunday ko'rsatadi).
 */
import { Router } from 'express';
import { z } from 'zod';

import { env } from '#src/config/env.js';
import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid, onlySent } from '#src/utils/request.js';

export const socialRouter = Router();
socialRouter.use(requireAuth);

const CHANNELS = ['instagram', 'messenger', 'telegram_bot'];
/** "O'zi yuboradi" rejimiga tayyorlik: kamida 10 ta baho va 80 % aniqlik (oxirgi 50 bahodan) */
const READINESS = { min_total: 10, min_rate: 80, window: 50 };
const BACKFILL_DAYS = 30;

const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  deleted: { uz: "O'chirildi", ru: 'Удалено', en: 'Deleted' },
  notProposed: {
    uz: "Bu javob allaqachon ko'rib chiqilgan",
    ru: 'Этот ответ уже рассмотрен',
    en: 'This reply has already been handled',
  },
  noChannel: {
    uz: "Xabar yuborib bo'lmaydi: kanal Meta xabar ruxsatini olmagan",
    ru: 'Нельзя отправить: у канала нет разрешения Meta на сообщения',
    en: 'Cannot send: the channel has no Meta messaging permission',
  },
  needRule: {
    uz: 'Izohga javob yoki Direct xabaridan kamida bittasini yozing',
    ru: 'Укажите ответ на комментарий или сообщение в Direct',
    en: 'Fill in a comment reply or a Direct message',
  },
};

/** Tizim varonkasi ustunlari (prod: hammasi tizimniki — qulf belgisi bilan) */
const SOCIAL_STAGES = [
  {
    key: 'social_new',
    color: '#3b82f6',
    name: { uz: 'Yangi xabar', ru: 'Новое сообщение', en: 'New message' },
  },
  {
    key: 'social_ai',
    color: '#8b5cf6',
    name: { uz: 'AI suhbatda', ru: 'В диалоге с AI', en: 'AI is chatting' },
  },
  {
    key: 'social_operator',
    color: '#f97316',
    name: { uz: 'Operator kerak', ru: 'Нужен оператор', en: 'Operator needed' },
  },
  {
    key: 'social_phone',
    color: '#14b8a6',
    name: { uz: 'Telefon oldi', ru: 'Телефон получен', en: 'Phone received' },
  },
  {
    key: 'social_no_reply',
    color: '#ec4899',
    name: { uz: 'Javob bermadi', ru: 'Не ответил', en: 'No reply' },
  },
];

const PIPELINE_NAME = { uz: 'Ijtimoiy tarmoqlar', ru: 'Соцсети', en: 'Social media' };

/** Tashkilotning ijtimoiy varonkasi (yo'q bo'lsa — yaratiladi) */
export async function ensureSocialPipeline(organizationId, lang) {
  const existing = await queryOne(
    `SELECT id FROM pipelines WHERE organization_id = $1 AND system_key = 'social'`,
    [organizationId],
  );
  if (existing) return existing.id;
  return transaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO pipelines (organization_id, name, color, is_locked, system_key, sort)
       VALUES ($1, $2, '#8b5cf6', true, 'social', 1000)
       ON CONFLICT (organization_id, system_key) WHERE system_key IS NOT NULL DO NOTHING
       RETURNING id`,
      [organizationId, pick(lang, PIPELINE_NAME)],
    );
    if (!rows[0]) {
      const again = await client.query(
        `SELECT id FROM pipelines WHERE organization_id = $1 AND system_key = 'social'`,
        [organizationId],
      );
      return again.rows[0].id;
    }
    const pipelineId = rows[0].id;
    for (const [index, stage] of SOCIAL_STAGES.entries()) {
      await client.query(
        `INSERT INTO lead_stages (organization_id, pipeline_id, name, color, sort, kind, system_key, is_locked)
         VALUES ($1, $2, $3, $4, $5, 'open', $6, true)`,
        [organizationId, pipelineId, pick(lang, stage.name), stage.color, index, stage.key],
      );
    }
    return pipelineId;
  });
}

/** Sozlamalar qatori (yo'q bo'lsa — standart qiymatlar bilan yaratiladi) */
async function loadSettings(organizationId) {
  await query(`INSERT INTO social_settings (organization_id) VALUES ($1) ON CONFLICT DO NOTHING`, [
    organizationId,
  ]);
  return queryOne(
    `SELECT s.*, NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS changed_by_name
       FROM social_settings s LEFT JOIN users u ON u.id = s.changed_by
      WHERE s.organization_id = $1`,
    [organizationId],
  );
}

/** Ulangan kanallar: Meta sahifalari (Messenger) va ularning Instagram akkauntlari */
async function channelInfo(organizationId) {
  const meta = await queryOne(
    `SELECT data FROM marketing_connections WHERE organization_id = $1 AND provider = 'meta'
      ORDER BY connected_at DESC LIMIT 1`,
    [organizationId],
  );
  const pages = meta?.data?.pages ?? [];
  const instagram = pages.filter((page) => page.instagram);
  const info = {};
  if (pages.length) {
    info.messenger = {
      name: pages[0].name,
      url: `https://facebook.com/${pages[0].id}`,
      more: pages.length - 1,
      // Xabarlar webhook orqali keladi: Meta ruxsati tasdiqlanmagan
      messaging: 'no_permission',
      routed: true,
    };
  }
  if (instagram.length) {
    info.instagram = {
      name: `@${instagram[0].instagram}`,
      url: `https://instagram.com/${instagram[0].instagram}`,
      more: instagram.length - 1,
      messaging: 'no_permission',
      routed: true,
    };
  }
  return info;
}

const serializeSettings = (row) => ({
  enabled: row.enabled,
  channels: { instagram: true, messenger: true, telegram_bot: false, ...row.channels },
  telegram_bot_to_social: row.telegram_bot_to_social,
  mode: row.mode,
  auto_threshold: row.auto_threshold,
  tells_price: row.tells_price,
  discusses_discount: row.discusses_discount,
  tone: row.tone,
  reply_in_customer_language: row.reply_in_customer_language,
  off_hours_mode: row.off_hours_mode,
  operator_quiet_minutes: row.operator_quiet_minutes,
  nudge_hours: row.nudge_hours,
  followup_sms_enabled: row.followup_sms_enabled,
  followup_sms_template: row.followup_sms_template,
  silent_days: row.silent_days,
  extra_instructions: row.extra_instructions,
});

/** Aniqlik: oxirgi 50 ta bahodagi to'g'ri javoblar ulushi */
async function readiness(organizationId) {
  const rows = await query(
    `SELECT verdict FROM social_replies WHERE organization_id = $1 AND verdict IS NOT NULL
      ORDER BY decided_at DESC NULLS LAST LIMIT ${READINESS.window}`,
    [organizationId],
  );
  const total = rows.length;
  const correct = rows.filter((row) => row.verdict).length;
  const accuracy = total ? Math.round((correct / total) * 100) : null;
  return {
    total,
    accuracy,
    min_total: READINESS.min_total,
    min_rate: READINESS.min_rate,
    ready: total >= READINESS.min_total && (accuracy ?? 0) >= READINESS.min_rate,
  };
}

/** AI holati (prod `ai.state`) */
function aiState(settings, channels, info) {
  const connected = CHANNELS.filter((channel) => channels[channel]);
  if (!connected.length) return 'no_channel';
  if (!settings.enabled) return 'stopped';
  const routed = connected.filter((channel) => settings.channels?.[channel] !== false);
  if (!routed.length) return 'channels_off';
  if (routed.every((channel) => info[channel]?.messaging === 'no_permission'))
    return 'no_permission';
  if (!env.aiApiKey) return 'no_key';
  return 'working';
}

/** GET /marketing/social/summary/ */
socialRouter.get('/social/summary/', async (req, res) => {
  const org = req.user.organizationId;
  const [pipelineId, settings, info, ready, counts, last] = await Promise.all([
    ensureSocialPipeline(org, req.lang),
    loadSettings(org),
    channelInfo(org),
    readiness(org),
    queryOne(
      `SELECT
         (SELECT count(*) FROM social_replies WHERE organization_id = $1 AND status = 'proposed')::int AS pending,
         (SELECT count(*) FROM leads l JOIN pipelines p ON p.id = l.pipeline_id
           WHERE p.organization_id = $1 AND p.system_key = 'social' AND l.deleted_at IS NULL
             AND l.chat_unread > 0)::int AS unread,
         (SELECT count(*) FROM social_replies WHERE organization_id = $1
           AND created_at >= current_date)::int AS replies_today,
         (SELECT count(*) FROM social_replies WHERE organization_id = $1
           AND created_at >= current_date AND status IN ('sent', 'edited'))::int AS sent_today`,
      [org],
    ),
    queryOne(
      `SELECT max(created_at) AS last_reply_at FROM social_replies WHERE organization_id = $1`,
      [org],
    ),
  ]);
  const channels = Object.fromEntries(CHANNELS.map((channel) => [channel, Boolean(info[channel])]));
  res.json({
    data: {
      module_enabled: true,
      pipeline_id: pipelineId,
      enabled: settings.enabled,
      mode: settings.mode,
      channels,
      channel_info: info,
      unread: counts.unread,
      pending_replies: counts.pending,
      accuracy: ready.accuracy,
      readiness: ready,
      ai: {
        state: aiState(settings, channels, info),
        last_incoming_at: null,
        last_reply_at: last?.last_reply_at ?? null,
        replies_today: counts.replies_today,
        sent_today: counts.sent_today,
        changed_by: settings.changed_by ? { name: settings.changed_by_name } : null,
        changed_at: settings.changed_at,
      },
    },
  });
});

/** GET /marketing/social/settings/ */
socialRouter.get('/social/settings/', async (req, res) => {
  const settings = await loadSettings(req.user.organizationId);
  res.json({
    data: {
      ...serializeSettings(settings),
      followup_sms_template_name: null,
      readiness: await readiness(req.user.organizationId),
      updated_at: settings.updated_at,
    },
  });
});

const settingsSchema = z.object({
  enabled: z.boolean(),
  channels: z.partialRecord(z.enum(CHANNELS), z.boolean()),
  telegram_bot_to_social: z.boolean(),
  mode: z.enum(['confirm', 'auto']),
  auto_threshold: z.coerce.number().int().min(0).max(100),
  tells_price: z.boolean(),
  discusses_discount: z.boolean(),
  tone: z.enum(['friendly', 'formal']),
  reply_in_customer_language: z.boolean(),
  off_hours_mode: z.enum(['reply', 'note', 'silent']),
  operator_quiet_minutes: z.coerce.number().int().min(0).max(1440),
  nudge_hours: z.coerce.number().int().min(1).max(72),
  followup_sms_enabled: z.boolean(),
  followup_sms_template: z.string().uuid().nullable(),
  silent_days: z.coerce.number().int().min(1).max(60),
  extra_instructions: z.string().max(4000),
});

/** PUT /marketing/social/settings/ — faqat yuborilgan maydonlar (AI tugmasi faqat `enabled` yuboradi) */
socialRouter.put('/social/settings/', async (req, res) => {
  const org = req.user.organizationId;
  const body = onlySent(settingsSchema.partial().parse(req.body), req.body);
  const before = await loadSettings(org);
  const next = { ...serializeSettings(before), ...body };
  if (body.channels) next.channels = { ...serializeSettings(before).channels, ...body.channels };
  const toggled = 'enabled' in body && body.enabled !== before.enabled;
  await query(
    `UPDATE social_settings SET
       enabled = $2, channels = $3, telegram_bot_to_social = $4, mode = $5, auto_threshold = $6,
       tells_price = $7, discusses_discount = $8, tone = $9, reply_in_customer_language = $10,
       off_hours_mode = $11, operator_quiet_minutes = $12, nudge_hours = $13,
       followup_sms_enabled = $14, followup_sms_template = $15, silent_days = $16,
       extra_instructions = $17, updated_at = now(),
       changed_by = CASE WHEN $18 THEN $19::uuid ELSE changed_by END,
       changed_at = CASE WHEN $18 THEN now() ELSE changed_at END
     WHERE organization_id = $1`,
    [
      org,
      next.enabled,
      JSON.stringify(next.channels),
      next.telegram_bot_to_social,
      next.mode,
      next.auto_threshold,
      next.tells_price,
      next.discusses_discount,
      next.tone,
      next.reply_in_customer_language,
      next.off_hours_mode,
      next.operator_quiet_minutes,
      next.nudge_hours,
      next.followup_sms_enabled,
      next.followup_sms_template,
      next.silent_days,
      next.extra_instructions,
      toggled,
      req.user.id,
    ],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- AI javoblari ---------- */

const replyRow = `SELECT r.*, l.full_name AS lead_name, l.pipeline_id,
                         NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS decided_by_name
                    FROM social_replies r
                    JOIN leads l ON l.id = r.lead_id
                    LEFT JOIN users u ON u.id = r.decided_by`;

const serializeReply = (row) => ({
  id: row.id,
  lead: { id: row.lead_id, full_name: row.lead_name },
  channel: row.channel,
  incoming: row.incoming,
  text: row.text,
  confidence: row.confidence,
  status: row.status,
  auto: row.auto,
  verdict: row.verdict,
  verdict_reason: row.verdict_reason,
  decided_by: row.decided_by ? { name: row.decided_by_name } : null,
  decided_at: row.decided_at,
  created_at: row.created_at,
});

/** GET /marketing/social/replies/?status=proposed|sent,edited&limit */
socialRouter.get('/social/replies/', async (req, res) => {
  const statuses = String(req.query.status || 'proposed')
    .split(',')
    .filter((status) => ['proposed', 'sent', 'edited', 'rejected', 'failed'].includes(status));
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 200);
  const params = [req.user.organizationId, statuses.length ? statuses : ['proposed']];
  const [rows, count] = await Promise.all([
    query(
      `${replyRow} WHERE r.organization_id = $1 AND r.status = ANY($2::text[])
        ORDER BY r.created_at DESC LIMIT ${limit}`,
      params,
    ),
    queryOne(
      `SELECT count(*)::int AS n FROM social_replies WHERE organization_id = $1 AND status = ANY($2::text[])`,
      params,
    ),
  ]);
  res.json({ data: { count: count.n, results: rows.map(serializeReply) } });
});

async function loadReply(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(`${replyRow} WHERE r.id = $1 AND r.organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  if (!row) throw notFound();
  return row;
}

/** POST /marketing/social/replies/:id/approve/ — yuborish (Meta ruxsati bo'lmasa — xato) */
socialRouter.post('/social/replies/:id/approve/', async (req, res) => {
  const reply = await loadReply(req);
  if (reply.status !== 'proposed')
    throw badRequest('reply_handled', { message: pick(req.lang, MSG.notProposed) });
  const info = await channelInfo(req.user.organizationId);
  if (info[reply.channel]?.messaging !== 'ok')
    throw badRequest('no_messaging', { message: pick(req.lang, MSG.noChannel) });
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : null;
  await query(
    `UPDATE social_replies SET status = $2, text = coalesce($3, text), decided_by = $4, decided_at = now()
      WHERE id = $1`,
    [reply.id, text && text !== reply.text ? 'edited' : 'sent', text, req.user.id],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/** POST /marketing/social/replies/:id/reject/ */
socialRouter.post('/social/replies/:id/reject/', async (req, res) => {
  const reply = await loadReply(req);
  if (reply.status !== 'proposed')
    throw badRequest('reply_handled', { message: pick(req.lang, MSG.notProposed) });
  await query(
    `UPDATE social_replies SET status = 'rejected', decided_by = $2, decided_at = now() WHERE id = $1`,
    [reply.id, req.user.id],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

const verdictSchema = z.object({ correct: z.boolean(), reason: z.string().max(500).default('') });

/** POST /marketing/social/replies/:id/verdict/ — operator bahosi (aniqlik shundan hisoblanadi) */
socialRouter.post('/social/replies/:id/verdict/', async (req, res) => {
  const reply = await loadReply(req);
  const body = verdictSchema.parse(req.body);
  await query(
    `UPDATE social_replies SET verdict = $2, verdict_reason = $3,
       decided_by = coalesce(decided_by, $4), decided_at = coalesce(decided_at, now())
     WHERE id = $1`,
    [reply.id, body.correct, body.reason, req.user.id],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/** POST /marketing/social/replies/:id/train/ — to'g'ri javob namunasi (keyingi javoblar uchun) */
socialRouter.post('/social/replies/:id/train/', async (req, res) => {
  const reply = await loadReply(req);
  const text = z.object({ text: z.string().trim().min(1).max(4000) }).parse(req.body).text;
  await query(
    `UPDATE social_replies SET verdict = false, verdict_reason = $2,
       decided_by = coalesce(decided_by, $3), decided_at = coalesce(decided_at, now())
     WHERE id = $1`,
    [reply.id, text, req.user.id],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

async function loadSocialLead(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `SELECT id, ai_stopped FROM leads WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

/** GET /marketing/social/leads/:id/replies/ */
socialRouter.get('/social/leads/:id/replies/', async (req, res) => {
  const lead = await loadSocialLead(req);
  const rows = await query(`${replyRow} WHERE r.lead_id = $1 ORDER BY r.created_at DESC`, [
    lead.id,
  ]);
  res.json({ data: { ai_stopped: lead.ai_stopped, results: rows.map(serializeReply) } });
});

/** POST /marketing/social/leads/:id/stop-ai/ va /return-to-ai/ — shu lidda AI'ni to'xtatish */
for (const [path, stopped] of [
  ['stop-ai', true],
  ['return-to-ai', false],
]) {
  socialRouter.post(`/social/leads/:id/${path}/`, async (req, res) => {
    const lead = await loadSocialLead(req);
    await query(`UPDATE leads SET ai_stopped = $2, updated_at = now() WHERE id = $1`, [
      lead.id,
      stopped,
    ]);
    res.json({ message: pick(req.lang, MSG.saved) });
  });
}

/* ---------- Eski yozishmalar ---------- */

async function backfillChannels(organizationId) {
  const info = await channelInfo(organizationId);
  return Object.fromEntries(
    ['instagram', 'messenger']
      .filter((channel) => info[channel])
      .map((channel) => [channel, info[channel].messaging === 'ok' ? 'ok' : 'no_permission']),
  );
}

/** GET /marketing/social/backfill/ */
socialRouter.get('/social/backfill/', async (req, res) => {
  const settings = await loadSettings(req.user.organizationId);
  res.json({
    data: {
      days: BACKFILL_DAYS,
      channels: await backfillChannels(req.user.organizationId),
      state: settings.backfill ?? null,
    },
  });
});

/** POST /marketing/social/backfill/ — Meta ruxsati bo'lmagan kanallar o'tkazib yuboriladi */
socialRouter.post('/social/backfill/', async (req, res) => {
  const org = req.user.organizationId;
  const channels = await backfillChannels(org);
  const startedAt = new Date().toISOString();
  const result = Object.fromEntries(
    Object.entries(channels).map(([channel, status]) => [
      channel,
      status === 'ok'
        ? { leads: 0, messages: 0, ai: 0, closed: 0 }
        : { skipped: true, leads: 0, messages: 0, ai: 0, closed: 0 },
    ]),
  );
  const state = {
    state: 'done',
    started_at: startedAt,
    finished_at: new Date().toISOString(),
    result,
    error: null,
  };
  await loadSettings(org);
  await query(`UPDATE social_settings SET backfill = $2 WHERE organization_id = $1`, [
    org,
    JSON.stringify(state),
  ]);
  res.json({ data: state });
});

/* ---------- Izoh avtomati ---------- */

const ruleSchema = z.object({
  posts: z.array(z.string().min(1)).max(48).default([]),
  keywords: z.array(z.string().trim().min(1).max(60)).max(50).default([]),
  reply_mode: z.enum(['template', 'ai']).default('template'),
  reply_text: z.string().trim().max(1000).default(''),
  dm_text: z.string().trim().max(1000).default(''),
  open_lead: z.boolean().default(true),
  telegram_link: z.boolean().default(true),
  is_active: z.boolean().default(true),
});

const serializeRule = (row) => ({
  id: row.id,
  posts: row.posts,
  posts_info: [],
  keywords: row.keywords,
  reply_mode: row.reply_mode,
  reply_text: row.reply_text,
  dm_text: row.dm_text,
  open_lead: row.open_lead,
  telegram_link: row.telegram_link,
  is_active: row.is_active,
  created_at: row.created_at,
  stats: { comments: 0, replies: 0, dms: 0, leads: 0 },
});

/** GET /marketing/comment-rules/?post= */
socialRouter.get('/comment-rules/', async (req, res) => {
  const rows = await query(
    `SELECT * FROM comment_rules WHERE organization_id = $1 ORDER BY created_at`,
    [req.user.organizationId],
  );
  const post = String(req.query.post ?? '');
  res.json({
    data: rows
      .filter((row) => !post || row.posts.length === 0 || row.posts.includes(post))
      .map(serializeRule),
  });
});

socialRouter.post('/comment-rules/', async (req, res) => {
  const body = ruleSchema.parse(req.body);
  if (body.reply_mode === 'template' && !body.reply_text && !body.dm_text)
    throw badRequest('rule_empty', { message: pick(req.lang, MSG.needRule) });
  const row = await queryOne(
    `INSERT INTO comment_rules (organization_id, posts, keywords, reply_mode, reply_text, dm_text,
       open_lead, telegram_link, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
    [
      req.user.organizationId,
      JSON.stringify(body.posts),
      JSON.stringify(body.keywords),
      body.reply_mode,
      body.reply_text,
      body.dm_text,
      body.open_lead,
      body.telegram_link,
      body.is_active,
      req.user.id,
    ],
  );
  res.status(201).json({ data: serializeRule(row), message: pick(req.lang, MSG.saved) });
});

async function loadRule(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(`SELECT * FROM comment_rules WHERE id = $1 AND organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  if (!row) throw notFound();
  return row;
}

socialRouter.patch('/comment-rules/:id/', async (req, res) => {
  const rule = await loadRule(req);
  const body = onlySent(ruleSchema.partial().parse(req.body), req.body);
  const next = { ...rule, ...body };
  const row = await queryOne(
    `UPDATE comment_rules SET posts = $2, keywords = $3, reply_mode = $4, reply_text = $5, dm_text = $6,
       open_lead = $7, telegram_link = $8, is_active = $9
     WHERE id = $1 RETURNING *`,
    [
      rule.id,
      JSON.stringify(next.posts),
      JSON.stringify(next.keywords),
      next.reply_mode,
      next.reply_text,
      next.dm_text,
      next.open_lead,
      next.telegram_link,
      next.is_active,
    ],
  );
  res.json({ data: serializeRule(row), message: pick(req.lang, MSG.saved) });
});

socialRouter.delete('/comment-rules/:id/', async (req, res) => {
  const rule = await loadRule(req);
  await query(`DELETE FROM comment_rules WHERE id = $1`, [rule.id]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/** GET /marketing/comment-events/ — izohlarga avtomat javoblar tarixi (webhook kelganda to'ladi) */
socialRouter.get('/comment-events/', async (req, res) => {
  res.json({ data: { count: 0, results: [] } });
});
