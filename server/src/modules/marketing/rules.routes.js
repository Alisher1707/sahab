/**
 * Marketing → Hisobotlar → "Qoidalar va prognoz" (prod `/marketing/rules/...`):
 * oy oxirigacha lidlar prognozi va oylik reja, marketing qoidalari (lid narxi o'sishi, e'lon sotuvsiz
 * pul sarflashi, lidlar kamayishi, reklama chegarasi) va ularning ishlash jurnali.
 * Qoidalar har soatda tekshiriladi (`startRulesScheduler`).
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid, onlySent, todayIso } from '#src/utils/request.js';

import { PAID_CHANNELS } from './reports.routes.js';

export const rulesRouter = Router();
rulesRouter.use(requireAuth);

/** Qoida turlari: parametrlari (birligi va standart qiymati) va mumkin bo'lgan amallar */
const KINDS = {
  cpl_up: {
    label: { uz: 'Lid narxi oshdi', ru: 'Выросла цена лида', en: 'Cost per lead went up' },
    params: {
      days: ['days', 7],
      percent: ['percent', 30],
      threshold: ['money', 0],
      campaign: ['campaign', null],
    },
    actions: ['notify', 'pause_campaign'],
  },
  budget_out: {
    label: {
      uz: 'Reklama byudjeti tugayapti',
      ru: 'Заканчивается рекламный бюджет',
      en: 'Ad budget running out',
    },
    params: { percent: ['percent', 80] },
    actions: ['notify'],
  },
  viral_post: {
    label: { uz: 'Post tarqalib ketdi', ru: 'Пост стал вирусным', en: 'Post went viral' },
    params: { threshold: ['count', 5000] },
    actions: ['notify', 'suggest_post'],
  },
  ad_no_sale: {
    label: {
      uz: "E'lon sotuvsiz pul sarflayapti",
      ru: 'Объявление тратит без продаж',
      en: 'Ad spends without sales',
    },
    params: { days: ['days', 7] },
    actions: ['notify', 'pause_campaign'],
  },
  direct_unanswered: {
    label: { uz: 'Direct javobsiz qoldi', ru: 'Директ без ответа', en: 'Direct left unanswered' },
    params: { minutes: ['minutes', 15] },
    actions: ['notify'],
  },
  leads_drop: {
    label: {
      uz: 'Lidlar keskin kamaydi',
      ru: 'Резко упало число лидов',
      en: 'Leads dropped sharply',
    },
    params: { percent: ['percent', 40] },
    actions: ['notify'],
  },
  weekly_summary: {
    label: { uz: 'Haftalik xulosa', ru: 'Еженедельная сводка', en: 'Weekly summary' },
    params: {},
    actions: ['notify'],
  },
};
const CREATABLE = Object.keys(KINDS).filter((kind) => kind !== 'weekly_summary');

const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  deleted: { uz: "O'chirildi", ru: 'Удалено', en: 'Deleted' },
  preset: {
    uz: "Tayyor qoidani o'chirib bo'lmaydi — faqat o'chiq holatga qo'yiladi",
    ru: 'Готовое правило нельзя удалить — его можно только выключить',
    en: 'A preset rule cannot be deleted — only turned off',
  },
  ai: {
    uz: "Sun'iy intellekt provayderi sozlanmagan — qoidani formada tuzing",
    ru: 'Провайдер ИИ не настроен — создайте правило в форме',
    en: 'AI provider is not configured — create the rule with the form',
  },
};

const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ');

function serialize(row, lang, runs) {
  const kind = KINDS[row.kind];
  return {
    id: row.id,
    kind: row.kind,
    kind_label: kind ? pick(lang, kind.label) : row.kind,
    name: row.name,
    params: row.params,
    action: row.action,
    recipients: row.recipients,
    cooldown_hours: row.cooldown_hours,
    text: row.text,
    is_active: row.is_active,
    is_preset: row.is_preset,
    fired: runs?.n ?? 0,
    last_fired_at: runs?.last ?? null,
    created_at: row.created_at,
  };
}

async function listRules(org, lang) {
  const [rows, runs] = await Promise.all([
    query(
      `SELECT * FROM marketing_rules WHERE organization_id = $1 ORDER BY is_preset DESC, created_at`,
      [org],
    ),
    query(
      `SELECT r.rule_id, count(*)::int AS n, max(r.created_at) AS last FROM marketing_rule_runs r
         JOIN marketing_rules m ON m.id = r.rule_id WHERE m.organization_id = $1 GROUP BY 1`,
      [org],
    ),
  ]);
  return rows.map((row) =>
    serialize(
      row,
      lang,
      runs.find((item) => item.rule_id === row.id),
    ),
  );
}

