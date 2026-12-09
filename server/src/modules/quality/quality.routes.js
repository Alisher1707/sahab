/**
 * Sifat nazoratchi API (prod `/quality/...`): umumiy sonlar, topilmalar ro'yxati, amallar
 * (tasdiqlash, "Xato emas", "Tushundim", qayta ochish), qayta hisoblash va qoidalar sozlamasi.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { branchParam, isUuid, todayIso } from '#src/utils/request.js';

import {
  loadQualitySettings,
  qualityCounts,
  RULES,
  ruleConfig,
  runQuality,
} from './quality.engine.js';

export const qualityRouter = Router();
qualityRouter.use(requireAuth);

const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  noteRequired: { uz: 'Sababni yozing', ru: 'Укажите причину', en: 'Write the reason' },
  wrongState: {
    uz: "Xato holati allaqachon o'zgargan",
    ru: 'Статус ошибки уже изменился',
    en: 'The finding status has already changed',
  },
};

/** Oy oralig'i: ?month=YYYY-MM (standart — joriy oy) */
function monthRange(value) {
  const month = /^\d{4}-\d{2}$/.test(value ?? '') ? value : todayIso().slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  return { month, from: `${month}-01`, to: new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) };
}

/** GET /quality/summary/?branch&month — chiziq: ochiq, tuzatilgan, tuzatib bo'lmaydi, navbat, filiallar */
qualityRouter.get('/summary/', async (req, res) => {
  const org = req.user.organizationId;
  const branch = branchParam(req.query.branch);
  const range = monthRange(req.query.month);
  const [counts, mine, byBranch, settings, subjects] = await Promise.all([
    qualityCounts(org, { branch, from: range.from, to: range.to }),
    queryOne(
      `SELECT count(*)::int AS n FROM quality_findings
        WHERE organization_id = $1 AND status = 'open' AND subject_key = $2`,
      [org, `u.${req.user.id}`],
    ),
    query(
      `SELECT f.branch_id, b.name, count(*)::int AS open FROM quality_findings f
         LEFT JOIN branches b ON b.id = f.branch_id
        WHERE f.organization_id = $1 AND f.status = 'open' GROUP BY f.branch_id, b.name ORDER BY b.name`,
      [org],
    ),
    loadQualitySettings(org),
    query(
      `SELECT subject_key AS key, max(subject_name) AS name, max(subject_role) AS role, count(*)::int AS n
         FROM quality_findings WHERE organization_id = $1 AND subject_key IS NOT NULL
          AND status IN ('queued', 'open') GROUP BY subject_key ORDER BY name`,
      [org],
    ),
  ]);
  res.json({
    data: {
      month: range.month,
      ...counts,
      mine: mine.n,
      by_branch: byBranch.map((row) => ({
        branch_id: row.branch_id,
        name: row.name,
        open: row.open,
      })),
      last_run_at: settings.last_run_at,
      subjects,
    },
  });
});

const STATUS_OF_TAB = {
  open: ['open'],
  fixed: ['fixed'],
  unfixable: ['unfixable'],
  queue: ['queued'],
};

