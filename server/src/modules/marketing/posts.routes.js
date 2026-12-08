/**
 * Marketing → Postlar (prod `/marketing/posts/`, `/published/`, `/suggestions/`, `/templates/`,
 * `/brand/`): kalendar, post tayyorlash (matn, media, tarmoqlar), joylash va rejalashtirish,
 * Sahab takliflari (yangi guruh, bayram), matn shablonlari va brend to'plami.
 */
import { unlink } from 'node:fs/promises';
import path from 'node:path';

import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid } from '#src/utils/request.js';
import { saveUpload, uploadPath } from '#src/utils/upload.js';

import { publishPost, textFor } from './publisher.js';

export const postsRouter = Router();
postsRouter.use(requireAuth);

const NETWORKS = ['telegram', 'instagram', 'facebook', 'youtube'];
const KINDS = ['post', 'carousel', 'reel', 'story'];
const GOALS = ['new_group', 'offer', 'results', 'brand', 'holiday', 'other'];
const STATUSES = [
  'draft',
  'scheduled',
  'publishing',
  'processing',
  'published',
  'partial',
  'failed',
];
const MAX_TEXT = { instagram: 2200, telegram: 4096, facebook: 63206, youtube: 5100 };
const MEDIA_MAX = 50 * 1024 * 1024;
const MEDIA_TYPES = {
  'image/jpeg': ['image', '.jpg'],
  'image/png': ['image', '.png'],
  'image/webp': ['image', '.webp'],
  'video/mp4': ['video', '.mp4'],
  'video/quicktime': ['video', '.mov'],
};
const USER_NAME = `NULLIF(trim(u.first_name || ' ' || u.last_name), '')`;

const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  deleted: { uz: "O'chirildi", ru: 'Удалено', en: 'Deleted' },
  scheduled: { uz: 'Post rejalashtirildi', ru: 'Пост запланирован', en: 'Post scheduled' },
  publishing: { uz: 'Post joylanmoqda', ru: 'Пост публикуется', en: 'Post is being published' },
  locked: {
    uz: "Joylangan postni o'zgartirib bo'lmaydi",
    ru: 'Опубликованный пост нельзя изменить',
    en: 'A published post cannot be edited',
  },
  mediaType: {
    uz: 'Faqat JPEG/PNG/WebP rasm yoki MP4/MOV video (50 MB gacha)',
    ru: 'Только изображения JPEG/PNG/WebP или видео MP4/MOV (до 50 МБ)',
    en: 'Only JPEG/PNG/WebP images or MP4/MOV videos (up to 50 MB)',
  },
  ai: {
    uz: "Sun'iy intellekt provayderi sozlanmagan — Sozlamalar → Sun'iy intellekt",
    ru: 'Провайдер ИИ не настроен — Настройки → Искусственный интеллект',
    en: 'AI provider is not configured — Settings → Artificial intelligence',
  },
  externalOff: {
    uz: 'Tashqi postlarni tortish uchun haqiqiy Instagram yoki Facebook hisobini ulang',
    ru: 'Чтобы загрузить внешние посты, подключите настоящий аккаунт Instagram или Facebook',
    en: 'Connect a real Instagram or Facebook account to pull external posts',
  },
  starter: {
    uz: "Namunaviy shablonlar qo'shildi",
    ru: 'Добавлены шаблоны-примеры',
    en: 'Starter templates added',
  },
};

const VALIDATION = {
  noNetwork: {
    uz: 'Hech bo‘lmasa bitta tarmoq tanlang',
    ru: 'Выберите хотя бы одну сеть',
    en: 'Pick at least one network',
  },
  textOrMedia: {
    uz: 'Matn yoki media kerak',
    ru: 'Нужен текст или медиа',
    en: 'Text or media is required',
  },
  igMedia: {
    uz: 'Rasm yoki video shart',
    ru: 'Нужно изображение или видео',
    en: 'An image or video is required',
  },
  ytVideo: {
    uz: "YouTube'ga bitta video (MP4 yoki MOV) joylanadi — rasm emas",
    ru: 'На YouTube публикуется одно видео (MP4 или MOV), а не изображение',
    en: 'YouTube takes a single video (MP4 or MOV), not an image',
  },
  tgMediaMax: {
    uz: 'Telegram bir xabarda 10 tagacha media oladi',
    ru: 'Telegram принимает до 10 медиа в одном сообщении',
    en: 'Telegram accepts up to 10 media items per message',
  },
  tooLong: {
    uz: '{network}: matn {max} belgidan oshmasin (hozir {cur})',
    ru: '{network}: текст не длиннее {max} символов (сейчас {cur})',
    en: '{network}: text must be at most {max} characters (now {cur})',
  },
};

const fill = (text, values) => text.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);

/* ---------- Seriyalash ---------- */

const publicMedia = (item) => ({
  id: item.id,
  url: `/media/${item.file_path}`,
  kind: item.kind,
  mime: item.mime,
  size: Number(item.size),
  name: item.original_name,
});

