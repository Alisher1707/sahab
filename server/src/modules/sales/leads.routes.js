/**
 * Sotuv → lidlar (prod `/sales/leads/...`): yaratish (dublikat ogohlantirishi bilan), tahrirlash,
 * bosqichga ko'chirish (yo'qotishda sabab majburiy), o'chirish, izohlar, vazifalar, lid tarixi,
 * teglar va manbalar ro'yxati, mas'ullar.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid, onlySent } from '#src/utils/request.js';

import { leadCards } from './leadCards.js';
import { logSetting } from './settingsLog.js';

export const leadsRouter = Router();
leadsRouter.use(requireAuth);

const USER_NAME = `NULLIF(trim(u.first_name || ' ' || u.last_name), '')`;
const HEX = /^#[0-9a-fA-F]{6}$/;
const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  created: { uz: 'Lid qo‘shildi', ru: 'Лид добавлен', en: 'Lead added' },
  deleted: { uz: "O'chirildi", ru: 'Удалено', en: 'Deleted' },
  reasonRequired: {
    uz: "Yo'qotish sababini yozing",
    ru: 'Укажите причину потери',
    en: 'Enter the reason the lead was lost',
  },
  wrongPipeline: {
    uz: 'Bosqich boshqa varonkaga tegishli',
    ru: 'Этап относится к другой воронке',
    en: 'The stage belongs to another pipeline',
  },
};

/* ---------- Yordamchilar ---------- */

async function loadLead(req, id = req.params.id) {
  if (!isUuid(id)) throw notFound();
  const row = await queryOne(
    `SELECT * FROM leads WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
    [id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

async function stageOf(req, id) {
  const row = await queryOne(
    `SELECT * FROM lead_stages WHERE id = $1 AND organization_id = $2 AND pipeline_id IS NOT NULL`,
    [id, req.user.organizationId],
  );
  if (!row) throw badRequest();
  return row;
}

async function sectionOf(stageId, id) {
  if (!id) return null;
  const row = await queryOne(`SELECT id FROM stage_sections WHERE id = $1 AND stage_id = $2`, [
    id,
    stageId,
  ]);
  if (!row) throw badRequest();
  return row.id;
}

const event = (client, leadId, kind, data, userId) =>
  (client ?? { query }).query(
    `INSERT INTO lead_events (lead_id, kind, data, user_id) VALUES ($1, $2, $3, $4)`,
    [leadId, kind, JSON.stringify(data ?? {}), userId],
  );

const phoneDigits = (value) =>
  String(value ?? '')
    .replace(/\D/g, '')
    .slice(-9);

/* ---------- Ro'yxatlar ---------- */

/** GET /sales/leads/responsible-options/ — mas'ul tanlash uchun xodimlar */
leadsRouter.get('/leads/responsible-options/', async (req, res) => {
  const rows = await query(
    `SELECT u.id, ${USER_NAME} AS name, u.phone_number FROM users u
      WHERE u.organization_id = $1 AND u.is_active ORDER BY u.first_name, u.last_name`,
    [req.user.organizationId],
  );
  res.json({ data: rows.map((row) => ({ id: row.id, name: row.name || row.phone_number })) });
});

/** GET /sales/leads/search/?q — telefon yoki ism bo'yicha */
leadsRouter.get('/leads/search/', async (req, res) => {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) {
    res.json({ data: [] });
    return;
  }
  const digits = phoneDigits(q);
  const rows = await query(
    `SELECT id FROM leads WHERE organization_id = $1 AND deleted_at IS NULL
        AND (full_name ILIKE $2 OR ($3 <> '' AND regexp_replace(phone_number, '\\D', '', 'g') LIKE '%' || $3 || '%'))
      ORDER BY created_at DESC LIMIT 20`,
    [req.user.organizationId, `%${q}%`, digits.length >= 4 ? digits : ''],
  );
  res.json({ data: await leadCards(rows.map((row) => row.id)) });
});

/** GET /sales/sources/ — lid manbalari (forma uchun) */
leadsRouter.get('/sources/', async (req, res) => {
  const rows = await query(
    `SELECT s.id, s.name, s.color, s.channel, s.is_active,
            (SELECT count(*) FROM leads l WHERE l.source_id = s.id AND l.deleted_at IS NULL)::int AS lead_count
       FROM lead_sources s WHERE s.organization_id = $1 ORDER BY s.sort, s.name`,
    [req.user.organizationId],
  );
  res.json({ data: rows });
});

const taxonomySchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(HEX).default('#64748b'),
  is_active: z.boolean().optional(),
});

leadsRouter.post('/sources/', async (req, res) => {
  const body = taxonomySchema.parse(req.body);
  const row = await queryOne(
    `INSERT INTO lead_sources (organization_id, name, color, channel, sort)
     VALUES ($1, $2, $3, 'other', (SELECT coalesce(max(sort), 0) + 1 FROM lead_sources WHERE organization_id = $1))
     RETURNING id, name, color, is_active`,
    [req.user.organizationId, body.name, body.color],
  );
  await logSetting(req, {
    entity: 'source',
    id: row.id,
    action: 'create',
    label: row.name,
    after: row,
  });
  res.status(201).json({ data: row, message: pick(req.lang, MSG.saved) });
});

leadsRouter.patch('/sources/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const before = await queryOne(
    `SELECT * FROM lead_sources WHERE id = $1 AND organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  const body = onlySent(taxonomySchema.partial().parse(req.body), req.body);
  const row = await queryOne(
    `UPDATE lead_sources SET name = coalesce($3, name), color = coalesce($4, color), is_active = coalesce($5, is_active)
      WHERE id = $1 AND organization_id = $2 RETURNING id, name, color, is_active`,
    [
      req.params.id,
      req.user.organizationId,
      body.name ?? null,
      body.color ?? null,
      body.is_active ?? null,
    ],
  );
  if (!row) throw notFound();
  await logSetting(req, {
    entity: 'source',
    id: row.id,
    action: 'update',
    label: row.name,
    before,
    after: row,
  });
  res.json({ data: row, message: pick(req.lang, MSG.saved) });
});

