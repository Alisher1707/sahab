/**
 * Ochiq qisqa havola `GET /l/:code` (avtorizatsiyasiz): bosish yoziladi va mijoz
 * havola manziliga yo'naltiriladi. Havola o'chirilgan yoki manzili yo'q bo'lsa — oddiy sahifa.
 */
import { createHash } from 'node:crypto';

import { Router } from 'express';

import { query, queryOne } from '#src/db/pool.js';
import { pick } from '#src/utils/i18n.js';

import { resolveTarget } from './links.routes.js';

export const shortLinkRouter = Router();

const TEXTS = {
  title: { uz: 'Havola ishlamayapti', ru: 'Ссылка не работает', en: 'This link is not working' },
  hint: {
    uz: "Havola o'chirilgan yoki hali sozlanmagan.",
    ru: 'Ссылка отключена или ещё не настроена.',
    en: 'The link is disabled or not configured yet.',
  },
};

const escapeHtml = (text) =>
  String(text).replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );

function deadLink(req, res) {
  const title = escapeHtml(pick(req.lang, TEXTS.title));
  const hint = escapeHtml(pick(req.lang, TEXTS.hint));
  res
    .status(404)
    .type('html')
    .send(
      `<!doctype html><html lang="${req.lang}"><head><meta charset="utf-8">` +
        `<meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
        '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;' +
        'background:#f4f6fb;color:#1f2433}main{text-align:center;padding:24px}h1{font-size:20px;margin:0 0 8px}' +
        'p{margin:0;color:#6b7280}</style></head>' +
        `<body><main><h1>${title}</h1><p>${hint}</p></main></body></html>`,
    );
}

shortLinkRouter.get('/l/:code', async (req, res) => {
  const code = String(req.params.code ?? '').toLowerCase();
  if (!/^[a-z0-9]{4,16}$/.test(code)) return deadLink(req, res);
  const link = await queryOne(
    `SELECT id, target_kind, target_url, is_active FROM tracked_links
      WHERE code = $1 AND deleted_at IS NULL`,
    [code],
  );
  if (!link?.is_active) return deadLink(req, res);
  const target = resolveTarget(link);
  if (!target) return deadLink(req, res);

  const userAgent = String(req.get('user-agent') ?? '').slice(0, 300);
  // Shaxsiy ma'lumot saqlanmaydi: IP faqat xesh ko'rinishida (takroriy bosishlarni ajratish uchun)
  const visitor = createHash('sha256').update(`${req.ip}|${userAgent}`).digest('hex').slice(0, 32);
  await query(
    'INSERT INTO link_clicks (link_id, visitor, user_agent, referer) VALUES ($1, $2, $3, $4)',
    [link.id, visitor, userAgent, String(req.get('referer') ?? '').slice(0, 500) || null],
  );
  res.setHeader('Cache-Control', 'no-store');
  return res.redirect(302, target);
});