async function serializePosts(rows) {
  const ids = rows.map((row) => row.id);
  const [media, targets] = await Promise.all([
    query(
      `SELECT * FROM marketing_post_media WHERE post_id = ANY($1::uuid[]) ORDER BY sort, created_at`,
      [ids],
    ),
    query(`SELECT * FROM marketing_post_targets WHERE post_id = ANY($1::uuid[])`, [ids]),
  ]);
  return rows.map((row) => {
    const items = media.filter((item) => item.post_id === row.id).map(publicMedia);
    return {
      id: row.id,
      code: row.number,
      kind: row.kind,
      text: row.text,
      network_texts: row.network_texts,
      networks: row.networks,
      goal: row.goal,
      course_id: row.course_id,
      branch_id: row.branch_id,
      template_id: row.template_id,
      status: row.status,
      scheduled_at: row.scheduled_at,
      published_at: row.published_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
      created_by_name: row.created_by_name ?? null,
      media: items,
      thumbnail_url: items.find((item) => item.kind === 'image')?.url ?? null,
      targets: targets
        .filter((target) => target.post_id === row.id)
        .map((target) => ({
          network: target.network,
          status: target.status,
          external_url: target.external_url,
          error: target.error,
          published_at: target.published_at,
          metrics: target.metrics,
        })),
    };
  });
}

const POST_SELECT = `SELECT p.*, ${USER_NAME} AS created_by_name
  FROM marketing_posts p LEFT JOIN users u ON u.id = p.created_by`;

async function loadPost(req, id = req.params.id) {
  if (!isUuid(id)) throw notFound();
  const row = await queryOne(
    `${POST_SELECT} WHERE p.id = $1 AND p.organization_id = $2 AND p.deleted_at IS NULL`,
    [id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

const postResponse = async (req, id) => (await serializePosts([await loadPost(req, id)]))[0];

/* ---------- Ro'yxat va variantlar ---------- */

/** GET /marketing/posts/?month=YYYY-MM | date_from&date_to, status=a,b, network */
postsRouter.get('/posts/', async (req, res) => {
  const org = req.user.organizationId;
  let from;
  let to;
  if (/^\d{4}-\d{2}$/.test(req.query.month ?? '')) {
    const [y, m] = req.query.month.split('-').map(Number);
    from = `${req.query.month}-01`;
    to = new Date(y, m, 1).toISOString().slice(0, 10);
  } else {
    from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date_from ?? '')
      ? req.query.date_from
      : '1970-01-01';
    to = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date_to ?? '')
      ? new Date(new Date(req.query.date_to).getTime() + 864e5).toISOString().slice(0, 10)
      : '9999-01-01';
  }
  const statuses = String(req.query.status ?? '')
    .split(',')
    .filter((value) => STATUSES.includes(value));
  const network = NETWORKS.includes(req.query.network) ? req.query.network : null;
  const rows = await query(
    `${POST_SELECT}
      WHERE p.organization_id = $1 AND p.deleted_at IS NULL
        AND coalesce(p.scheduled_at, p.published_at, p.created_at) >= $2::date
        AND coalesce(p.scheduled_at, p.published_at, p.created_at) < $3::date
        AND (cardinality($4::text[]) = 0 OR p.status = ANY($4::text[]))
        AND ($5::text IS NULL OR $5 = ANY(p.networks))
      ORDER BY coalesce(p.scheduled_at, p.published_at, p.created_at)`,
    [org, from, to, statuses, network],
  );
  res.json({ data: { items: await serializePosts(rows) } });
});

/** Ulangan akkauntlar — post qaysi tarmoqlarga joylanishi mumkin */
async function accountsOf(org) {
  const connections = await query(
    `SELECT * FROM marketing_connections WHERE organization_id = $1 ORDER BY connected_at`,
    [org],
  );
  const accounts = [];
  const meta = connections.find((row) => row.provider === 'meta');
  const channel = connections.find((row) => row.provider === 'telegram_channel');
  accounts.push({
    network: 'telegram',
    connected: Boolean(channel),
    name: channel?.name ?? null,
    username: channel?.username ?? null,
    demo: false,
  });
  const pages = meta?.data?.pages ?? [];
  const igPage = pages.find((page) => page.instagram);
  accounts.push({
    network: 'instagram',
    connected: Boolean(igPage),
    name: igPage ? `@${igPage.instagram}` : null,
    username: igPage?.instagram ?? null,
    demo: Boolean(meta?.data?.demo),
  });
  accounts.push({
    network: 'facebook',
    connected: pages.length > 0,
    name: pages[0]?.name ?? null,
    username: null,
    demo: Boolean(meta?.data?.demo),
  });
  const youtube = connections.filter((row) => row.provider === 'youtube');
  accounts.push({
    network: 'youtube',
    connected: youtube.length > 0,
    name: youtube[0]?.name ?? null,
    username: youtube[0]?.username ?? null,
    demo: false,
    channels: youtube.map((row) => ({ id: row.id, title: row.name })),
  });
  return accounts;
}

/** GET /marketing/posts/:id/ */
postsRouter.get('/posts/:id/', async (req, res, next) => {
  // `options`, `limits`, `best-time` — alohida marshrutlar (pastda)
  if (!isUuid(req.params.id)) return next();
  res.json({ data: await postResponse(req, req.params.id) });
});

/** GET /marketing/posts/options/ */
postsRouter.get('/posts/options/', async (req, res) => {
  const org = req.user.organizationId;
  const [accounts, courses, branches, templates] = await Promise.all([
    accountsOf(org),
    query(`SELECT id, name, price FROM courses WHERE organization_id = $1 ORDER BY name`, [org]),
    query(
      `SELECT id, name FROM branches WHERE organization_id = $1 AND is_active ORDER BY sort, name`,
      [org],
    ),
    query(
      `SELECT id, name, event_kind, text_template, networks FROM marketing_templates
        WHERE organization_id = $1 AND is_active ORDER BY name`,
      [org],
    ),
  ]);
  res.json({
    data: {
      accounts,
      courses,
      branches,
      templates,
      kinds: KINDS,
      goals: GOALS,
      max_text: MAX_TEXT,
    },
  });
});

/** GET /marketing/posts/limits/ — Instagram kunlik limiti (25 post / sutka) */
postsRouter.get('/posts/limits/', async (req, res) => {
  const row = await queryOne(
    `SELECT count(*)::int AS n FROM marketing_post_targets t
       JOIN marketing_posts p ON p.id = t.post_id
      WHERE p.organization_id = $1 AND t.network = 'instagram' AND t.status = 'published'
        AND t.published_at > now() - interval '24 hours'`,
    [req.user.organizationId],
  );
  const accounts = await accountsOf(req.user.organizationId);
  const connected = accounts.find((item) => item.network === 'instagram')?.connected;
  res.json({
    data: connected
      ? {
          published_today: row.n,
          daily_limit: 25,
          api_limit: 25,
          remaining: Math.max(0, 25 - row.n),
        }
      : null,
  });
});

/** GET /marketing/posts/best-time/ — eng yaxshi soat (Instagram statistikasi yig'ilganda) */
postsRouter.get('/posts/best-time/', async (req, res) => {
  const rows = await query(
    `SELECT extract(hour FROM t.published_at)::int AS hour,
            avg((t.metrics->>'reach')::numeric)::int AS reach, count(*)::int AS n
       FROM marketing_post_targets t JOIN marketing_posts p ON p.id = t.post_id
      WHERE p.organization_id = $1 AND t.network = 'instagram' AND t.metrics ? 'reach'
      GROUP BY 1 HAVING count(*) >= 3 ORDER BY reach DESC LIMIT 1`,
    [req.user.organizationId],
  );
  res.json({ data: { best_time: rows[0] ? { hour: rows[0].hour, reach: rows[0].reach } : null } });
});

/* ---------- Yaratish va tahrirlash ---------- */

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MEDIA_MAX, files: 10 },
}).array('media', 10);