/** Manba o'chsa, lidlarda manba bo'sh qoladi (lidlar o'chmaydi) */
leadsRouter.delete('/sources/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `DELETE FROM lead_sources WHERE id = $1 AND organization_id = $2 RETURNING *`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  await logSetting(req, {
    entity: 'source',
    id: row.id,
    action: 'delete',
    label: row.name,
    before: row,
  });
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/** GET /sales/tags/ — lid teglari */
leadsRouter.get('/tags/', async (req, res) => {
  const rows = await query(
    `SELECT t.id, t.name, t.color, t.is_active,
            (SELECT count(*) FROM lead_tag_links tl WHERE tl.tag_id = t.id)::int AS lead_count
       FROM sales_tags t WHERE t.organization_id = $1 ORDER BY t.name`,
    [req.user.organizationId],
  );
  res.json({ data: rows });
});

leadsRouter.post('/tags/', async (req, res) => {
  const body = taxonomySchema.parse(req.body);
  const row = await queryOne(
    `INSERT INTO sales_tags (organization_id, name, color) VALUES ($1, $2, $3) RETURNING id, name, color, is_active`,
    [req.user.organizationId, body.name, body.color],
  );
  await logSetting(req, {
    entity: 'tag',
    id: row.id,
    action: 'create',
    label: row.name,
    after: row,
  });
  res.status(201).json({ data: row, message: pick(req.lang, MSG.saved) });
});

leadsRouter.patch('/tags/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const before = await queryOne(`SELECT * FROM sales_tags WHERE id = $1 AND organization_id = $2`, [
    req.params.id,
    req.user.organizationId,
  ]);
  const body = onlySent(taxonomySchema.partial().parse(req.body), req.body);
  const row = await queryOne(
    `UPDATE sales_tags SET name = coalesce($3, name), color = coalesce($4, color), is_active = coalesce($5, is_active)
      WHERE id = $1 AND organization_id = $2 RETURNING id, name, color, is_active`,
    [
      req.params.id,
      req.user.organizationId,
      body.name ?? null,
      body.color ?? null,
      body.is_active ?? null,
    ],
  );
  if (!row) throw notFound();
  await logSetting(req, {
    entity: 'tag',
    id: row.id,
    action: 'update',
    label: row.name,
    before,
    after: row,
  });
  res.json({ data: row, message: pick(req.lang, MSG.saved) });
});

