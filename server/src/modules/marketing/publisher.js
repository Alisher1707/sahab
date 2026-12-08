/**
 * Postni tarmoqlarga joylash: Telegram kanal (Bot API), Facebook sahifa va Instagram (Graph API).
 * Har tarmoq natijasi `marketing_post_targets`ga yoziladi; post holati — natijalar yig'indisi.
 * Rejalashtirilgan postlar har daqiqada tekshiriladi (`startPostScheduler`).
 */
import { readFile } from 'node:fs/promises';

import { env } from '#src/config/env.js';
import { query, queryOne } from '#src/db/pool.js';
import { pick } from '#src/utils/i18n.js';
import { uploadPath } from '#src/utils/upload.js';

const GRAPH = 'https://graph.facebook.com/v21.0';

const ERR = {
  notConnected: {
    uz: 'Tarmoq ulanmagan — Ulash sahifasida ulang',
    ru: 'Сеть не подключена — подключите на странице «Подключение»',
    en: 'Network is not connected — connect it on the Connect page',
  },
  demo: {
    uz: "Demo ulanish — haqiqiy Meta hisobini ulang, so'ng qayta urining",
    ru: 'Демо-подключение — подключите настоящий аккаунт Meta и повторите',
    en: 'Demo connection — connect a real Meta account and retry',
  },
  youtube: {
    uz: 'YouTube ulanishi platformada sozlanmagan',
    ru: 'Подключение YouTube не настроено на платформе',
    en: 'YouTube connection is not configured on the platform',
  },
  igMedia: {
    uz: 'Instagram uchun rasm kerak',
    ru: 'Для Instagram нужно изображение',
    en: 'Instagram needs an image',
  },
};

/** Tarmoq uchun matn: alohida yozilgan bo'lsa — o'sha, aks holda umumiy */
export const textFor = (post, network) => (post.network_texts?.[network] || post.text || '').trim();

const mediaUrl = (item) => `${env.publicUrl}/media/${item.file_path}`;

/* ---------- Telegram ---------- */

async function telegramCall(token, method, body) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    body,
  });
  const json = await response.json().catch(() => ({}));
  if (!json.ok) throw new Error(json.description ?? `Telegram: ${response.status}`);
  return json.result;
}

async function publishTelegram(post, media, connection) {
  const token = connection.secret;
  const chat = connection.external_id;
  const text = textFor(post, 'telegram');
  const form = new FormData();
  form.append('chat_id', chat);

  let result;
  if (media.length === 0) {
    form.append('text', text);
    form.append('parse_mode', 'HTML');
    result = await telegramCall(token, 'sendMessage', form);
  } else if (media.length === 1) {
    const [item] = media;
    const field = item.kind === 'video' ? 'video' : 'photo';
    form.append(
      field,
      new Blob([await readFile(uploadPath(item.file_path))], { type: item.mime }),
      item.original_name ?? field,
    );
    // Telegram izohi 1024 belgigacha — uzunroq matn alohida xabar bo'lib ketadi
    if (text.length <= 1024) form.append('caption', text);
    result = await telegramCall(token, item.kind === 'video' ? 'sendVideo' : 'sendPhoto', form);
    if (text.length > 1024) {
      const extra = new FormData();
      extra.append('chat_id', chat);
      extra.append('text', text);
      await telegramCall(token, 'sendMessage', extra);
    }
  } else {
    const group = [];
    for (const [index, item] of media.slice(0, 10).entries()) {
      const name = `file${index}`;
      form.append(
        name,
        new Blob([await readFile(uploadPath(item.file_path))], { type: item.mime }),
        item.original_name ?? name,
      );
      group.push({
        type: item.kind === 'video' ? 'video' : 'photo',
        media: `attach://${name}`,
        ...(index === 0 && text.length <= 1024 ? { caption: text } : {}),
      });
    }
    form.append('media', JSON.stringify(group));
    [result] = await telegramCall(token, 'sendMediaGroup', form);
  }
  const username = connection.username;
  return {
    external_id: String(result.message_id),
    external_url: username ? `https://t.me/${username}/${result.message_id}` : null,
  };
}

/* ---------- Meta (Facebook sahifa, Instagram) ---------- */

async function graph(path, params, method = 'GET') {
  const url = `${GRAPH}${path}`;
  const response =
    method === 'GET'
      ? await fetch(`${url}?${new URLSearchParams(params)}`)
      : await fetch(url, { method, body: new URLSearchParams(params) });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.error)
    throw new Error(json.error?.message ?? `Meta: ${response.status}`);
  return json;
}

async function pageToken(connection, pageId) {
  const page = await graph(`/${pageId}`, {
    fields: 'access_token',
    access_token: connection.secret,
  });
  return page.access_token;
}