/** GET /quality/findings/?tab&category&severity&search&branch&mine&month */
qualityRouter.get('/findings/', async (req, res) => {
  const org = req.user.organizationId;
  const tab = STATUS_OF_TAB[req.query.tab] ? req.query.tab : 'open';
  const range = monthRange(req.query.month);
  const params = [org, STATUS_OF_TAB[tab]];
  const where = ['f.organization_id = $1', 'f.status = ANY($2::text[])'];
  // Tuzatilgan / tuzatib bo'lmaydi — tanlangan oyda yopilganlari
  if (tab === 'fixed' || tab === 'unfixable') {
    params.push(range.from, range.to);
    where.push(`f.resolved_at::date BETWEEN $${params.length - 1} AND $${params.length}`);
  }
  const branch = branchParam(req.query.branch);
  if (branch) {
    params.push(branch);
    where.push(`f.branch_id = $${params.length}`);
  }
  if (req.query.category) {
    params.push(String(req.query.category));
    where.push(`f.category = $${params.length}`);
  }
  if (req.query.severity) {
    params.push(String(req.query.severity));
    where.push(`f.severity = $${params.length}`);
  }
  if (req.query.subject) {
    params.push(String(req.query.subject));
    where.push(`f.subject_key = $${params.length}`);
  }
  if (req.query.mine === 'true') {
    params.push(`u.${req.user.id}`);
    where.push(`f.subject_key = $${params.length}`);
  }
  const search = String(req.query.search ?? '').trim();
  if (search) {
    params.push(`%${search}%`);
    where.push(
      `(f.entity_label ILIKE $${params.length} OR f.subject_name ILIKE $${params.length}
        OR f.evidence::text ILIKE $${params.length} OR f.note ILIKE $${params.length})`,
    );
  }
  const rows = await query(
    `SELECT f.*, b.name AS branch_name,
            NULLIF(trim(ru.first_name || ' ' || ru.last_name), '') AS resolved_by_name,
            NULLIF(trim(au.first_name || ' ' || au.last_name), '') AS approved_by_name
       FROM quality_findings f
       LEFT JOIN branches b ON b.id = f.branch_id
       LEFT JOIN users ru ON ru.id = f.resolved_by
       LEFT JOIN users au ON au.id = f.approved_by
      WHERE ${where.join(' AND ')}
      ORDER BY f.rule_key, CASE f.severity WHEN 'danger' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
               f.occurred_at DESC NULLS LAST
      LIMIT 500`,
    params,
  );
  res.json({
    data: {
      tab,
      count: rows.length,
      results: rows.map((row) => ({
        id: row.id,
        rule_key: row.rule_key,
        category: row.category,
        severity: row.severity,
        status: row.status,
        subject: row.subject_key
          ? { key: row.subject_key, name: row.subject_name, role: row.subject_role }
          : null,
        occurred_at: row.occurred_at,
        warned: row.warned,
        branch: row.branch_name,
        entity: { key: row.entity_key, label: row.entity_label, link: row.entity_link },
        evidence: row.evidence,
        fixable: row.fixable,
        first_seen: row.first_seen,
        last_seen: row.last_seen,
        carried:
          row.status === 'open' && new Date(row.first_seen).toISOString().slice(0, 10) < range.from,
        resolved_at: row.resolved_at,
        resolved_kind: row.resolved_kind,
        resolved_by: row.resolved_by_name,
        approved_by: row.approved_by_name,
        note: row.note,
      })),
    },
  });
});

const ACTIONS = {
  approve: { from: ['queued'], to: 'open' },
  warn: { from: ['queued', 'open'], to: 'unfixable', warn: true },
  dismiss: { from: ['queued', 'open'], to: 'dismissed', note: true },
  ack: { from: ['open'], to: 'unfixable' },
  fixed: { from: ['open'], to: 'fixed' },
  reopen: { from: ['fixed', 'unfixable', 'dismissed'], to: 'open' },
};

/** POST /quality/findings/:id/:action/ { note } */
qualityRouter.post('/findings/:id/:action/', async (req, res) => {
  const action = ACTIONS[req.params.action];
  if (!action || !isUuid(req.params.id)) throw notFound();
  const { note } = z.object({ note: z.string().trim().max(500).default('') }).parse(req.body ?? {});
  if (action.note && !note)
    throw badRequest('note_required', { message: pick(req.lang, MSG.noteRequired) });
  const row = await queryOne(
    `UPDATE quality_findings SET status = $3,
       note = CASE WHEN $4 = '' THEN note ELSE $4 END,
       warned = warned OR $7,
       approved_by = CASE WHEN status = 'queued' AND $3 IN ('open', 'unfixable') THEN $5 ELSE approved_by END,
       resolved_at = CASE WHEN $3 IN ('fixed', 'unfixable', 'dismissed') THEN now() ELSE NULL END,
       resolved_kind = CASE WHEN $3 IN ('fixed', 'unfixable', 'dismissed') THEN 'admin' ELSE NULL END,
       resolved_by = CASE WHEN $3 IN ('fixed', 'unfixable', 'dismissed') THEN $5 ELSE NULL END
     WHERE id = $1 AND organization_id = $2 AND status = ANY($6::text[]) RETURNING id`,
    [
      req.params.id,
      req.user.organizationId,
      action.to,
      note,
      req.user.id,
      action.from,
      Boolean(action.warn),
    ],
  );
  if (!row) throw badRequest('wrong_state', { message: pick(req.lang, MSG.wrongState) });
  res.json({ message: pick(req.lang, MSG.saved) });
});