leadsRouter.delete('/tags/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `DELETE FROM sales_tags WHERE id = $1 AND organization_id = $2 RETURNING *`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  await logSetting(req, {
    entity: 'tag',
    id: row.id,
    action: 'delete',
    label: row.name,
    before: row,
  });
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/* ---------- Lid ---------- */

const optionalUuid = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().uuid().nullish(),
);
const leadSchema = z.object({
  full_name: z.string().trim().min(1).max(120),
  phone_number: z.string().trim().max(32).nullish(),
  pipeline: z.string().uuid(),
  stage: z.string().uuid(),
  section: optionalUuid,
  source: optionalUuid,
  course: optionalUuid,
  branch: optionalUuid,
  responsible: optionalUuid,
  budget: z.number().int().min(0).max(1e12).nullish(),
  comment: z.string().trim().max(2000).optional(),
  tags: z.array(z.string().uuid()).max(20).optional(),
});

async function setTags(client, leadId, org, tags) {
  await client.query(`DELETE FROM lead_tag_links WHERE lead_id = $1`, [leadId]);
  if (!tags?.length) return;
  await client.query(
    `INSERT INTO lead_tag_links (lead_id, tag_id)
     SELECT $1, id FROM sales_tags WHERE organization_id = $2 AND id = ANY($3::uuid[])`,
    [leadId, org, tags],
  );
}

/** POST /sales/leads/ — yangi lid; shu telefondagi boshqa lidlar `duplicates`da qaytadi */
leadsRouter.post('/leads/', async (req, res) => {
  const org = req.user.organizationId;
  const body = leadSchema.parse(req.body);
  const stage = await stageOf(req, body.stage);
  if (stage.pipeline_id !== body.pipeline) {
    throw badRequest('wrong_pipeline', { message: pick(req.lang, MSG.wrongPipeline) });
  }
  const section = await sectionOf(stage.id, body.section);
  const id = await transaction(async (client) => {
    const {
      rows: [lead],
    } = await client.query(
      `INSERT INTO leads (organization_id, full_name, phone_number, pipeline_id, stage_id, section_id, status,
         source_id, course_id, branch_id, responsible_id, budget, comment, channel, attribution_kind, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'other', 'manual', $14) RETURNING id`,
      [
        org,
        body.full_name,
        body.phone_number || null,
        stage.pipeline_id,
        stage.id,
        section,
        stage.kind,
        body.source ?? null,
        body.course ?? null,
        body.branch ?? null,
        body.responsible ?? req.user.id,
        body.budget ?? null,
        body.comment ?? '',
        req.user.id,
      ],
    );
    await setTags(client, lead.id, org, body.tags);
    await event(client, lead.id, 'created', { stage: stage.name }, req.user.id);
    return lead.id;
  });
  const digits = phoneDigits(body.phone_number);
  const duplicates =
    digits.length >= 9
      ? await query(
          `SELECT l.id, l.full_name, p.name AS pipeline_name, l.pipeline_id FROM leads l
           LEFT JOIN pipelines p ON p.id = l.pipeline_id
          WHERE l.organization_id = $1 AND l.deleted_at IS NULL AND l.id <> $2
            AND right(regexp_replace(l.phone_number, '\\D', '', 'g'), 9) = $3 LIMIT 5`,
          [org, id, digits],
        )
      : [];
  res
    .status(201)
    .json({ data: (await leadCards([id]))[0], duplicates, message: pick(req.lang, MSG.created) });
});

