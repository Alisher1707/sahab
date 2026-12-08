/**
 * Lid manbalari → Veb-sayt formasi: formani yig'ish (maydonlar, qaysi ustunga tushishi, ko'rinishi),
 * saytga qo'yish (skript, iframe, havola, API) va kelgan arizalar jurnali.
 * Ochiq qism: `GET /f/:token` — forma sahifasi, `GET /f/:token/embed.js` — skript,
 * `POST /api/v1/public/forms/:token/` — ariza (lid yaratiladi).
 */
import { randomBytes } from 'node:crypto';

import cors from 'cors';
import express, { Router } from 'express';
import { z } from 'zod';

import { env } from '#src/config/env.js';
import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid } from '#src/utils/request.js';

import { logSetting } from './settingsLog.js';

export const webFormsRouter = Router();
webFormsRouter.use(requireAuth);

const FIELD_TYPES = ['text', 'phone', 'email', 'select', 'textarea', 'number', 'date'];
const TARGETS = ['full_name', 'phone_number', 'comment', 'city'];
const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  deleted: { uz: "O'chirildi", ru: 'Удалено', en: 'Deleted' },
  phoneRequired: {
    uz: "Kamida bitta maydon «Telefon» ga bog'langan bo'lishi kerak",
    ru: 'Хотя бы одно поле должно быть привязано к «Телефону»',
    en: 'At least one field must be mapped to “Phone”',
  },
};

const formUrl = (token) => `${env.publicUrl}/f/${token}`;
const submitUrl = (token) => `${env.publicUrl}/api/v1/public/forms/${token}/`;

function serialize(row) {
  return {
    id: row.id,
    name: row.name,
    pipeline: row.pipeline_id,
    stage: row.stage_id,
    source: row.source_id,
    responsible: row.responsible_id,
    fields: row.fields,
    appearance: row.appearance,
    is_active: row.is_active,
    leads_count: row.leads_count ?? 0,
    last_lead_at: row.last_lead_at ?? null,
    created_at: row.created_at,
    url: formUrl(row.token),
    script_url: `${formUrl(row.token)}/embed.js`,
    submit_url: submitUrl(row.token),
    configured: Boolean(row.stage_id),
  };
}

const FORM_SELECT = `SELECT f.*,
    (SELECT count(*) FROM web_form_events e WHERE e.form_id = f.id AND e.status = 'created')::int AS leads_count,
    (SELECT max(created_at) FROM web_form_events e WHERE e.form_id = f.id AND e.status = 'created') AS last_lead_at
  FROM web_forms f`;

const fieldSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,30}$/),
  label: z.string().trim().min(1).max(80),
  type: z.enum(FIELD_TYPES),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  target: z.enum(TARGETS).nullable().default(null),
});

const formSchema = z.object({
  name: z.string().trim().min(1).max(120),
  pipeline: z.string().uuid().nullable(),
  stage: z.string().uuid().nullable(),
  source: z.string().uuid().nullish(),
  responsible: z.string().uuid().nullish(),
  fields: z.array(fieldSchema).min(1).max(20),
  appearance: z
    .object({
      title: z.string().trim().max(120).default(''),
      subtitle: z.string().trim().max(300).default(''),
      button_text: z.string().trim().max(40).default(''),
      success_text: z.string().trim().max(300).default(''),
      color: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .default('#0068ff'),
    })
    .default({}),
  is_active: z.boolean().default(true),
});

async function checkTargets(req, body) {
  if (!body.fields.some((field) => field.target === 'phone_number')) {
    throw badRequest('phone_required', { message: pick(req.lang, MSG.phoneRequired) });
  }
  if (body.stage) {
    const stage = await queryOne(
      `SELECT pipeline_id FROM lead_stages WHERE id = $1 AND organization_id = $2`,
      [body.stage, req.user.organizationId],
    );
    if (!stage || (body.pipeline && stage.pipeline_id !== body.pipeline)) throw badRequest();
    body.pipeline = stage.pipeline_id;
  }
}