const withMedia = (req, res, next) =>
  mediaUpload(req, res, (error) =>
    error ? next(badRequest('media_invalid', { message: pick(req.lang, MSG.mediaType) })) : next(),
  );

const jsonField = (schema) =>
  z.preprocess((value) => {
    if (typeof value !== 'string') return value;
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }, schema);
const optionalUuid = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().uuid().nullable(),
);

const postSchema = z
  .object({
    text: z.string().max(70000),
    kind: z.enum(KINDS),
    networks: jsonField(z.array(z.enum(NETWORKS)).max(4)),
    network_texts: jsonField(z.partialRecord(z.enum(NETWORKS), z.string().max(70000))),
    goal: z.preprocess((value) => (value === '' ? null : value), z.enum(GOALS).nullable()),
    course_id: optionalUuid,
    branch_id: optionalUuid,
    template_id: optionalUuid,
    scheduled_at: z.preprocess(
      (value) => (value === '' ? null : value),
      z.string().datetime({ offset: true }).nullable(),
    ),
  })
  .partial();

async function storeMedia(client, postId, files, startSort) {
  for (const [index, file] of files.entries()) {
    const type = MEDIA_TYPES[file.mimetype];
    const filePath = await saveUpload('posts', file, type[1]);
    await client.query(
      `INSERT INTO marketing_post_media (post_id, file_path, kind, mime, size, original_name, sort)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [postId, filePath, type[0], file.mimetype, file.size, file.originalname, startSort + index],
    );
  }
}

function checkFiles(req) {
  const files = req.files ?? [];
  if (files.some((file) => !MEDIA_TYPES[file.mimetype])) {
    throw badRequest('media_invalid', { message: pick(req.lang, MSG.mediaType) });
  }
  return files;
}

/** POST /marketing/posts/ (multipart) — qoralama */
postsRouter.post('/posts/', withMedia, async (req, res) => {
  const org = req.user.organizationId;
  const body = postSchema.parse(req.body ?? {});
  const files = checkFiles(req);
  const id = await transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT coalesce(max(number), 0) + 1 AS next FROM marketing_posts WHERE organization_id = $1`,
      [org],
    );
    const {
      rows: [post],
    } = await client.query(
      `INSERT INTO marketing_posts (organization_id, number, kind, text, network_texts, networks, goal,
         course_id, branch_id, template_id, scheduled_at, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
      [
        org,
        rows[0].next,
        body.kind ?? 'post',
        body.text ?? '',
        JSON.stringify(body.network_texts ?? {}),
        body.networks ?? [],
        body.goal ?? null,
        body.course_id ?? null,
        body.branch_id ?? null,
        body.template_id ?? null,
        body.scheduled_at ?? null,
        req.user.id,
      ],
    );
    await storeMedia(client, post.id, files, 0);
    return post.id;
  });
  res.status(201).json({ data: await postResponse(req, id), message: pick(req.lang, MSG.saved) });
});

const EDITABLE = ['draft', 'scheduled', 'failed'];

function assertEditable(req, post) {
  if (!EDITABLE.includes(post.status)) {
    throw badRequest('post_locked', { message: pick(req.lang, MSG.locked) });
  }
}

/** PATCH /marketing/posts/:id/ (multipart) */
postsRouter.patch('/posts/:id/', withMedia, async (req, res) => {
  const post = await loadPost(req);
  assertEditable(req, post);
  const body = postSchema.parse(req.body ?? {});
  const files = checkFiles(req);
  const columns = {
    text: body.text,
    kind: body.kind,
    network_texts: body.network_texts && JSON.stringify(body.network_texts),
    networks: body.networks,
    goal: body.goal,
    course_id: body.course_id,
    branch_id: body.branch_id,
    template_id: body.template_id,
    scheduled_at: body.scheduled_at,
  };
  const entries = Object.entries(columns).filter(([key]) => key in body);
  await transaction(async (client) => {
    if (entries.length) {
      await client.query(
        `UPDATE marketing_posts SET ${entries.map(([key], i) => `${key} = $${i + 2}`).join(', ')},
                updated_at = now() WHERE id = $1`,
        [post.id, ...entries.map(([, value]) => value)],
      );
    }
    const { rows } = await client.query(
      `SELECT coalesce(max(sort), -1) + 1 AS next FROM marketing_post_media WHERE post_id = $1`,
      [post.id],
    );
    await storeMedia(client, post.id, files, rows[0].next);
  });
  res.json({ data: await postResponse(req, post.id), message: pick(req.lang, MSG.saved) });
});

/** DELETE /marketing/posts/:id/ — Sahabdan o'chadi (tarmoqdagi post qoladi) */
postsRouter.delete('/posts/:id/', async (req, res) => {
  const post = await loadPost(req);
  await query(`UPDATE marketing_posts SET deleted_at = now() WHERE id = $1`, [post.id]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/** POST /marketing/posts/:id/media/ — qo'shimcha media */
postsRouter.post('/posts/:id/media/', withMedia, async (req, res) => {
  const post = await loadPost(req);
  assertEditable(req, post);
  const files = checkFiles(req);
  await transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT coalesce(max(sort), -1) + 1 AS next FROM marketing_post_media WHERE post_id = $1`,
      [post.id],
    );
    await storeMedia(client, post.id, files, rows[0].next);
  });
  res.json({ data: await postResponse(req, post.id) });
});