/** GET /sales/leads/:id/ — lid sahifasi */
leadsRouter.get('/leads/:id/', async (req, res) => {
  const lead = await loadLead(req);
  const [card] = await leadCards([lead.id]);
  const [pipeline, stages, sections, extra] = await Promise.all([
    queryOne(`SELECT id, name, color FROM pipelines WHERE id = $1`, [lead.pipeline_id]),
    query(
      `SELECT id, name, color, kind, sort FROM lead_stages WHERE pipeline_id = $1 ORDER BY sort`,
      [lead.pipeline_id],
    ),
    query(
      `SELECT sc.id, sc.name, sc.stage_id FROM stage_sections sc JOIN lead_stages s ON s.id = sc.stage_id
        WHERE s.pipeline_id = $1 ORDER BY sc.sort`,
      [lead.pipeline_id],
    ),
    queryOne(
      `SELECT b.name AS branch_name, ${USER_NAME} AS created_by_name, cp.name AS campaign_name,
              tl.name AS link_name, tl.code AS link_code, st.full_name AS student_name
         FROM leads l
         LEFT JOIN branches b ON b.id = l.branch_id
         LEFT JOIN users u ON u.id = l.created_by
         LEFT JOIN ad_campaigns cp ON cp.id = l.campaign_id
         LEFT JOIN tracked_links tl ON tl.id = l.link_id
         LEFT JOIN students st ON st.id = l.student_id
        WHERE l.id = $1`,
      [lead.id],
    ),
  ]);
  const stage = stages.find((item) => item.id === lead.stage_id);
  res.json({
    data: {
      ...card,
      comment: lead.comment,
      branch: lead.branch_id ? { id: lead.branch_id, name: extra.branch_name } : null,
      lost_reason: lead.lost_reason,
      trial_at: lead.trial_at,
      paid_at: lead.paid_at,
      paid_amount: lead.paid_amount === null ? null : Number(lead.paid_amount),
      region: lead.region,
      city: lead.city,
      utm: lead.utm,
      attribution: {
        channel: lead.channel,
        kind: lead.attribution_kind,
        campaign: extra.campaign_name,
        link: extra.link_name ?? extra.link_code,
      },
      student: lead.student_id ? { id: lead.student_id, name: extra.student_name } : null,
      created_by_name: extra.created_by_name,
      stage_entered_at: lead.moved_at,
      pipeline: pipeline ? { ...pipeline, stages, sections } : null,
      stage_info: stage ?? null,
    },
  });
});

const editSchema = leadSchema
  .omit({ pipeline: true, stage: true, section: true })
  .partial()
  .extend({
    city: z.string().trim().max(80).nullish(),
    region: z.string().trim().max(80).nullish(),
  });

const FIELD_COLUMNS = {
  full_name: 'full_name',
  phone_number: 'phone_number',
  source: 'source_id',
  course: 'course_id',
  branch: 'branch_id',
  responsible: 'responsible_id',
  budget: 'budget',
  comment: 'comment',
  city: 'city',
  region: 'region',
};

/** PATCH /sales/leads/:id/ — maydonlar; har o'zgarish tarixga yoziladi */
leadsRouter.patch('/leads/:id/', async (req, res) => {
  const lead = await loadLead(req);
  const body = editSchema.parse(req.body);
  await transaction(async (client) => {
    for (const [field, column] of Object.entries(FIELD_COLUMNS)) {
      if (!(field in body)) continue;
      const value = body[field] === '' ? null : body[field];
      const before = lead[column] === null ? null : lead[column];
      if (String(before ?? '') === String(value ?? '')) continue;
      await client.query(`UPDATE leads SET ${column} = $2, updated_at = now() WHERE id = $1`, [
        lead.id,
        value,
      ]);
      await event(
        client,
        lead.id,
        field === 'responsible' ? 'responsible_changed' : 'field_changed',
        { field, from: before, to: value },
        req.user.id,
      );
    }
    if (body.tags) await setTags(client, lead.id, req.user.organizationId, body.tags);
  });
  res.json({ data: (await leadCards([lead.id]))[0], message: pick(req.lang, MSG.saved) });
});

/** POST /sales/leads/:id/move/ { stage, section, reason } — bosqichga ko'chirish */
leadsRouter.post('/leads/:id/move/', async (req, res, next) => {
  // "/leads/bulk/move/" — pastdagi ommaviy marshrut
  if (!isUuid(req.params.id)) return next();
  const lead = await loadLead(req);
  const body = z
    .object({
      stage: z.string().uuid(),
      section: optionalUuid,
      reason: z.string().trim().max(500).optional(),
    })
    .parse(req.body);
  const stage = await stageOf(req, body.stage);
  const section = await sectionOf(stage.id, body.section);
  if (stage.kind === 'lost' && !body.reason && lead.status !== 'lost') {
    throw badRequest('reason_required', { message: pick(req.lang, MSG.reasonRequired) });
  }
  const from = await queryOne(`SELECT name FROM lead_stages WHERE id = $1`, [lead.stage_id]);
  await transaction(async (client) => {
    await client.query(
      `UPDATE leads SET stage_id = $2, section_id = $3, pipeline_id = $4, status = $5, moved_at = now(), updated_at = now(),
              lost_reason = CASE WHEN $5 = 'lost' THEN coalesce($6, lost_reason) ELSE lost_reason END
        WHERE id = $1`,
      [lead.id, stage.id, section, stage.pipeline_id, stage.kind, body.reason ?? null],
    );
    if (lead.stage_id !== stage.id) {
      await event(
        client,
        lead.id,
        'stage_changed',
        { from: from?.name ?? null, to: stage.name, kind: stage.kind, reason: body.reason ?? null },
        req.user.id,
      );
    }
  });
  res.json({ data: (await leadCards([lead.id]))[0] });
});