const kindsOf = (lang) =>
  CREATABLE.map((key) => ({
    key,
    label: pick(lang, KINDS[key].label),
    params: Object.entries(KINDS[key].params).map(([name, [unit, value]]) => ({
      key: name,
      unit,
      default: value,
    })),
    actions: KINDS[key].actions,
  }));

rulesRouter.get('/rules/', async (req, res) => {
  const org = req.user.organizationId;
  const [items, staff, campaigns] = await Promise.all([
    listRules(org, req.lang),
    query(
      `SELECT id, NULLIF(trim(first_name || ' ' || last_name), '') AS name, phone_number FROM users
        WHERE organization_id = $1 AND is_active ORDER BY first_name`,
      [org],
    ),
    query(`SELECT id, name FROM ad_campaigns WHERE organization_id = $1 ORDER BY name`, [org]),
  ]);
  res.json({
    data: {
      items,
      kinds: kindsOf(req.lang),
      staff: staff.map((user) => ({ id: user.id, name: user.name || user.phone_number })),
      campaigns,
      can_manage: true,
    },
  });
});

/** Tayyor andozalar — tanlanganda forma shu qiymatlar bilan ochiladi */
rulesRouter.get('/rules/presets/', async (req, res) => {
  res.json({
    data: kindsOf(req.lang).map((kind) => ({
      kind: kind.key,
      name: kind.label,
      params: Object.fromEntries(kind.params.map((param) => [param.key, param.default])),
      action: 'notify',
      cooldown_hours: 24,
    })),
  });
});

const ruleSchema = z.object({
  kind: z.enum(CREATABLE),
  name: z.string().trim().min(1).max(120),
  params: z
    .record(z.string(), z.union([z.number().min(0).max(1e12), z.string().uuid(), z.null()]))
    .default({}),
  action: z.enum(['notify', 'pause_campaign', 'suggest_post']).default('notify'),
  recipients: z.array(z.string().uuid()).max(50).default([]),
  cooldown_hours: z.number().int().min(1).max(720).default(24),
  text: z.string().trim().max(500).default(''),
  is_active: z.boolean().default(true),
});

function cleanParams(kind, params) {
  return Object.fromEntries(
    Object.entries(KINDS[kind].params).map(([key, [, fallback]]) => [key, params[key] ?? fallback]),
  );
}

rulesRouter.post('/rules/', async (req, res) => {
  const body = ruleSchema.parse(req.body);
  if (!KINDS[body.kind].actions.includes(body.action)) throw badRequest();
  const row = await queryOne(
    `INSERT INTO marketing_rules (organization_id, kind, name, params, action, recipients, cooldown_hours, text, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
    [
      req.user.organizationId,
      body.kind,
      body.name,
      JSON.stringify(cleanParams(body.kind, body.params)),
      body.action,
      body.recipients,
      body.cooldown_hours,
      body.text,
      body.is_active,
      req.user.id,
    ],
  );
  res.status(201).json({ data: serialize(row, req.lang), message: pick(req.lang, MSG.saved) });
});

rulesRouter.patch('/rules/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const current = await queryOne(
    `SELECT * FROM marketing_rules WHERE id = $1 AND organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!current) throw notFound();
  const body = onlySent(ruleSchema.partial().omit({ kind: true }).parse(req.body), req.body);
  if (body.action && !KINDS[current.kind]?.actions.includes(body.action)) throw badRequest();
  const next = {
    name: body.name ?? current.name,
    params: JSON.stringify(body.params ? cleanParams(current.kind, body.params) : current.params),
    action: body.action ?? current.action,
    recipients: body.recipients ?? current.recipients,
    cooldown_hours: body.cooldown_hours ?? current.cooldown_hours,
    text: body.text ?? current.text,
    is_active: body.is_active ?? current.is_active,
  };
  const row = await queryOne(
    `UPDATE marketing_rules SET name = $2, params = $3, action = $4, recipients = $5, cooldown_hours = $6,
            text = $7, is_active = $8, updated_at = now() WHERE id = $1 RETURNING *`,
    [current.id, ...Object.values(next)],
  );
  res.json({ data: serialize(row, req.lang), message: pick(req.lang, MSG.saved) });
});