postsRouter.delete('/posts/:id/media/:mediaId/', async (req, res) => {
  const post = await loadPost(req);
  assertEditable(req, post);
  if (!isUuid(req.params.mediaId)) throw notFound();
  const row = await queryOne(
    `DELETE FROM marketing_post_media WHERE id = $1 AND post_id = $2 RETURNING file_path`,
    [req.params.mediaId, post.id],
  );
  if (!row) throw notFound();
  await unlink(uploadPath(row.file_path)).catch(() => null);
  res.json({ data: await postResponse(req, post.id) });
});

postsRouter.post('/posts/:id/media/reorder/', async (req, res) => {
  const post = await loadPost(req);
  assertEditable(req, post);
  const { ids } = z.object({ ids: z.array(z.string().uuid()).max(10) }).parse(req.body);
  await transaction(async (client) => {
    for (const [index, id] of ids.entries()) {
      await client.query(
        `UPDATE marketing_post_media SET sort = $3 WHERE id = $1 AND post_id = $2`,
        [id, post.id, index],
      );
    }
  });
  res.json({ data: await postResponse(req, post.id) });
});

/* ---------- Tekshirish va joylash ---------- */

/** Tarmoq talablari bo'yicha xatolar: { field: [matn] } */
async function validatePost(req, post) {
  const lang = req.lang;
  const media = await query(`SELECT kind FROM marketing_post_media WHERE post_id = $1`, [post.id]);
  const errors = [];
  if (!post.networks.length) errors.push(pick(lang, VALIDATION.noNetwork));
  if (!post.text.trim() && !media.length) errors.push(pick(lang, VALIDATION.textOrMedia));
  for (const network of post.networks) {
    const text = textFor(post, network);
    if (text.length > MAX_TEXT[network]) {
      errors.push(
        fill(pick(lang, VALIDATION.tooLong), {
          network: network[0].toUpperCase() + network.slice(1),
          max: MAX_TEXT[network],
          cur: text.length,
        }),
      );
    }
  }
  if (post.networks.includes('instagram') && !media.length)
    errors.push(pick(lang, VALIDATION.igMedia));
  if (post.networks.includes('telegram') && media.length > 10)
    errors.push(pick(lang, VALIDATION.tgMediaMax));
  if (post.networks.includes('youtube') && !(media.length === 1 && media[0].kind === 'video')) {
    errors.push(pick(lang, VALIDATION.ytVideo));
  }
  return errors;
}

postsRouter.post('/posts/:id/validate/', async (req, res) => {
  const post = await loadPost(req);
  res.json({ data: { errors: await validatePost(req, post) } });
});