async function loadForm(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(`${FORM_SELECT} WHERE f.id = $1 AND f.organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  if (!row) throw notFound();
  return row;
}

webFormsRouter.get('/website/forms/', async (req, res) => {
  const rows = await query(`${FORM_SELECT} WHERE f.organization_id = $1 ORDER BY f.created_at`, [
    req.user.organizationId,
  ]);
  res.json({ data: rows.map(serialize) });
});

webFormsRouter.post('/website/forms/', async (req, res) => {
  const body = formSchema.parse(req.body);
  await checkTargets(req, body);
  const row = await queryOne(
    `INSERT INTO web_forms (organization_id, token, name, pipeline_id, stage_id, source_id, responsible_id,
       fields, appearance, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
    [
      req.user.organizationId,
      randomBytes(12).toString('base64url'),
      body.name,
      body.pipeline,
      body.stage,
      body.source ?? null,
      body.responsible ?? null,
      JSON.stringify(body.fields),
      JSON.stringify(body.appearance),
      body.is_active,
      req.user.id,
    ],
  );
  await logSetting(req, {
    entity: 'web_form',
    id: row.id,
    action: 'create',
    label: row.name,
    after: row,
    pipeline: row.pipeline_id,
  });
  res.status(201).json({ data: serialize(row), message: pick(req.lang, MSG.saved) });
});

webFormsRouter.patch('/website/forms/:id/', async (req, res) => {
  const form = await loadForm(req);
  const body = formSchema.parse({
    ...serialize(form),
    ...req.body,
  });
  await checkTargets(req, body);
  const row = await queryOne(
    `UPDATE web_forms SET name = $2, pipeline_id = $3, stage_id = $4, source_id = $5, responsible_id = $6,
            fields = $7, appearance = $8, is_active = $9, updated_at = now() WHERE id = $1 RETURNING *`,
    [
      form.id,
      body.name,
      body.pipeline,
      body.stage,
      body.source ?? null,
      body.responsible ?? null,
      JSON.stringify(body.fields),
      JSON.stringify(body.appearance),
      body.is_active,
    ],
  );
  await logSetting(req, {
    entity: 'web_form',
    id: form.id,
    action: 'update',
    label: row.name,
    before: form,
    after: row,
    pipeline: row.pipeline_id,
  });
  res.json({
    data: serialize({ ...row, leads_count: form.leads_count }),
    message: pick(req.lang, MSG.saved),
  });
});

webFormsRouter.delete('/website/forms/:id/', async (req, res) => {
  const form = await loadForm(req);
  await query(`DELETE FROM web_forms WHERE id = $1`, [form.id]);
  await logSetting(req, {
    entity: 'web_form',
    id: form.id,
    action: 'delete',
    label: form.name,
    before: form,
    pipeline: form.pipeline_id,
  });
  res.json({ message: pick(req.lang, MSG.deleted) });
});

webFormsRouter.get('/website/forms/:id/events/', async (req, res) => {
  const form = await loadForm(req);
  const rows = await query(
    `SELECT e.id, e.status, e.payload, e.page_url, e.error, e.created_at, e.lead_id, l.full_name, l.pipeline_id
       FROM web_form_events e LEFT JOIN leads l ON l.id = e.lead_id
      WHERE e.form_id = $1 ORDER BY e.created_at DESC LIMIT 100`,
    [form.id],
  );
  res.json({ data: rows });
});

/* ================= Ochiq qism ================= */

export const publicFormsRouter = Router();

const escapeHtml = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );

const DEFAULTS = {
  title: 'Ariza qoldiring',
  button_text: 'Yuborish',
  success_text: "Rahmat! Tez orada siz bilan bog'lanamiz.",
};

async function publicForm(token) {
  return queryOne(
    `SELECT * FROM web_forms WHERE token = $1 AND is_active AND stage_id IS NOT NULL`,
    [String(token ?? '').slice(0, 64)],
  );
}

function inputHtml(field) {
  const name = escapeHtml(field.key);
  const required = field.required ? ' required' : '';
  if (field.type === 'textarea') return `<textarea name="${name}" rows="3"${required}></textarea>`;
  if (field.type === 'select') {
    const options = field.options
      .map((option) => `<option>${escapeHtml(option)}</option>`)
      .join('');
    return `<select name="${name}"${required}><option value=""></option>${options}</select>`;
  }
  const type =
    { phone: 'tel', email: 'email', number: 'number', date: 'date' }[field.type] ?? 'text';
  const extra = field.type === 'phone' ? ' placeholder="+998 __ ___ __ __" inputmode="tel"' : '';
  return `<input type="${type}" name="${name}"${extra}${required}>`;
}

