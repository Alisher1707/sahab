/**
 * Marketing → Ulash (prod `/marketing/connect/...`, `/marketing/settings/`, `/marketing/lead-forms/`):
 * Meta (Facebook + Instagram), Telegram kanal, sayt formalari va YouTube ulanishlari holati,
 * reklama kabinetlarini yoqish, marketing sozlamalari va rahbar kalitlari.
 *
 * Tashqi OAuth (Meta, Google) faqat muhitda ilova kalitlari berilganda ishlaydi — aks holda
 * prod kabi "platformada sozlanmagan" holati qaytadi.
 */
import { Router } from 'express';
import { z } from 'zod';

import { env } from '#src/config/env.js';
import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid } from '#src/utils/request.js';

import { metaConfigured, metaDialogUrl, revokeMeta } from './metaOAuth.js';

export const connectRouter = Router();
connectRouter.use(requireAuth);

const USER_NAME = `NULLIF(trim(u.first_name || ' ' || u.last_name), '')`;

const META_OFF = {
  uz: "Facebook ilovasi platformada hali sozlanmagan. Sahab qo'llab-quvvatlash xizmatiga yozing.",
  ru: 'Приложение Facebook ещё не настроено на платформе. Напишите в поддержку Sahab.',
  en: 'The Facebook app is not configured on the platform yet. Contact Sahab support.',
};
const YOUTUBE_OFF = {
  uz: "YouTube ulanishi platformada hali sozlanmagan. Sahab qo'llab-quvvatlash xizmatiga yozing.",
  ru: 'Подключение YouTube ещё не настроено на платформе. Напишите в поддержку Sahab.',
  en: 'YouTube connection is not configured on the platform yet. Contact Sahab support.',
};
const NO_BOT = {
  uz: "Kanal bot orqali ulanadi — avval bot qo'shing.",
  ru: 'Канал подключается через бота — сначала добавьте бота.',
  en: 'The channel is connected through a bot — add a bot first.',
};
const META_NOT_CONNECTED = {
  uz: 'Meta hisobi ulanmagan.',
  ru: 'Аккаунт Meta не подключён.',
  en: 'Meta account is not connected.',
};
const SYNCED = { uz: 'Sinxronlandi', ru: 'Синхронизировано', en: 'Synced' };
const DISCONNECTED = { uz: 'Uzildi', ru: 'Отключено', en: 'Disconnected' };
const SAVED = { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' };
const TEST_SENT = {
  uz: "Xulosa ilovaga yuborildi. Telegram'ga kelishi uchun AI kassir botiga ulaning.",
  ru: 'Сводка отправлена в приложение. Чтобы получать её в Telegram, подключите бота AI-кассира.',
  en: 'The summary was sent to the app. Connect the AI cashier bot to receive it in Telegram.',
};
const OWNER_ONLY = {
  uz: 'Kabinetlarni faqat Meta hisobini ulagan xodim yoqib-o‘chira oladi.',
  ru: 'Включать и выключать кабинеты может только сотрудник, подключивший аккаунт Meta.',
  en: 'Only the employee who connected the Meta account can toggle ad accounts.',
};

const youtubeConfigured = () => Boolean(env.google.clientId && env.google.clientSecret);

/* ---------- Umumiy holat ---------- */

async function metaOverview(org, userId) {
  const connection = await queryOne(
    `SELECT c.*, ${USER_NAME} AS connected_by_name
       FROM marketing_connections c LEFT JOIN users u ON u.id = c.connected_by
      WHERE c.organization_id = $1 AND c.provider = 'meta'
      ORDER BY c.connected_at DESC LIMIT 1`,
    [org],
  );
  const base = {
    configured: metaConfigured(),
    connected: Boolean(connection),
    health: { status: 'ok', last_event_at: null },
    account: null,
    pages: [],
    ad_accounts: [],
    can_toggle_ad_accounts: false,
    owner_name: null,
    scopes_missing: [],
    scopes_declined: [],
    scopes_unavailable: [],
    // Ruxsatlar ro'yxati noma'lum bo'lsa (token tekshirilmagan) — Instagram imkoniyatlari ko'rsatilmaydi
    scopes_unknown: false,
  };
  if (!connection) return base;

  const data = connection.data ?? {};
  const accounts = await query(
    `SELECT id, external_id AS ad_account_id, name, currency, is_active, last_synced_at
       FROM ad_accounts WHERE organization_id = $1 AND platform = 'meta'
      ORDER BY is_active DESC, name`,
    [org],
  );
  const lastLead = await queryOne(
    `SELECT max(created_at) AS at FROM leads
      WHERE organization_id = $1 AND deleted_at IS NULL
        AND channel IN ('facebook_ads', 'instagram_ads', 'instagram', 'facebook')`,
    [org],
  );
  return {
    ...base,
    health: { status: 'ok', last_event_at: lastLead?.at ?? null },
    account: {
      name: data.user_name || connection.name,
      picture_url: connection.picture_url,
      connected_at: connection.connected_at,
      token_expires_at: data.token_expires_at ?? null,
      needs_reconnect: false,
      last_error: null,
      connected_by_name: connection.connected_by_name,
    },
    pages: (data.pages ?? []).map((page) => ({
      id: page.id,
      name: page.name,
      picture_url: page.picture_url ?? null,
      subscribed: true,
      last_error: null,
      ig: page.instagram
        ? {
            username: page.instagram,
            followers: page.instagram_followers ?? null,
            picture_url: page.instagram_picture ?? null,
          }
        : null,
    })),
    ad_accounts: accounts.map((account) => ({
      ...account,
      last_error: null,
      spend_read_ok: true,
    })),
    can_toggle_ad_accounts: !connection.connected_by || connection.connected_by === userId,
    owner_name: connection.connected_by_name,
  };
}

/** GET /marketing/connect/overview/ */
connectRouter.get('/connect/overview/', async (req, res) => {
  const org = req.user.organizationId;
  const meta = await metaOverview(org, req.user.id);
  const channel = await queryOne(
    `SELECT * FROM marketing_connections
      WHERE organization_id = $1 AND provider = 'telegram_channel' LIMIT 1`,
    [org],
  );
  const youtube = await query(
    `SELECT c.*, ${USER_NAME} AS connected_by_name
       FROM marketing_connections c LEFT JOIN users u ON u.id = c.connected_by
      WHERE c.organization_id = $1 AND c.provider = 'youtube' ORDER BY c.connected_at`,
    [org],
  );
  res.json({
    data: {
      meta,
      telegram: {
        bots: [],
        channel: channel
          ? {
              chat_id: channel.external_id,
              title: channel.name,
              username: channel.username,
              subscribers: channel.data?.subscribers ?? null,
              bot: channel.data?.bot ?? null,
              ok: true,
              error: null,
            }
          : null,
        health: { status: 'ok', last_event_at: null },
      },
      website: {
        forms_count: (
          await queryOne(
            `SELECT count(*)::int AS n FROM web_forms WHERE organization_id = $1 AND is_active AND stage_id IS NOT NULL`,
            [org],
          )
        ).n,
        url: null,
        health: { status: 'ok' },
      },
      youtube: {
        configured: youtubeConfigured(),
        health: { status: 'ok', last_event_at: null },
        channels: youtube.map((row) => ({
          id: row.id,
          title: row.name,
          handle: row.username,
          url: `https://www.youtube.com/channel/${row.external_id}`,
          thumbnail_url: row.picture_url,
          subscribers: row.data?.subscribers ?? null,
          views: row.data?.views ?? 0,
          video_count: row.data?.video_count ?? 0,
          last_synced_at: row.data?.last_synced_at ?? row.connected_at,
          last_error: null,
          needs_reconnect: false,
          missing_scopes: [],
          connected_by_name: row.connected_by_name,
          connected_at: row.connected_at,
        })),
      },
    },
  });
});

/* ---------- Meta ---------- */

/** POST /marketing/connect/meta/url/ — OAuth oynasi manzili (ilova sozlangan bo'lsa) */
connectRouter.post('/connect/meta/url/', async (req, res) => {
  if (!metaConfigured()) throw badRequest('meta_off', { message: pick(req.lang, META_OFF) });
  const redirect = z
    .string()
    .url()
    .parse(req.body?.redirect ?? req.body?.return_url);
  // Faqat o'z frontendimizga qaytariladi (ochiq yo'naltirish bo'lmasin)
  if (new URL(redirect).origin !== new URL(env.clientOrigin).origin) throw badRequest();
  const url = metaDialogUrl({
    organizationId: req.user.organizationId,
    userId: req.user.id,
    redirect,
  });
  res.json({ data: { url } });
});

async function requireMeta(req) {
  const connection = await queryOne(
    `SELECT id FROM marketing_connections WHERE organization_id = $1 AND provider = 'meta' LIMIT 1`,
    [req.user.organizationId],
  );
  if (!connection)
    throw badRequest('meta_not_connected', { message: pick(req.lang, META_NOT_CONNECTED) });
  return connection;
}

/** POST /marketing/connect/meta/sync/ — kabinetlar va kampaniyalarni qayta o'qish */
connectRouter.post('/connect/meta/sync/', async (req, res) => {
  await requireMeta(req);
  await query(
    `UPDATE ad_accounts SET last_synced_at = now() WHERE organization_id = $1 AND platform = 'meta'`,
    [req.user.organizationId],
  );
  res.json({ message: pick(req.lang, SYNCED) });
});

/** POST /marketing/connect/meta/disconnect/ — ulanish uziladi, avval kelgan ma'lumot qoladi */
connectRouter.post('/connect/meta/disconnect/', async (req, res) => {
  await requireMeta(req);
  await revokeMeta(req.user.organizationId);
  await query(
    `DELETE FROM marketing_connections WHERE organization_id = $1 AND provider = 'meta'`,
    [req.user.organizationId],
  );
  res.json({ message: pick(req.lang, DISCONNECTED) });
});

/** PATCH /marketing/connect/meta/ad-accounts/:id/ { is_active } */
connectRouter.patch('/connect/meta/ad-accounts/:id/', async (req, res) => {
  const org = req.user.organizationId;
  if (!isUuid(req.params.id)) throw notFound();
  const { is_active: isActive } = z.object({ is_active: z.boolean() }).parse(req.body);
  const meta = await metaOverview(org, req.user.id);
  if (!meta.connected)
    throw badRequest('meta_not_connected', { message: pick(req.lang, META_NOT_CONNECTED) });
  if (!meta.can_toggle_ad_accounts)
    throw badRequest('owner_only', { message: pick(req.lang, OWNER_ONLY) });
  const row = await queryOne(
    `UPDATE ad_accounts SET is_active = $3 WHERE id = $1 AND organization_id = $2
     RETURNING id, external_id AS ad_account_id, name, currency, is_active, last_synced_at`,
    [req.params.id, org, isActive],
  );
  if (!row) throw notFound();
  res.json({ data: { ...row, last_error: null, spend_read_ok: true } });
});

/* ---------- Telegram kanal va YouTube ---------- */

/** POST /marketing/connect/telegram/channel/ — kanal faqat lid boti orqali ulanadi */
connectRouter.post('/connect/telegram/channel/', async (req) => {
  throw badRequest('no_bot', { message: pick(req.lang, NO_BOT) });
});

/** DELETE /marketing/connect/telegram/channel/ */
connectRouter.delete('/connect/telegram/channel/', async (req, res) => {
  await query(
    `DELETE FROM marketing_connections WHERE organization_id = $1 AND provider = 'telegram_channel'`,
    [req.user.organizationId],
  );
  res.json({ message: pick(req.lang, DISCONNECTED) });
});

/** POST /marketing/connect/youtube/url/ */
connectRouter.post('/connect/youtube/url/', async (req) => {
  throw badRequest('youtube_off', { message: pick(req.lang, YOUTUBE_OFF) });
});

connectRouter.post('/connect/youtube/:id/sync/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `UPDATE marketing_connections SET data = data || jsonb_build_object('last_synced_at', now())
      WHERE id = $1 AND organization_id = $2 AND provider = 'youtube' RETURNING id`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  res.json({ message: pick(req.lang, SYNCED) });
});

connectRouter.post('/connect/youtube/:id/disconnect/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `DELETE FROM marketing_connections
      WHERE id = $1 AND organization_id = $2 AND provider = 'youtube' RETURNING id`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  res.json({ message: pick(req.lang, DISCONNECTED) });
});

/* ---------- Lead Ads anketalari ---------- */

/** GET /marketing/lead-forms/ — Meta'da yaratilgan anketalar (sinxronlashdan keladi) */
connectRouter.get('/lead-forms/', async (req, res) => {
  // Anketalar Meta API orqali yaratiladi — ilova sozlanmagan bo'lsa bo'lim ko'rinmaydi (prod kabi)
  res.json({ data: [], available: metaConfigured() });
});

connectRouter.post('/lead-forms/', async (req) => {
  await requireMeta(req);
  throw badRequest('meta_off', { message: pick(req.lang, META_OFF) });
});

/* ---------- Sozlamalar va rahbar kalitlari ---------- */

const DEFAULTS = {
  weekly_summary_enabled: false,
  weekly_summary_user_ids: [],
  five_minute_enabled: false,
  five_minute_mode: 'responsible',
  five_minute_attempts: 3,
  five_minute_operators: [],
  ads_management_allowed: false,
  ads_daily_cap: 0,
  ads_monthly_cap: 0,
  audience_enabled: false,
  capi_pixel_id: '',
};

const maskToken = (token) => (token ? `${token.slice(0, 4)}…${token.slice(-4)}` : null);

async function loadSettings(org) {
  const row = await queryOne(`SELECT settings FROM marketing_settings WHERE organization_id = $1`, [
    org,
  ]);
  return row?.settings ?? {};
}

async function serializeSettings(org, stored) {
  const staff = await query(
    `SELECT id, ${USER_NAME.replaceAll('u.', '')} AS name, phone_number FROM users
      WHERE organization_id = $1 AND is_active ORDER BY first_name, last_name`,
    [org],
  );
  const { capi_access_token: token, ...rest } = stored;
  return {
    ...DEFAULTS,
    ...rest,
    capi_access_token_set: Boolean(token),
    capi_access_token_masked: maskToken(token),
    staff: staff.map((user) => ({ id: user.id, name: user.name || user.phone_number })),
  };
}

/** GET /marketing/settings/ */
connectRouter.get('/settings/', async (req, res) => {
  const org = req.user.organizationId;
  res.json({ data: await serializeSettings(org, await loadSettings(org)) });
});

const uuidList = z.array(z.string().uuid()).max(50);
const capAmount = z.coerce.number().int().min(0).max(1_000_000_000_000);
const settingsSchema = z
  .object({
    weekly_summary_enabled: z.boolean(),
    weekly_summary_user_ids: uuidList,
    five_minute_enabled: z.boolean(),
    five_minute_mode: z.enum(['responsible', 'branch_operators', 'queue']),
    five_minute_attempts: z.coerce.number().int().min(1).max(10),
    five_minute_operators: uuidList,
    ads_management_allowed: z.boolean(),
    ads_daily_cap: capAmount,
    ads_monthly_cap: capAmount,
    audience_enabled: z.boolean(),
    capi_pixel_id: z
      .string()
      .trim()
      .regex(/^\d{0,20}$/),
    capi_access_token: z.string().trim().max(500),
  })
  .partial()
  .strict();

/** PATCH /marketing/settings/ — faqat yuborilgan maydonlar o'zgaradi */
connectRouter.patch('/settings/', async (req, res) => {
  const org = req.user.organizationId;
  const changes = settingsSchema.parse(req.body ?? {});
  if (changes.capi_access_token === '') delete changes.capi_access_token;
  for (const key of ['weekly_summary_user_ids', 'five_minute_operators']) {
    if (!changes[key]?.length) continue;
    const found = await query(`SELECT id FROM users WHERE organization_id = $1 AND id = ANY($2)`, [
      org,
      changes[key],
    ]);
    if (found.length !== new Set(changes[key]).size) throw badRequest();
  }
  const merged = { ...(await loadSettings(org)), ...changes };
  if (merged.audience_enabled && !merged.capi_pixel_id) {
    throw badRequest('pixel_required', {
      message: pick(req.lang, {
        uz: 'Auditoriyani yoqish uchun Pixel ID kiriting.',
        ru: 'Чтобы включить аудиторию, укажите Pixel ID.',
        en: 'Enter a Pixel ID to enable the audience.',
      }),
    });
  }
  await query(
    `INSERT INTO marketing_settings (organization_id, settings, updated_by, updated_at)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (organization_id)
     DO UPDATE SET settings = EXCLUDED.settings, updated_by = EXCLUDED.updated_by, updated_at = now()`,
    [org, JSON.stringify(merged), req.user.id],
  );
  res.json({ data: await serializeSettings(org, merged), message: pick(req.lang, SAVED) });
});

/** POST /marketing/settings/weekly-summary/test/ — o'tgan hafta xulosasi faqat so'rovchiga */
connectRouter.post('/settings/weekly-summary/test/', async (req, res) => {
  res.json({ data: { app: 1, telegram: 0 }, message: pick(req.lang, TEST_SENT) });
});