/** POST /marketing/posts/:id/publish/ { scheduled_at? } — hozir yoki belgilangan vaqtda */
postsRouter.post('/posts/:id/publish/', async (req, res) => {
  const post = await loadPost(req);
  assertEditable(req, post);
  const { scheduled_at: at } = z
    .object({ scheduled_at: z.string().datetime({ offset: true }).nullish() })
    .parse(req.body ?? {});
  const errors = await validatePost(req, post);
  if (errors.length) {
    throw badRequest('validation_error', { message: errors[0], details: { publish: errors } });
  }
  // Bir daqiqadan uzoqroq kelajak — rejalashtiriladi, aks holda darhol joylanadi
  if (at && new Date(at).getTime() > Date.now() + 60 * 1000) {
    await query(
      `UPDATE marketing_posts SET status = 'scheduled', scheduled_at = $2, updated_at = now() WHERE id = $1`,
      [post.id, at],
    );
    res.json({ data: await postResponse(req, post.id), message: pick(req.lang, MSG.scheduled) });
    return;
  }
  await query(
    `UPDATE marketing_posts SET status = 'publishing', scheduled_at = coalesce(scheduled_at, now()),
            updated_at = now() WHERE id = $1`,
    [post.id],
  );
  // Tarmoqlarga yuborish fonda — javob kutib qolmaydi, kalendar holatni o'zi yangilaydi
  publishPost(post.id, { lang: req.lang }).catch((error) =>
    console.error('[posts]', error.message),
  );
  res.json({ data: await postResponse(req, post.id), message: pick(req.lang, MSG.publishing) });
});

/** POST /marketing/posts/:id/retry/:network/ — xato bergan tarmoqqa qayta */
postsRouter.post('/posts/:id/retry/:network/', async (req, res) => {
  const post = await loadPost(req);
  const network = z.enum(NETWORKS).parse(req.params.network);
  if (!post.networks.includes(network)) throw notFound();
  await publishPost(post.id, { networks: [network], lang: req.lang });
  res.json({ data: await postResponse(req, post.id) });
});

/** AI matn va rasm — provayder sozlanmagan bo'lsa tushunarli xato */
postsRouter.post(['/posts/ai/text/', '/posts/ai/image/'], async (req) => {
  throw badRequest('ai_not_configured', { message: pick(req.lang, MSG.ai) });
});

/* ---------- Tarmoqda joylanganlar (Sahabdan tashqari) ---------- */

postsRouter.get('/published/', async (req, res) => {
  res.json({ data: { items: [], synced_at: null } });
});

postsRouter.post('/published/sync/', async (req, res) => {
  const meta = await queryOne(
    `SELECT data, secret FROM marketing_connections WHERE organization_id = $1 AND provider = 'meta' LIMIT 1`,
    [req.user.organizationId],
  );
  if (!meta || meta.data?.demo || !meta.secret) {
    throw badRequest('external_off', { message: pick(req.lang, MSG.externalOff) });
  }
  res.json({ data: { items: [], synced_at: new Date().toISOString() } });
});

/* ---------- Shablonlar ---------- */

const VARIABLES = ['GURUH', 'KURS', 'FILIAL', 'SANA', 'NARX', 'USTOZ', 'VAQT', 'SABAB', 'MARKAZ'];
const LAYOUTS = ['announce', 'result', 'holiday', 'offer', 'plain'];
const EVENT_KINDS = [
  {
    key: 'manual',
    label: {
      uz: "Qo'lda — post oynasida tanlanadi",
      ru: 'Вручную — выбирается в окне поста',
      en: 'Manual — picked in the post editor',
    },
    layout: 'plain',
    variables: [],
  },
  {
    key: 'new_group',
    label: { uz: 'Yangi guruh ochiladi', ru: 'Открывается новая группа', en: 'New group opens' },
    layout: 'announce',
    variables: ['GURUH', 'KURS', 'FILIAL', 'SANA', 'VAQT', 'USTOZ', 'NARX', 'MARKAZ'],
  },
  {
    key: 'holiday',
    label: { uz: 'Bayram', ru: 'Праздник', en: 'Holiday' },
    layout: 'holiday',
    variables: ['SABAB', 'SANA', 'MARKAZ'],
  },
];

const SAMPLE = {
  GURUH: 'Frontend-12',
  KURS: 'Frontend dasturlash',
  FILIAL: 'Chilonzor',
  SANA: '15.01',
  NARX: "650 000 so'm",
  USTOZ: 'Azizbek Karimov',
  VAQT: '18:00',
  SABAB: 'Yangi yil',
  MARKAZ: 'IT Live Academy',
};

/**
 * Shablonni to'ldirish: o'zgaruvchi qiymati bo'lmasa, u turgan gap bo'lagi (qator) tushib qoladi —
 * "Ustoz: ." kabi yarim gaplar chiqmasin.
 */
export function renderTemplate(text, values) {
  return text
    .split('\n')
    .filter((line) => {
      const used = [...line.matchAll(/\{([A-Za-z_]+)\}/g)].map((match) => match[1].toUpperCase());
      return used.every((name) => !VARIABLES.includes(name) || values[name]);
    })
    .map((line) =>
      line.replace(/\{([A-Za-z_]+)\}/g, (match, name) => values[name.toUpperCase()] ?? match),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const templateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  event_kind: z.enum(EVENT_KINDS.map((kind) => kind.key)),
  text_template: z.string().trim().min(1).max(5000),
  layout: z.enum(LAYOUTS).optional(),
  networks: z.array(z.enum(NETWORKS)).max(4).optional(),
  is_active: z.boolean().optional(),
});