/** GET /f/:token — mustaqil forma sahifasi (iframe va havola uchun) */
publicFormsRouter.get('/f/:token', async (req, res) => {
  const form = await publicForm(req.params.token);
  if (!form) {
    res.status(404).type('html').send('<!doctype html><meta charset="utf-8"><p>Form not found</p>');
    return;
  }
  const look = {
    ...DEFAULTS,
    ...Object.fromEntries(Object.entries(form.appearance).filter(([, v]) => v)),
  };
  const color = /^#[0-9a-fA-F]{6}$/.test(look.color ?? '') ? look.color : '#0068ff';
  const fields = form.fields
    .map(
      (field) =>
        `<label><span>${escapeHtml(field.label)}${field.required ? ' *' : ''}</span>${inputHtml(field)}</label>`,
    )
    .join('');
  res.type('html').send(`<!doctype html>
<html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(look.title)}</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:transparent;color:#1c1e21}
form{max-width:440px;margin:0 auto;padding:20px;display:flex;flex-direction:column;gap:12px;background:#fff;border-radius:16px}
h1{margin:0;font-size:20px}p.sub{margin:-4px 0 4px;color:#65676b;font-size:14px}
label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:#444}
input,select,textarea{font:inherit;padding:10px 12px;border:1px solid #d0d4da;border-radius:10px;outline:none}
input:focus,select:focus,textarea:focus{border-color:${color}}
button{font:inherit;font-weight:600;padding:12px;border:0;border-radius:10px;background:${color};color:#fff;cursor:pointer}
button:disabled{opacity:.6}.ok{text-align:center;padding:24px 8px;font-size:15px}.err{color:#d93025;font-size:13px}
.hp{position:absolute;left:-9999px}
</style></head><body>
<form id="f" novalidate>
<h1>${escapeHtml(look.title)}</h1>${look.subtitle ? `<p class="sub">${escapeHtml(look.subtitle)}</p>` : ''}
${fields}<input class="hp" name="_hp" tabindex="-1" autocomplete="off">
<button type="submit">${escapeHtml(look.button_text)}</button><div class="err" id="e"></div>
</form>
<script>
(function(){var f=document.getElementById('f'),e=document.getElementById('e');
var q=new URLSearchParams(location.search);
f.addEventListener('submit',function(ev){ev.preventDefault();if(!f.reportValidity())return;
var b=f.querySelector('button');b.disabled=true;e.textContent='';var d={};
new FormData(f).forEach(function(v,k){d[k]=v});
d._page=q.get('page')||document.referrer||'';
['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){if(q.get(k))d[k]=q.get(k)});
fetch(${JSON.stringify(submitUrl(form.token))},{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)})
.then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.message||'Error');})})
.then(function(){f.innerHTML='<div class="ok">'+${JSON.stringify(escapeHtml(look.success_text))}+'</div>';parent.postMessage({sahabForm:'sent'},'*')})
.catch(function(x){e.textContent=x.message;b.disabled=false});});
function h(){parent.postMessage({sahabForm:'height',token:${JSON.stringify(form.token)},height:document.body.scrollHeight},'*')}
window.addEventListener('load',h);new ResizeObserver(h).observe(document.body);})();
</script></body></html>`);
});

/** GET /f/:token/embed.js — sahifaga iframe qo'yadigan skript (UTM va sahifa manzili bilan) */
publicFormsRouter.get('/f/:token/embed.js', (req, res) => {
  const token = String(req.params.token)
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 64);
  const base = `${env.publicUrl}/f/${token}`;
  res.type('application/javascript').set('Cache-Control', 'public, max-age=300')
    .send(`(function(){var s=document.currentScript,p=new URLSearchParams(location.search),q=new URLSearchParams();
q.set('page',location.href);['utm_source','utm_medium','utm_campaign','utm_content','utm_term'].forEach(function(k){if(p.get(k))q.set(k,p.get(k))});
var i=document.createElement('iframe');i.src=${JSON.stringify(base)}+'?'+q.toString();i.style.cssText='width:100%;max-width:480px;border:0;display:block;margin:0 auto';i.height=520;i.title='form';
window.addEventListener('message',function(m){if(m.data&&m.data.sahabForm==='height'&&m.data.token===${JSON.stringify(token)})i.height=m.data.height+8});
s.parentNode.insertBefore(i,s);})();`);
});

