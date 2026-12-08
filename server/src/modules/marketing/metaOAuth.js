/**
 * Meta (Facebook) OAuth: ulash oynasi manzili va qaytish (callback).
 * Faqat `META_APP_ID` / `META_APP_SECRET` berilganda ishlaydi. Qaytishda kod tokenga
 * almashtiriladi (uzoq muddatli), sahifalar (+ Instagram) va reklama kabinetlari saqlanadi.
 * Kabinetlar o'chiq holda keladi — rahbar keraklisini Ulash sahifasida yoqadi.
 */
import { Router } from 'express';
import jwt from 'jsonwebtoken';

import { env } from '#src/config/env.js';
import { query, transaction } from '#src/db/pool.js';

const GRAPH = 'https://graph.facebook.com/v21.0';
const SCOPES = [
  'pages_show_list',
  'pages_manage_metadata',
  'pages_messaging',
  'pages_read_engagement',
  'leads_retrieval',
  'ads_read',
  'business_management',
  'instagram_basic',
  'instagram_manage_messages',
  'instagram_manage_comments',
  'instagram_content_publish',
  'instagram_manage_insights',
];

export const metaConfigured = () => Boolean(env.meta.appId && env.meta.appSecret);
const callbackUrl = () => `${env.publicUrl}/api/v1/marketing/connect/meta/callback/`;

/** OAuth oynasi manzili; `state` — imzolangan (markaz, xodim, qaytish manzili), 15 daqiqa */
export function metaDialogUrl({ organizationId, userId, redirect }) {
  const state = jwt.sign({ org: organizationId, user: userId, redirect }, env.jwt.accessSecret, {
    expiresIn: '15m',
  });
  const params = new URLSearchParams({
    client_id: env.meta.appId,
    redirect_uri: callbackUrl(),
    state,
    scope: SCOPES.join(','),
    response_type: 'code',
  });
  return `https://www.facebook.com/v21.0/dialog/oauth?${params}`;
}

async function graph(path, params) {
  const response = await fetch(`${GRAPH}${path}?${new URLSearchParams(params)}`);
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) {
    throw new Error(body.error?.message ?? `Meta API: ${response.status}`);
  }
  return body;
}

/** Kod → uzoq muddatli foydalanuvchi tokeni */
async function exchangeCode(code) {
  const short = await graph('/oauth/access_token', {
    client_id: env.meta.appId,
    client_secret: env.meta.appSecret,
    redirect_uri: callbackUrl(),
    code,
  });
  const long = await graph('/oauth/access_token', {
    grant_type: 'fb_exchange_token',
    client_id: env.meta.appId,
    client_secret: env.meta.appSecret,
    fb_exchange_token: short.access_token,
  });
  const expiresAt = long.expires_in ? new Date(Date.now() + long.expires_in * 1000) : null;
  return { token: long.access_token, expiresAt };
}

async function fetchAccount(token) {
  const [me, pages, adAccounts] = await Promise.all([
    graph('/me', { fields: 'id,name,picture{url}', access_token: token }),
    graph('/me/accounts', {
      fields:
        'id,name,picture{url},instagram_business_account{username,followers_count,profile_picture_url}',
      limit: '100',
      access_token: token,
    }),
    graph('/me/adaccounts', {
      fields: 'account_id,name,currency,timezone_name,account_status',
      limit: '100',
      access_token: token,
    }),
  ]);
  return { me, pages: pages.data ?? [], adAccounts: adAccounts.data ?? [] };
}

async function saveConnection({ org, user }, { token, expiresAt }, { me, pages, adAccounts }) {
  await transaction(async (client) => {
    // Bitta markazda bitta Meta hisobi: oldingi ulanish almashtiriladi
    await client.query(
      `DELETE FROM marketing_connections WHERE organization_id = $1 AND provider = 'meta'`,
      [org],
    );
    await client.query(
      `INSERT INTO marketing_connections
         (organization_id, provider, external_id, name, picture_url, data, secret, connected_by)
       VALUES ($1, 'meta', $2, $3, $4, $5, $6, $7)`,
      [
        org,
        me.id,
        me.name,
        me.picture?.data?.url ?? null,
        JSON.stringify({
          user_name: me.name,
          token_expires_at: expiresAt,
          pages: pages.map((page) => ({
            id: page.id,
            name: page.name,
            picture_url: page.picture?.data?.url ?? null,
            instagram: page.instagram_business_account?.username ?? null,
            instagram_followers: page.instagram_business_account?.followers_count ?? null,
            instagram_picture: page.instagram_business_account?.profile_picture_url ?? null,
          })),
        }),
        token,
        user,
      ],
    );
    for (const account of adAccounts) {
      await client.query(
        `INSERT INTO ad_accounts
           (organization_id, platform, external_id, name, currency, timezone, account_status, is_active)
         VALUES ($1, 'meta', $2, $3, $4, $5, $6, false)
         ON CONFLICT DO NOTHING`,
        [
          org,
          `act_${account.account_id}`,
          account.name,
          account.currency,
          account.timezone_name,
          account.account_status,
        ],
      );
    }
  });
}

export const metaCallbackRouter = Router();

/**
 * GET /marketing/connect/meta/callback/?code&state — Meta shu yerga qaytaradi (avtorizatsiyasiz:
 * kim ekanligi imzolangan `state`dan olinadi), so'ng Ulash sahifasiga `?facebook=...` bilan.
 */
metaCallbackRouter.get('/connect/meta/callback/', async (req, res) => {
  let state;
  try {
    state = jwt.verify(String(req.query.state ?? ''), env.jwt.accessSecret);
  } catch {
    res.status(400).send('Invalid state');
    return;
  }
  const back = (params) => {
    const url = new URL(state.redirect);
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
    res.redirect(302, url.toString());
  };
  if (req.query.error || !req.query.code) {
    back({
      facebook: 'error',
      reason: String(req.query.error_description ?? req.query.error ?? ''),
    });
    return;
  }
  try {
    const token = await exchangeCode(String(req.query.code));
    const account = await fetchAccount(token.token);
    await saveConnection(state, token, account);
    back({ facebook: 'connected', pages: String(account.pages.length) });
  } catch (error) {
    back({ facebook: 'error', reason: error.message });
  }
});

/** Uzishda Meta'dagi ruxsatni ham qaytarib olish (xato bo'lsa — jim) */
export async function revokeMeta(org) {
  const rows = await query(
    `SELECT secret FROM marketing_connections WHERE organization_id = $1 AND provider = 'meta'`,
    [org],
  );
  await Promise.all(
    rows
      .filter((row) => row.secret)
      .map((row) =>
        fetch(`${GRAPH}/me/permissions?access_token=${encodeURIComponent(row.secret)}`, {
          method: 'DELETE',
        }).catch(() => null),
      ),
  );
}