const serializeTemplate = (row) => ({
  id: row.id,
  name: row.name,
  event_kind: row.event_kind,
  text_template: row.text_template,
  image_style: row.image_style,
  networks: row.networks,
  is_active: row.is_active,
  created_at: row.created_at,
  updated_at: row.updated_at,
});

postsRouter.get('/templates/', async (req, res) => {
  const kind = req.query.event_kind;
  const rows = await query(
    `SELECT * FROM marketing_templates WHERE organization_id = $1 AND ($2::text IS NULL OR event_kind = $2)
      ORDER BY name`,
    [req.user.organizationId, kind ?? null],
  );
  res.json({
    data: {
      items: rows.map(serializeTemplate),
      event_kinds: EVENT_KINDS.map((item) => ({ ...item, label: pick(req.lang, item.label) })),
      layouts: LAYOUTS,
      variables: VARIABLES,
    },
  });
});

postsRouter.post('/templates/', async (req, res) => {
  const body = templateSchema.parse(req.body);
  const row = await queryOne(
    `INSERT INTO marketing_templates (organization_id, name, event_kind, text_template, image_style, networks, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [
      req.user.organizationId,
      body.name,
      body.event_kind,
      body.text_template,
      JSON.stringify({ layout: body.layout ?? 'plain' }),
      body.networks ?? ['instagram', 'telegram'],
      body.is_active ?? true,
      req.user.id,
    ],
  );
  res.status(201).json({ data: serializeTemplate(row), message: pick(req.lang, MSG.saved) });
});

postsRouter.patch('/templates/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const body = templateSchema.partial().parse(req.body);
  const row = await queryOne(
    `UPDATE marketing_templates SET
        name = coalesce($3, name), event_kind = coalesce($4, event_kind),
        text_template = coalesce($5, text_template),
        image_style = CASE WHEN $6::text IS NULL THEN image_style ELSE jsonb_build_object('layout', $6::text) END,
        networks = coalesce($7, networks), is_active = coalesce($8, is_active), updated_at = now()
      WHERE id = $1 AND organization_id = $2 RETURNING *`,
    [
      req.params.id,
      req.user.organizationId,
      body.name ?? null,
      body.event_kind ?? null,
      body.text_template ?? null,
      body.layout ?? null,
      body.networks ?? null,
      body.is_active ?? null,
    ],
  );
  if (!row) throw notFound();
  res.json({ data: serializeTemplate(row), message: pick(req.lang, MSG.saved) });
});

postsRouter.delete('/templates/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `DELETE FROM marketing_templates WHERE id = $1 AND organization_id = $2 RETURNING id`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/** Namunaviy qiymatlar bilan ko'rinish (saqlangan yoki yozilayotgan shablon) */
postsRouter.post(['/templates/preview/', '/templates/:id/preview/'], async (req, res) => {
  let text = req.body?.text_template;
  if (req.params.id) {
    if (!isUuid(req.params.id)) throw notFound();
    const row = await queryOne(
      `SELECT text_template FROM marketing_templates WHERE id = $1 AND organization_id = $2`,
      [req.params.id, req.user.organizationId],
    );
    if (!row) throw notFound();
    text = row.text_template;
  }
  const org = await queryOne(`SELECT name FROM organizations WHERE id = $1`, [
    req.user.organizationId,
  ]);
  res.json({
    data: {
      text: renderTemplate(String(text ?? ''), {
        ...SAMPLE,
        MARKAZ: org?.name ?? SAMPLE.MARKAZ,
        ...req.body?.values,
      }),
    },
  });
});

const STARTERS = [
  {
    name: 'Yangi guruh — e’lon',
    event_kind: 'new_group',
    layout: 'announce',
    text: '🚀 {KURS} bo‘yicha yangi guruh ochilyapti!\n\n📅 Boshlanish: {SANA}\n⏰ Vaqti: {VAQT}\n👨‍🏫 Ustoz: {USTOZ}\n📍 Filial: {FILIAL}\n💰 Narxi: {NARX}\n\nJoylar soni cheklangan — hoziroq yoziling! {MARKAZ}',
  },
  {
    name: 'Bayram tabrigi',
    event_kind: 'holiday',
    layout: 'holiday',
    text: '🎉 {SABAB} muborak!\n\n{MARKAZ} jamoasi barcha o‘quvchilarimiz va ularning oilalarini chin qalbdan tabriklaydi.',
  },
  {
    name: 'Chegirma taklifi',
    event_kind: 'manual',
    layout: 'offer',
    text: '🔥 {KURS} kursiga maxsus taklif!\n\nShu oy yozilganlarga chegirma. Batafsil — izohlarda yoki direktda.\n\n{MARKAZ}',
  },
];

postsRouter.post('/templates/starter/', async (req, res) => {
  const org = req.user.organizationId;
  const existing = await query(`SELECT name FROM marketing_templates WHERE organization_id = $1`, [
    org,
  ]);
  const names = new Set(existing.map((row) => row.name));
  const items = [];
  for (const starter of STARTERS.filter((item) => !names.has(item.name))) {
    items.push(
      serializeTemplate(
        await queryOne(
          `INSERT INTO marketing_templates (organization_id, name, event_kind, text_template, image_style, created_by)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
          [
            org,
            starter.name,
            starter.event_kind,
            starter.text,
            JSON.stringify({ layout: starter.layout }),
            req.user.id,
          ],
        ),
      ),
    );
  }
  res.status(201).json({ data: { items }, message: pick(req.lang, MSG.starter) });
});