/** Oddiy himoya: bitta IP'dan daqiqasiga 10 tadan ortiq ariza qabul qilinmaydi */
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((at) => now - at < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 10;
}

const publicSubmit = Router();
publicSubmit.use(cors({ origin: '*' }));
publicSubmit.use(express.json({ limit: '32kb' }));

/** POST /api/v1/public/forms/:token/ — saytdan ariza: lid yaratiladi */
publicSubmit.post('/:token/', async (req, res) => {
  const form = await publicForm(req.params.token);
  if (!form) throw notFound();
  if (rateLimited(req.ip)) {
    res.status(429).json({ code: 'too_many', message: 'Too many requests' });
    return;
  }
  const payload = typeof req.body === 'object' && req.body ? req.body : {};
  // Bot (yashirin maydon to'ldirilgan) — jim qabul qilinadi, lid ochilmaydi
  if (payload._hp) {
    res.status(201).json({ ok: true });
    return;
  }
  const values = {};
  const extra = [];
  const missing = [];
  for (const field of form.fields) {
    const value = String(payload[field.key] ?? '')
      .trim()
      .slice(0, 1000);
    if (field.required && !value) missing.push(field.label);
    if (!value) continue;
    if (field.target && field.target !== 'comment') values[field.target] = value;
    else extra.push(`${field.label}: ${value}`);
  }
  const phone = values.phone_number?.replace(/[^\d+]/g, '');
  if (missing.length || !phone || phone.replace(/\D/g, '').length < 9) {
    await query(
      `INSERT INTO web_form_events (form_id, status, payload, page_url, error) VALUES ($1, 'error', $2, $3, $4)`,
      [form.id, JSON.stringify(payload), String(payload._page ?? '').slice(0, 500), 'validation'],
    );
    throw badRequest('validation_error', {
      message: pick(req.lang, {
        uz: "Majburiy maydonlarni to'ldiring",
        ru: 'Заполните обязательные поля',
        en: 'Fill in the required fields',
      }),
    });
  }
  const utm = Object.fromEntries(
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
      .filter((key) => payload[key])
      .map((key) => [key, String(payload[key]).slice(0, 200)]),
  );
  const page = String(payload._page ?? '').slice(0, 500);
  const comment = [...extra, page && `Sahifa: ${page}`].filter(Boolean).join('\n');
  const stage = await queryOne(`SELECT id, kind, pipeline_id FROM lead_stages WHERE id = $1`, [
    form.stage_id,
  ]);
  const leadId = await transaction(async (client) => {
    const {
      rows: [lead],
    } = await client.query(
      `INSERT INTO leads (organization_id, full_name, phone_number, pipeline_id, stage_id, status, source_id,
         responsible_id, comment, city, channel, attribution_kind, utm)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'website', 'website', $11) RETURNING id`,
      [
        form.organization_id,
        values.full_name || phone,
        phone,
        stage.pipeline_id,
        stage.id,
        stage.kind,
        form.source_id,
        form.responsible_id,
        comment,
        values.city ?? null,
        JSON.stringify(utm),
      ],
    );
    await client.query(`INSERT INTO lead_events (lead_id, kind, data) VALUES ($1, 'created', $2)`, [
      lead.id,
      JSON.stringify({ channel: 'website', form: form.name }),
    ]);
    await client.query(
      `INSERT INTO web_form_events (form_id, lead_id, status, payload, page_url) VALUES ($1, $2, 'created', $3, $4)`,
      [form.id, lead.id, JSON.stringify(payload), page],
    );
    return lead.id;
  });
  res.status(201).json({ ok: true, lead: leadId });
});

export { publicSubmit as publicSubmitRouter };