/** DELETE /sales/leads/:id/ — Sahabdan o'chadi (yumshoq) */
leadsRouter.delete('/leads/:id/', async (req, res) => {
  const lead = await loadLead(req);
  await query(`UPDATE leads SET deleted_at = now() WHERE id = $1`, [lead.id]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/* ---------- Tarix: izohlar, vazifalar, hodisalar ---------- */

/** GET /sales/leads/:id/activity/ — lenta (yangisi yuqorida) va ochiq vazifalar */
leadsRouter.get('/leads/:id/activity/', async (req, res) => {
  const lead = await loadLead(req);
  const [notes, tasks, events] = await Promise.all([
    query(
      `SELECT n.id, n.text, n.created_at, n.edited_at, n.author_id, ${USER_NAME} AS author_name
         FROM lead_notes n LEFT JOIN users u ON u.id = n.author_id WHERE n.lead_id = $1`,
      [lead.id],
    ),
    query(
      `SELECT t.id, t.text, t.due_at, t.done_at, t.result, t.created_at, t.responsible_id,
              ${USER_NAME} AS responsible_name
         FROM lead_tasks t LEFT JOIN users u ON u.id = t.responsible_id WHERE t.lead_id = $1
        ORDER BY t.due_at NULLS LAST, t.created_at`,
      [lead.id],
    ),
    query(
      `SELECT e.id, e.kind, e.data, e.created_at, ${USER_NAME} AS user_name
         FROM lead_events e LEFT JOIN users u ON u.id = e.user_id WHERE e.lead_id = $1`,
      [lead.id],
    ),
  ]);
  const feed = [
    ...notes.map((note) => ({ type: 'note', at: note.created_at, ...note })),
    ...tasks
      .filter((task) => task.done_at)
      .map((task) => ({ type: 'task', at: task.done_at, ...task })),
    ...events.map((item) => ({ type: 'event', at: item.created_at, ...item, id: `e${item.id}` })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));
  res.json({ data: { feed, open_tasks: tasks.filter((task) => !task.done_at) } });
});

const noteSchema = z.object({ text: z.string().trim().min(1).max(5000) });

leadsRouter.post('/leads/:id/notes/', async (req, res) => {
  const lead = await loadLead(req);
  const { text } = noteSchema.parse(req.body);
  const row = await queryOne(
    `INSERT INTO lead_notes (lead_id, text, author_id) VALUES ($1, $2, $3) RETURNING *`,
    [lead.id, text, req.user.id],
  );
  res.status(201).json({ data: row });
});

async function loadOwned(req, table) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `SELECT x.* FROM ${table} x JOIN leads l ON l.id = x.lead_id WHERE x.id = $1 AND l.organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

leadsRouter.patch('/notes/:id/', async (req, res) => {
  const note = await loadOwned(req, 'lead_notes');
  const { text } = noteSchema.parse(req.body);
  await query(`UPDATE lead_notes SET text = $2, edited_at = now() WHERE id = $1`, [note.id, text]);
  res.json({ message: pick(req.lang, MSG.saved) });
});

leadsRouter.delete('/notes/:id/', async (req, res) => {
  const note = await loadOwned(req, 'lead_notes');
  await query(`DELETE FROM lead_notes WHERE id = $1`, [note.id]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

const taskSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  due_at: z.string().datetime({ offset: true }).nullish(),
  responsible: optionalUuid,
});

leadsRouter.post('/leads/:id/tasks/', async (req, res) => {
  const lead = await loadLead(req);
  const body = taskSchema.parse(req.body);
  const row = await queryOne(
    `INSERT INTO lead_tasks (lead_id, text, due_at, responsible_id, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [
      lead.id,
      body.text,
      body.due_at ?? null,
      body.responsible ?? lead.responsible_id ?? req.user.id,
      req.user.id,
    ],
  );
  res.status(201).json({ data: row });
});

leadsRouter.patch('/tasks/:id/', async (req, res) => {
  const task = await loadOwned(req, 'lead_tasks');
  const body = taskSchema.partial().parse(req.body);
  await query(
    `UPDATE lead_tasks SET text = coalesce($2, text),
            due_at = CASE WHEN $3::boolean THEN $4::timestamptz ELSE due_at END,
            responsible_id = coalesce($5, responsible_id) WHERE id = $1`,
    [task.id, body.text ?? null, 'due_at' in body, body.due_at ?? null, body.responsible ?? null],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/** POST /sales/tasks/:id/complete/ { result, next: { text, due_at } } — yopish va keyingi qadam */
leadsRouter.post('/tasks/:id/complete/', async (req, res) => {
  const task = await loadOwned(req, 'lead_tasks');
  const body = z
    .object({ result: z.string().trim().max(2000).optional(), next: taskSchema.optional() })
    .parse(req.body ?? {});
  await transaction(async (client) => {
    await client.query(`UPDATE lead_tasks SET done_at = now(), result = $2 WHERE id = $1`, [
      task.id,
      body.result || null,
    ]);
    if (body.next) {
      await client.query(
        `INSERT INTO lead_tasks (lead_id, text, due_at, responsible_id, created_by) VALUES ($1, $2, $3, $4, $5)`,
        [
          task.lead_id,
          body.next.text,
          body.next.due_at ?? null,
          body.next.responsible ?? task.responsible_id,
          req.user.id,
        ],
      );
    }
  });
  res.json({ message: pick(req.lang, MSG.saved) });
});

leadsRouter.delete('/tasks/:id/', async (req, res) => {
  const task = await loadOwned(req, 'lead_tasks');
  await query(`DELETE FROM lead_tasks WHERE id = $1`, [task.id]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});

/* ---------- Nusxa va ommaviy amallar ---------- */

/** POST /sales/leads/:id/duplicate/ { stage } — shu mijoz uchun boshqa ustunda yangi lid */
leadsRouter.post('/leads/:id/duplicate/', async (req, res) => {
  const lead = await loadLead(req);
  const { stage: stageId } = z.object({ stage: z.string().uuid() }).parse(req.body);
  const stage = await stageOf(req, stageId);
  const id = await transaction(async (client) => {
    const {
      rows: [copy],
    } = await client.query(
      `INSERT INTO leads (organization_id, full_name, phone_number, pipeline_id, stage_id, status, source_id, course_id,
         branch_id, responsible_id, budget, comment, channel, attribution_kind, created_by)
       SELECT organization_id, full_name, phone_number, $2, $3, $4, source_id, course_id, branch_id, responsible_id,
              budget, comment, channel, attribution_kind, $5 FROM leads WHERE id = $1 RETURNING id`,
      [lead.id, stage.pipeline_id, stage.id, stage.kind, req.user.id],
    );
    await client.query(
      `INSERT INTO lead_tag_links (lead_id, tag_id) SELECT $2, tag_id FROM lead_tag_links WHERE lead_id = $1`,
      [lead.id, copy.id],
    );
    await event(
      client,
      copy.id,
      'created',
      { stage: stage.name, duplicate_of: lead.full_name },
      req.user.id,
    );
    return copy.id;
  });
  res.status(201).json({ data: (await leadCards([id]))[0], message: pick(req.lang, MSG.created) });
});

const bulkIds = z.array(z.string().uuid()).min(1).max(500);

/** Ommaviy amal uchun faqat shu markazdagi o'chirilmagan lidlar */
async function ownedLeads(req, ids) {
  return query(
    `SELECT id, stage_id, status, responsible_id FROM leads
      WHERE organization_id = $1 AND deleted_at IS NULL AND id = ANY($2::uuid[])`,
    [req.user.organizationId, ids],
  );
}

/** POST /sales/leads/bulk/move/ { ids, stage, reason } */
leadsRouter.post('/leads/bulk/move/', async (req, res) => {
  const body = z
    .object({
      ids: bulkIds,
      stage: z.string().uuid(),
      reason: z.string().trim().max(500).optional(),
    })
    .parse(req.body);
  const stage = await stageOf(req, body.stage);
  if (stage.kind === 'lost' && !body.reason) {
    throw badRequest('reason_required', { message: pick(req.lang, MSG.reasonRequired) });
  }
  const leads = await ownedLeads(req, body.ids);
  const moving = leads.filter((lead) => lead.stage_id !== stage.id);
  await transaction(async (client) => {
    for (const lead of moving) {
      await client.query(
        `UPDATE leads SET stage_id = $2, section_id = NULL, pipeline_id = $3, status = $4, moved_at = now(), updated_at = now(),
                lost_reason = CASE WHEN $4 = 'lost' THEN coalesce($5, lost_reason) ELSE lost_reason END
          WHERE id = $1`,
        [lead.id, stage.id, stage.pipeline_id, stage.kind, body.reason ?? null],
      );
      await event(
        client,
        lead.id,
        'stage_changed',
        { to: stage.name, kind: stage.kind, reason: body.reason ?? null, bulk: true },
        req.user.id,
      );
    }
  });
  res.json({
    data: { done: moving.length, skipped: { same_stage: leads.length - moving.length } },
  });
});

/** POST /sales/leads/bulk/assign/ { ids, responsible, cascade } */
leadsRouter.post('/leads/bulk/assign/', async (req, res) => {
  const body = z
    .object({
      ids: bulkIds,
      responsible: z.string().uuid().nullable(),
      cascade: z.boolean().optional(),
    })
    .parse(req.body);
  if (body.responsible) {
    const user = await queryOne(`SELECT 1 FROM users WHERE id = $1 AND organization_id = $2`, [
      body.responsible,
      req.user.organizationId,
    ]);
    if (!user) throw badRequest();
  }
  const leads = await ownedLeads(req, body.ids);
  const changing = leads.filter((lead) => lead.responsible_id !== body.responsible);
  await transaction(async (client) => {
    for (const lead of changing) {
      await client.query(`UPDATE leads SET responsible_id = $2, updated_at = now() WHERE id = $1`, [
        lead.id,
        body.responsible,
      ]);
      if (body.cascade) {
        await client.query(
          `UPDATE lead_tasks SET responsible_id = $2 WHERE lead_id = $1 AND done_at IS NULL`,
          [lead.id, body.responsible],
        );
      }
      await event(
        client,
        lead.id,
        'responsible_changed',
        { from: lead.responsible_id, to: body.responsible },
        req.user.id,
      );
    }
  });
  res.json({
    data: { done: changing.length, skipped: { unchanged: leads.length - changing.length } },
  });
});

/** POST /sales/leads/bulk/tags/ { ids, add, remove } */
leadsRouter.post('/leads/bulk/tags/', async (req, res) => {
  const body = z
    .object({
      ids: bulkIds,
      add: z.array(z.string().uuid()).default([]),
      remove: z.array(z.string().uuid()).default([]),
    })
    .parse(req.body);
  const leads = await ownedLeads(req, body.ids);
  const ids = leads.map((lead) => lead.id);
  await transaction(async (client) => {
    if (body.remove.length) {
      await client.query(
        `DELETE FROM lead_tag_links WHERE lead_id = ANY($1::uuid[]) AND tag_id = ANY($2::uuid[])`,
        [ids, body.remove],
      );
    }
    if (body.add.length) {
      await client.query(
        `INSERT INTO lead_tag_links (lead_id, tag_id)
         SELECT l, t.id FROM unnest($1::uuid[]) AS l, sales_tags t WHERE t.organization_id = $2 AND t.id = ANY($3::uuid[])
         ON CONFLICT DO NOTHING`,
        [ids, req.user.organizationId, body.add],
      );
    }
  });
  res.json({ data: { done: ids.length } });
});

/** POST /sales/leads/bulk/delete/ { ids } */
leadsRouter.post('/leads/bulk/delete/', async (req, res) => {
  const { ids } = z.object({ ids: bulkIds }).parse(req.body);
  const rows = await query(
    `UPDATE leads SET deleted_at = now() WHERE organization_id = $1 AND deleted_at IS NULL AND id = ANY($2::uuid[]) RETURNING id`,
    [req.user.organizationId, ids],
  );
  res.json({ data: { done: rows.length }, message: pick(req.lang, MSG.deleted) });
});