async function publishFacebook(post, media, connection) {
  const page = connection.data?.pages?.[0];
  const token = await pageToken(connection, page.id);
  const text = textFor(post, 'facebook');
  const image = media.find((item) => item.kind === 'image');
  const result = image
    ? await graph(
        `/${page.id}/photos`,
        { url: mediaUrl(image), caption: text, access_token: token },
        'POST',
      )
    : await graph(`/${page.id}/feed`, { message: text, access_token: token }, 'POST');
  const id = result.post_id ?? result.id;
  return { external_id: id, external_url: `https://www.facebook.com/${id}` };
}

async function publishInstagram(post, media, connection, lang) {
  const page = connection.data?.pages?.find((item) => item.instagram);
  const image = media.find((item) => item.kind === 'image');
  if (!image) throw new Error(pick(lang, ERR.igMedia));
  const token = await pageToken(connection, page.id);
  const { instagram_business_account: account } = await graph(`/${page.id}`, {
    fields: 'instagram_business_account',
    access_token: token,
  });
  const container = await graph(
    `/${account.id}/media`,
    { image_url: mediaUrl(image), caption: textFor(post, 'instagram'), access_token: token },
    'POST',
  );
  const published = await graph(
    `/${account.id}/media_publish`,
    { creation_id: container.id, access_token: token },
    'POST',
  );
  const { permalink } = await graph(`/${published.id}`, {
    fields: 'permalink',
    access_token: token,
  });
  return { external_id: published.id, external_url: permalink ?? null };
}

/* ---------- Umumiy ---------- */

async function connectionFor(org, network) {
  const provider =
    network === 'telegram' ? 'telegram_channel' : network === 'youtube' ? 'youtube' : 'meta';
  return queryOne(
    `SELECT * FROM marketing_connections WHERE organization_id = $1 AND provider = $2
      ORDER BY connected_at DESC LIMIT 1`,
    [org, provider],
  );
}

async function publishOne(post, media, network, lang) {
  if (network === 'youtube') throw new Error(pick(lang, ERR.youtube));
  const connection = await connectionFor(post.organization_id, network);
  if (!connection) throw new Error(pick(lang, ERR.notConnected));
  if (connection.data?.demo || !connection.secret) throw new Error(pick(lang, ERR.demo));
  if (network === 'telegram') return publishTelegram(post, media, connection);
  if (network === 'facebook') return publishFacebook(post, media, connection);
  return publishInstagram(post, media, connection, lang);
}

/** Natijalardan post holati: hammasi joylandi / qisman / xato */
function overallStatus(targets) {
  const published = targets.filter((target) => target.status === 'published').length;
  if (published === targets.length) return 'published';
  return published > 0 ? 'partial' : 'failed';
}

/**
 * Postni joylash. `networks` berilsa — faqat o'sha tarmoqlar (qayta urinish).
 * Xatolar tarmoq natijasiga yoziladi, funksiya o'zi xato tashlamaydi.
 */
export async function publishPost(postId, { networks, lang = 'uz' } = {}) {
  const post = await queryOne(`SELECT * FROM marketing_posts WHERE id = $1`, [postId]);
  if (!post || post.deleted_at) return null;
  const media = await query(
    `SELECT * FROM marketing_post_media WHERE post_id = $1 ORDER BY sort, created_at`,
    [postId],
  );
  await query(
    `UPDATE marketing_posts SET status = 'publishing', updated_at = now() WHERE id = $1`,
    [postId],
  );
  for (const network of networks ?? post.networks) {
    let row;
    try {
      const result = await publishOne(post, media, network, lang);
      row = { status: 'published', ...result, error: null };
    } catch (error) {
      row = { status: 'failed', external_id: null, external_url: null, error: error.message };
    }
    await query(
      `INSERT INTO marketing_post_targets (post_id, network, status, external_id, external_url, error, published_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $3 = 'published' THEN now() END, now())
       ON CONFLICT (post_id, network) DO UPDATE SET status = EXCLUDED.status,
         external_id = EXCLUDED.external_id, external_url = EXCLUDED.external_url,
         error = EXCLUDED.error, published_at = EXCLUDED.published_at, updated_at = now()`,
      [postId, network, row.status, row.external_id, row.external_url, row.error],
    );
  }
  const targets = await query(`SELECT status FROM marketing_post_targets WHERE post_id = $1`, [
    postId,
  ]);
  const status = overallStatus(targets);
  await query(
    `UPDATE marketing_posts SET status = $2, updated_at = now(),
            published_at = CASE WHEN $2 IN ('published', 'partial') THEN coalesce(published_at, now()) ELSE published_at END
      WHERE id = $1`,
    [postId, status],
  );
  return status;
}

/** Vaqti kelgan rejalashtirilgan postlarni joylash */
export async function publishDuePosts() {
  const due = await query(
    `UPDATE marketing_posts SET status = 'publishing', updated_at = now()
      WHERE status = 'scheduled' AND deleted_at IS NULL AND scheduled_at <= now()
      RETURNING id`,
  );
  for (const { id } of due) await publishPost(id);
  return due.length;
}

export function startPostScheduler() {
  const run = () => publishDuePosts().catch((error) => console.error('[posts]', error.message));
  run();
  return setInterval(run, 60 * 1000);
}