/* ---------- Sahab takliflari ---------- */

/** O'zbekistondagi bayramlar: [oy-kun, { uz, ru, en }] */
const HOLIDAYS = [
  ['01-01', { uz: 'Yangi yil', ru: 'Новый год', en: 'New Year' }],
  [
    '03-08',
    {
      uz: 'Xalqaro xotin-qizlar kuni',
      ru: 'Международный женский день',
      en: "International Women's Day",
    },
  ],
  ['03-21', { uz: "Navro'z", ru: 'Навруз', en: 'Navruz' }],
  [
    '05-09',
    { uz: 'Xotira va qadrlash kuni', ru: 'День памяти и почестей', en: 'Day of Remembrance' },
  ],
  ['06-01', { uz: 'Xalqaro bolalar kuni', ru: 'День защиты детей', en: "Children's Day" }],
  ['09-01', { uz: 'Mustaqillik kuni', ru: 'День независимости', en: 'Independence Day' }],
  ['10-01', { uz: "O'qituvchi va murabbiylar kuni", ru: 'День учителя', en: "Teachers' Day" }],
  ['12-08', { uz: 'Konstitutsiya kuni', ru: 'День Конституции', en: 'Constitution Day' }],
];

const fmtDay = (date) =>
  `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}`;

async function buildSuggestions(req, month) {
  const org = req.user.organizationId;
  const [y, m] = month.split('-').map(Number);
  const from = new Date(y, m - 1, 1);
  const to = new Date(y, m, 1);
  const [templates, dismissed, groups, center, posts] = await Promise.all([
    query(
      `SELECT * FROM marketing_templates WHERE organization_id = $1 AND is_active AND event_kind <> 'manual'
        ORDER BY name`,
      [org],
    ),
    query(`SELECT key FROM marketing_suggestion_dismissals WHERE organization_id = $1`, [org]),
    query(
      `SELECT g.id, g.name, g.start_date, g.start_time, g.price, c.name AS course, b.name AS branch,
              t.full_name AS teacher, g.course_id, g.branch_id
         FROM groups g LEFT JOIN courses c ON c.id = g.course_id
         LEFT JOIN branches b ON b.id = g.branch_id LEFT JOIN teachers t ON t.id = g.teacher_id
        WHERE g.organization_id = $1 AND g.status = 'active'
          AND g.start_date >= current_date AND g.start_date >= $2 AND g.start_date < $3`,
      [org, from, to],
    ),
    queryOne(`SELECT name FROM organizations WHERE id = $1`, [org]),
    query(
      `SELECT template_id, goal, coalesce(scheduled_at, created_at)::date AS day FROM marketing_posts
        WHERE organization_id = $1 AND deleted_at IS NULL`,
      [org],
    ),
  ]);
  const skip = new Set(dismissed.map((row) => row.key));
  const template = (kind) => templates.find((row) => row.event_kind === kind);
  const items = [];

  const groupTemplate = template('new_group');
  if (groupTemplate) {
    for (const group of groups) {
      // Guruh boshlanishidan 5 kun oldin e'lon
      const start = new Date(group.start_date);
      const date = new Date(Math.max(Date.now(), start.getTime() - 5 * 864e5));
      const key = `new_group:${group.id}`;
      if (skip.has(key)) continue;
      items.push({
        id: key,
        kind: 'new_group',
        date: date.toISOString().slice(0, 10),
        title: group.name,
        template_id: groupTemplate.id,
        course_id: group.course_id,
        branch_id: group.branch_id,
        text: renderTemplate(groupTemplate.text_template, {
          GURUH: group.name,
          KURS: group.course,
          FILIAL: group.branch,
          SANA: fmtDay(start),
          VAQT: group.start_time?.slice(0, 5),
          USTOZ: group.teacher,
          NARX: group.price
            ? `${Number(group.price).toLocaleString('ru-RU').replace(/,/g, ' ')} so'm`
            : null,
          MARKAZ: center?.name,
        }),
      });
    }
  }
  const holidayTemplate = template('holiday');
  if (holidayTemplate) {
    for (const [day, names] of HOLIDAYS) {
      const date = new Date(`${y}-${day}T00:00:00`);
      if (date < from || date >= to) continue;
      const key = `holiday:${y}-${day}`;
      const already = posts.some(
        (post) => post.goal === 'holiday' && String(post.day) === `${y}-${day}`,
      );
      if (skip.has(key) || already || date.getTime() < Date.now() - 864e5) continue;
      items.push({
        id: key,
        kind: 'holiday',
        date: `${y}-${day}`,
        title: pick(req.lang, names),
        template_id: holidayTemplate.id,
        text: renderTemplate(holidayTemplate.text_template, {
          SABAB: pick(req.lang, names),
          SANA: fmtDay(date),
          MARKAZ: center?.name,
        }),
      });
    }
  }
  return items.sort((a, b) => a.date.localeCompare(b.date));
}

const monthOf = (value) =>
  /^\d{4}-\d{2}$/.test(value ?? '') ? value : new Date().toISOString().slice(0, 7);