/** POST /quality/findings/bulk-approve/ { ids? , rule_key? } — navbatdagilarni birdan tasdiqlash */
qualityRouter.post('/findings/bulk-approve/', async (req, res) => {
  const body = z
    .object({ ids: z.array(z.string().uuid()).optional(), rule_key: z.string().optional() })
    .parse(req.body ?? {});
  const rows = await query(
    `UPDATE quality_findings SET status = 'open', approved_by = $2
      WHERE organization_id = $1 AND status = 'queued'
        AND ($3::uuid[] IS NULL OR id = ANY($3)) AND ($4::text IS NULL OR rule_key = $4)
      RETURNING id`,
    [req.user.organizationId, req.user.id, body.ids ?? null, body.rule_key ?? null],
  );
  res.json({ data: { approved: rows.length }, message: pick(req.lang, MSG.saved) });
});

/** POST /quality/run/ — hamma qoidani hozir yuritadi */
qualityRouter.post('/run/', async (req, res) => {
  res.json({ data: await runQuality(req.user.organizationId) });
});

/** GET /quality/settings/ — qoidalar (yoqilgan, daraja, rejim, chegaralar) va tasdiqlash tartibi */
qualityRouter.get('/settings/', async (req, res) => {
  const settings = await loadQualitySettings(req.user.organizationId);
  res.json({
    data: {
      self_approve: settings.self_approve,
      notify_important: settings.notify_important,
      last_run_at: settings.last_run_at,
      rules: RULES.map((rule) => {
        const config = ruleConfig(settings, rule);
        return {
          key: rule.key,
          category: rule.category,
          default_severity: rule.severity,
          severity: config.severity,
          enabled: config.enabled,
          mode: config.mode,
          fixable: rule.fixable,
          needs: rule.needs ?? null,
          changed: config.changed,
          params: rule.params.map((param) => ({ ...param, value: config.values[param.key] })),
        };
      }),
    },
  });
});

const ruleSchema = z.object({
  enabled: z.boolean().optional(),
  severity: z.enum(['danger', 'warning', 'info']).optional(),
  mode: z.enum(['manual', 'semi', 'auto']).optional(),
  params: z.record(z.string(), z.coerce.number().min(0).max(100000)).optional(),
});

const settingsSchema = z.object({
  self_approve: z.boolean().optional(),
  notify_important: z.boolean().optional(),
  rules: z.record(z.string(), ruleSchema).optional(),
});

/** Qoida sozlamasini birlashtiradi (faqat ma'lum qoida va parametrlar) */
function mergeRules(current, patch) {
  const next = { ...current };
  for (const [key, value] of Object.entries(patch ?? {})) {
    const rule = RULES.find((r) => r.key === key);
    if (!rule) continue;
    const known = new Set(rule.params.map((p) => p.key));
    const params = Object.fromEntries(
      Object.entries(value.params ?? {}).filter(([k]) => known.has(k)),
    );
    next[key] = {
      ...next[key],
      ...(value.enabled !== undefined && { enabled: value.enabled }),
      ...(value.severity && { severity: value.severity }),
      ...(value.mode && { mode: value.mode }),
      ...(Object.keys(params).length && { params: { ...next[key]?.params, ...params } }),
    };
  }
  return next;
}

qualityRouter.put('/settings/', async (req, res) => {
  const body = settingsSchema.parse(req.body);
  const settings = await loadQualitySettings(req.user.organizationId);
  await query(
    `UPDATE quality_settings SET self_approve = $2, notify_important = $3, rules = $4, updated_at = now()
      WHERE organization_id = $1`,
    [
      req.user.organizationId,
      body.self_approve ?? settings.self_approve,
      body.notify_important ?? settings.notify_important,
      JSON.stringify(mergeRules(settings.rules ?? {}, body.rules)),
    ],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});