rulesRouter.delete('/rules/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `SELECT is_preset FROM marketing_rules WHERE id = $1 AND organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  if (row.is_preset) throw badRequest('rule_preset', { message: pick(req.lang, MSG.preset) });
  await query(`DELETE FROM marketing_rules WHERE id = $1`, [req.params.id]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

rulesRouter.get('/rules/:id/runs/', async (req, res, next) => {
  if (!isUuid(req.params.id)) return next();
  const rows = await query(
    `SELECT r.id, r.message, r.created_at FROM marketing_rule_runs r
       JOIN marketing_rules m ON m.id = r.rule_id
      WHERE r.rule_id = $1 AND m.organization_id = $2 ORDER BY r.created_at DESC LIMIT 100`,
    [req.params.id, req.user.organizationId],
  );
  return res.json({ data: { items: rows } });
});

rulesRouter.post('/rules/ai/', async (req) => {
  throw badRequest('ai_not_configured', { message: pick(req.lang, MSG.ai) });
});

/* ---------- Prognoz ---------- */

async function forecastOf(org) {
  const today = todayIso();
  const monthStart = `${today.slice(0, 7)}-01`;
  const now = new Date();
  const daysTotal = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysPassed = now.getDate();
  const [settings, leads, paidRow, spendRow, manualRow] = await Promise.all([
    queryOne(`SELECT settings FROM marketing_settings WHERE organization_id = $1`, [org]),
    queryOne(
      `SELECT count(*)::int AS n, count(*) FILTER (WHERE channel = ANY($3))::int AS paid_channel
         FROM leads WHERE organization_id = $1 AND deleted_at IS NULL AND created_at::date >= $2`,
      [org, monthStart, PAID_CHANNELS],
    ),
    queryOne(
      `SELECT count(*)::int AS n FROM leads WHERE organization_id = $1 AND deleted_at IS NULL
          AND paid_at::date >= $2`,
      [org, monthStart],
    ),
    query(
      `SELECT a.currency, sum(i.spend)::float AS spend FROM ad_insights i
         JOIN ad_campaigns c ON c.id = i.campaign_id JOIN ad_accounts a ON a.id = c.ad_account_id
        WHERE c.organization_id = $1 AND a.is_active AND i.date >= $2 GROUP BY 1`,
      [org, monthStart],
    ),
    queryOne(
      `SELECT coalesce(sum(amount * (least(date_to, $3::date) - greatest(date_from, $2::date) + 1)::numeric
                / (date_to - date_from + 1)), 0)::float AS spend
         FROM manual_spend WHERE organization_id = $1 AND date_from <= $3 AND date_to >= $2`,
      [org, monthStart, today],
    ),
  ]);
  const rates = { UZS: 1, ...settings?.settings?.currency_rates };
  const spend =
    spendRow.reduce(
      (sum, row) => sum + (rates[row.currency] ? row.spend * rates[row.currency] : 0),
      0,
    ) + manualRow.spend;
  const plan = settings?.settings?.monthly_lead_plan ?? null;
  const daily = daysPassed > 0 ? leads.n / daysPassed : 0;
  const forecast = Math.round(leads.n + daily * (daysTotal - daysPassed));
  return {
    monthly_lead_plan: plan,
    so_far: leads.n,
    daily: Math.round(daily * 10) / 10,
    days_left: daysTotal - daysPassed,
    forecast,
    plan_pct: plan ? Math.round((forecast / plan) * 100) : null,
    budgets: [],
    spend: Math.round(spend),
    paid: paidRow.n,
    cps: paidRow.n > 0 && spend > 0 ? Math.round(spend / paidRow.n) : null,
    paid_cpl: leads.paid_channel > 0 && spend > 0 ? Math.round(spend / leads.paid_channel) : null,
  };
}

rulesRouter.get('/rules/forecast/', async (req, res) => {
  res.json({ data: await forecastOf(req.user.organizationId) });
});

rulesRouter.put('/rules/forecast/', async (req, res) => {
  const { monthly_lead_plan: plan } = z
    .object({ monthly_lead_plan: z.number().int().min(0).max(1_000_000).nullable() })
    .parse(req.body);
  const org = req.user.organizationId;
  await query(
    `INSERT INTO marketing_settings (organization_id, settings, updated_by, updated_at)
     VALUES ($1, jsonb_build_object('monthly_lead_plan', $2::int), $3, now())
     ON CONFLICT (organization_id) DO UPDATE
       SET settings = marketing_settings.settings || jsonb_build_object('monthly_lead_plan', $2::int),
           updated_by = $3, updated_at = now()`,
    [org, plan, req.user.id],
  );
  res.json({ data: await forecastOf(org), message: pick(req.lang, MSG.saved) });
});

/* ---------- Qoidalarni tekshirish ---------- */

const RUN_TEXT = {
  cpl_up: {
    uz: 'Lid narxi {cur} so‘m (oldingi {days} kunda {prev} so‘m, +{pct}%)',
    ru: 'Цена лида {cur} сум (за прошлые {days} дн. {prev} сум, +{pct}%)',
    en: 'Cost per lead {cur} UZS (previous {days} days {prev} UZS, +{pct}%)',
  },
  ad_no_sale: {
    uz: "«{name}» e'loni {days} kunda {spend} so‘m sarfladi, to‘lov yo‘q",
    ru: 'Объявление «{name}» потратило {spend} сум за {days} дн. без оплат',
    en: 'Ad “{name}” spent {spend} UZS in {days} days with no payments',
  },
  leads_drop: {
    uz: "Kecha {cur} ta lid — o'tgan hafta kunlik o'rtachasidan ({avg}) {pct}% kam",
    ru: 'Вчера {cur} лидов — на {pct}% меньше среднего за прошлую неделю ({avg})',
    en: 'Yesterday {cur} leads — {pct}% below last week daily average ({avg})',
  },
  budget_out: {
    uz: 'Bu oy reklama xarajati {spend} so‘m — oylik chegaraning {pct}%',
    ru: 'Расход на рекламу за месяц {spend} сум — {pct}% месячного лимита',
    en: 'Ad spend this month is {spend} UZS — {pct}% of the monthly cap',
  },
  paused: {
    uz: '{text} · kampaniya to‘xtatildi',
    ru: '{text} · кампания остановлена',
    en: '{text} · campaign paused',
  },
};
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (match, key) => values[key] ?? match);

async function spendBetween(org, from, to, campaign) {
  const settings = await queryOne(
    `SELECT settings FROM marketing_settings WHERE organization_id = $1`,
    [org],
  );
  const rates = { UZS: 1, ...settings?.settings?.currency_rates };
  const rows = await query(
    `SELECT a.currency, sum(i.spend)::float AS spend FROM ad_insights i
       JOIN ad_campaigns c ON c.id = i.campaign_id JOIN ad_accounts a ON a.id = c.ad_account_id
      WHERE c.organization_id = $1 AND i.date BETWEEN $2 AND $3 AND ($4::uuid IS NULL OR c.id = $4)
      GROUP BY 1`,
    [org, from, to, campaign],
  );
  return rows.reduce(
    (sum, row) => sum + (rates[row.currency] ? row.spend * rates[row.currency] : 0),
    0,
  );
}

const shift = (days) => todayIso(new Date(Date.now() - days * 864e5));

/** Bitta qoida: ishlash kerak bo'lgan holatlar ro'yxati [{ subject, message, campaign? }] */
async function evaluate(rule) {
  const org = rule.organization_id;
  const p = rule.params ?? {};
  const lang = 'uz';
  if (rule.kind === 'cpl_up') {
    const days = Number(p.days) || 7;
    const leadsIn = async (from, to) =>
      (
        await queryOne(
          `SELECT count(*)::int AS n FROM leads WHERE organization_id = $1 AND deleted_at IS NULL
             AND created_at::date BETWEEN $2 AND $3 AND campaign_id IS NOT NULL
             AND ($4::uuid IS NULL OR campaign_id = $4)`,
          [org, from, to, p.campaign ?? null],
        )
      ).n;
    const curFrom = shift(days);
    const prevFrom = shift(days * 2);
    const prevTo = shift(days + 1);
    const [curSpend, prevSpend, curLeads, prevLeads] = await Promise.all([
      spendBetween(org, curFrom, todayIso(), p.campaign ?? null),
      spendBetween(org, prevFrom, prevTo, p.campaign ?? null),
      leadsIn(curFrom, todayIso()),
      leadsIn(prevFrom, prevTo),
    ]);
    if (!curLeads || !prevLeads) return [];
    const cur = curSpend / curLeads;
    const prev = prevSpend / prevLeads;
    const pct = prev > 0 ? ((cur - prev) / prev) * 100 : 0;
    const overThreshold = Number(p.threshold) > 0 && cur >= Number(p.threshold);
    if (pct < (Number(p.percent) || 30) && !overThreshold) return [];
    return [
      {
        subject: `${p.campaign ?? 'all'}:${todayIso()}`,
        campaign: p.campaign ?? null,
        message: fill(pick(lang, RUN_TEXT.cpl_up), {
          cur: fmt(cur),
          prev: fmt(prev),
          days,
          pct: Math.round(pct),
        }),
      },
    ];
  }
  if (rule.kind === 'ad_no_sale') {
    const days = Number(p.days) || 7;
    const rows = await query(
      `SELECT ad.id, ad.name, ad.campaign_id, a.currency, sum(i.spend)::float AS spend,
              (SELECT count(*) FROM leads l WHERE l.ad_id = ad.id AND l.paid_at::date >= $2)::int AS paid
         FROM ads ad JOIN ad_campaigns c ON c.id = ad.campaign_id JOIN ad_accounts a ON a.id = c.ad_account_id
         JOIN ad_insights i ON i.ad_id = ad.id AND i.date >= $2
        WHERE c.organization_id = $1 AND ad.status = 'ACTIVE'
        GROUP BY ad.id, ad.name, ad.campaign_id, a.currency`,
      [org, shift(days)],
    );
    return rows
      .filter((row) => row.spend > 0 && row.paid === 0)
      .map((row) => ({
        subject: `${row.id}:${todayIso()}`,
        campaign: row.campaign_id,
        message: fill(pick(lang, RUN_TEXT.ad_no_sale), {
          name: row.name,
          days,
          spend: fmt(row.spend),
        }),
      }));
  }
  if (rule.kind === 'leads_drop') {
    const row = await queryOne(
      `SELECT count(*) FILTER (WHERE created_at::date = $2)::int AS yesterday,
              count(*) FILTER (WHERE created_at::date BETWEEN $3 AND $4)::int AS week
         FROM leads WHERE organization_id = $1 AND deleted_at IS NULL`,
      [org, shift(1), shift(8), shift(2)],
    );
    const avg = row.week / 7;
    const pct = avg > 0 ? ((avg - row.yesterday) / avg) * 100 : 0;
    if (avg < 1 || pct < (Number(p.percent) || 40)) return [];
    return [
      {
        subject: shift(1),
        message: fill(pick(lang, RUN_TEXT.leads_drop), {
          cur: row.yesterday,
          avg: avg.toFixed(1),
          pct: Math.round(pct),
        }),
      },
    ];
  }
  if (rule.kind === 'budget_out') {
    const settings = await queryOne(
      `SELECT settings FROM marketing_settings WHERE organization_id = $1`,
      [org],
    );
    const cap = Number(settings?.settings?.ads_monthly_cap) || 0;
    if (!cap) return [];
    const spend = await spendBetween(org, `${todayIso().slice(0, 7)}-01`, todayIso(), null);
    const pct = (spend / cap) * 100;
    if (pct < (Number(p.percent) || 80)) return [];
    return [
      {
        subject: todayIso().slice(0, 7),
        message: fill(pick(lang, RUN_TEXT.budget_out), { spend: fmt(spend), pct: Math.round(pct) }),
      },
    ];
  }
  return [];
}

export async function runRules() {
  const rules = await query(
    `SELECT * FROM marketing_rules WHERE is_active AND kind <> 'weekly_summary'`,
  );
  for (const rule of rules) {
    const hits = await evaluate(rule);
    for (const hit of hits) {
      const recent = await queryOne(
        `SELECT 1 FROM marketing_rule_runs WHERE rule_id = $1 AND subject = $2
            AND created_at > now() - make_interval(hours => $3)`,
        [rule.id, hit.subject, rule.cooldown_hours],
      );
      if (recent) continue;
      let message = hit.message;
      if (rule.action === 'pause_campaign' && hit.campaign) {
        await query(
          `UPDATE ad_campaigns SET status = 'PAUSED', stopped_at = coalesce(stopped_at, now()) WHERE id = $1`,
          [hit.campaign],
        );
        message = fill(pick('uz', RUN_TEXT.paused), { text: message });
      }
      await query(
        `INSERT INTO marketing_rule_runs (rule_id, subject, message) VALUES ($1, $2, $3)`,
        [rule.id, hit.subject, message],
      );
    }
  }
}

export function startRulesScheduler() {
  const run = () => runRules().catch((error) => console.error('[rules]', error.message));
  run();
  return setInterval(run, 60 * 60 * 1000);
}