postsRouter.get('/suggestions/', async (req, res) => {
  res.json({ data: { items: await buildSuggestions(req, monthOf(req.query.month)) } });
});

/** POST /marketing/suggestions/:key/accept/ — taklifdan qoralama post */
postsRouter.post('/suggestions/:key/accept/', async (req, res) => {
  const month = monthOf(String(req.body?.month ?? req.params.key.match(/\d{4}-\d{2}/)?.[0] ?? ''));
  const items = await buildSuggestions(req, month);
  const item = items.find((row) => row.id === req.params.key);
  if (!item) throw notFound();
  const org = req.user.organizationId;
  const id = await transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT coalesce(max(number), 0) + 1 AS next FROM marketing_posts WHERE organization_id = $1`,
      [org],
    );
    const {
      rows: [post],
    } = await client.query(
      `INSERT INTO marketing_posts (organization_id, number, text, networks, goal, course_id, branch_id,
         template_id, scheduled_at, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
      [
        org,
        rows[0].next,
        item.text,
        ['instagram', 'telegram'],
        item.kind,
        item.course_id ?? null,
        item.branch_id ?? null,
        item.template_id,
        `${item.date}T10:00:00+05:00`,
        req.user.id,
      ],
    );
    await client.query(
      `INSERT INTO marketing_suggestion_dismissals (organization_id, key, dismissed_by) VALUES ($1, $2, $3)
       ON CONFLICT DO NOTHING`,
      [org, item.id, req.user.id],
    );
    return post.id;
  });
  res.status(201).json({ data: await postResponse(req, id) });
});

postsRouter.post('/suggestions/:key/dismiss/', async (req, res) => {
  await query(
    `INSERT INTO marketing_suggestion_dismissals (organization_id, key, dismissed_by) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`,
    [req.user.organizationId, String(req.params.key).slice(0, 200), req.user.id],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- Brend to'plami ---------- */

const FONTS = ['Inter', 'Manrope', 'Montserrat', 'Roboto', 'Open Sans'];
const HEX = /^#[0-9a-fA-F]{6}$/;

async function brandOf(org) {
  const row = await queryOne(`SELECT * FROM marketing_brand WHERE organization_id = $1`, [org]);
  return {
    logo_url: row?.logo_path ? `/media/${row.logo_path}` : null,
    primary_color: row?.primary_color ?? '#0068ff',
    secondary_color: row?.secondary_color ?? '#f59e0b',
    font: row?.font ?? 'Inter',
    tone: row?.tone ?? '',
    fonts: FONTS,
    font_available: false,
  };
}

postsRouter.get('/brand/', async (req, res) => {
  res.json({ data: await brandOf(req.user.organizationId) });
});

const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('logo');

/** PUT /marketing/brand/ (multipart: logo ixtiyoriy) */
postsRouter.put(
  '/brand/',
  (req, res, next) =>
    logoUpload(req, res, (error) => (error ? next(badRequest('file_invalid')) : next())),
  async (req, res) => {
    const org = req.user.organizationId;
    const body = z
      .object({
        primary_color: z.string().regex(HEX),
        secondary_color: z.string().regex(HEX),
        font: z.enum(FONTS),
        tone: z.string().trim().max(500),
        remove_logo: z.preprocess((value) => value === true || value === 'true', z.boolean()),
      })
      .partial()
      .parse(req.body ?? {});
    let logoPath;
    if (req.file) {
      const type = MEDIA_TYPES[req.file.mimetype];
      if (!type || type[0] !== 'image') throw badRequest('file_invalid');
      logoPath = await saveUpload('brand', req.file, type[1]);
    }
    const current = await queryOne(`SELECT * FROM marketing_brand WHERE organization_id = $1`, [
      org,
    ]);
    const next = {
      logo_path: logoPath ?? (body.remove_logo ? null : (current?.logo_path ?? null)),
      primary_color: body.primary_color ?? current?.primary_color ?? '#0068ff',
      secondary_color: body.secondary_color ?? current?.secondary_color ?? '#f59e0b',
      font: body.font ?? current?.font ?? 'Inter',
      tone: body.tone ?? current?.tone ?? '',
    };
    await query(
      `INSERT INTO marketing_brand (organization_id, logo_path, primary_color, secondary_color, font, tone, updated_by, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now())
       ON CONFLICT (organization_id) DO UPDATE SET logo_path = EXCLUDED.logo_path,
         primary_color = EXCLUDED.primary_color, secondary_color = EXCLUDED.secondary_color,
         font = EXCLUDED.font, tone = EXCLUDED.tone, updated_by = EXCLUDED.updated_by, updated_at = now()`,
      [
        org,
        next.logo_path,
        next.primary_color,
        next.secondary_color,
        next.font,
        next.tone,
        req.user.id,
      ],
    );
    if (current?.logo_path && current.logo_path !== next.logo_path) {
      await unlink(uploadPath(current.logo_path)).catch(() => null);
    }
    res.json({ data: await brandOf(org), message: pick(req.lang, MSG.saved) });
  },
);

/** Post media va brend logosi — ochiq havola (tarmoqlar rasmni URL orqali oladi) */
export const MEDIA_FOLDERS = ['posts', 'brand'].map((folder) => ({
  folder,
  dir: path.dirname(uploadPath(`${folder}/x`)),
}));
