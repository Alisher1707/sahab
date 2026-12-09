/**
 * Sotuv → varonkalar (prod `/sales/pipelines/`, `/sales/stages/`, `/sales/sections/`):
 * varonka → bosqichlar (doska ustunlari, turi: ochiq / yutuq / yo'qotish) → bo'limlar (ustun ichida),
 * doska (ustunlar bo'yicha lidlar, soni va byudjeti) va ustunni sahifalab yuklash.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { leadAccessors, loadPipelineLeads } from '#src/modules/filters/leadsSchema.js';
import { applyTree, isRuleEmpty, parseTree } from '#src/utils/filterTree.js';
import { isUuid, onlySent } from '#src/utils/request.js';

import { leadCards } from './leadCards.js';
import { logSetting } from './settingsLog.js';

export const pipelinesRouter = Router();
pipelinesRouter.use(requireAuth);

const PAGE = 20;
const HEX = /^#[0-9a-fA-F]{6}$/;
const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  deleted: { uz: "O'chirildi", ru: 'Удалено', en: 'Deleted' },
  pipelineHasLeads: {
    uz: "Varonkada lidlar bor — avval ularni boshqa varonkaga o'tkazing",
    ru: 'В воронке есть лиды — сначала перенесите их в другую воронку',
    en: 'The pipeline has leads — move them to another pipeline first',
  },
  stageHasLeads: {
    uz: "Bosqichda lidlar bor — avval ularni boshqa bosqichga o'tkazing",
    ru: 'На этапе есть лиды — сначала перенесите их на другой этап',
    en: 'The stage has leads — move them to another stage first',
  },
  lastStage: {
    uz: 'Varonkada kamida bitta ochiq bosqich qolishi kerak',
    ru: 'В воронке должен остаться хотя бы один открытый этап',
    en: 'A pipeline needs at least one open stage',
  },
  stageLocked: {
    uz: "Tizim ustunini o'chirib bo'lmaydi",
    ru: 'Системный этап нельзя удалить',
    en: 'A system stage cannot be deleted',
  },
  locked: {
    uz: "Tizim varonkasini o'chirib bo'lmaydi",
    ru: 'Системную воронку нельзя удалить',
    en: 'A system pipeline cannot be deleted',
  },
};

/* ---------- Yordamchilar ---------- */

async function loadPipeline(req, id = req.params.id) {
  if (!isUuid(id)) throw notFound();
  const row = await queryOne(`SELECT * FROM pipelines WHERE id = $1 AND organization_id = $2`, [
    id,
    req.user.organizationId,
  ]);
  if (!row) throw notFound();
  return row;
}

async function loadStage(req, id = req.params.id) {
  if (!isUuid(id)) throw notFound();
  const row = await queryOne(
    `SELECT s.* FROM lead_stages s WHERE s.id = $1 AND s.organization_id = $2 AND s.pipeline_id IS NOT NULL`,
    [id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

async function loadSection(req, id = req.params.id) {
  if (!isUuid(id)) throw notFound();
  const row = await queryOne(
    `SELECT sc.*, s.pipeline_id FROM stage_sections sc JOIN lead_stages s ON s.id = sc.stage_id
      WHERE sc.id = $1 AND s.organization_id = $2`,
    [id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

/** Ro'yxatdagi joyni `before_id` / `after_id` (qo'shnilar) bo'yicha qayta tartiblash */
async function reorder(table, scopeColumn, scopeValue, id, { before_id: before, after_id: after }) {
  const rows = await query(`SELECT id FROM ${table} WHERE ${scopeColumn} = $1 ORDER BY sort, id`, [
    scopeValue,
  ]);
  const ids = rows.map((row) => row.id).filter((item) => item !== id);
  let index = ids.length;
  if (before && ids.includes(before)) index = ids.indexOf(before) + 1;
  else if (after && ids.includes(after)) index = ids.indexOf(after);
  ids.splice(index, 0, id);
  await transaction(async (client) => {
    for (const [i, item] of ids.entries()) {
      await client.query(`UPDATE ${table} SET sort = $2 WHERE id = $1`, [item, i]);
    }
  });
}

const reorderSchema = z.object({
  before_id: z.string().uuid().nullish(),
  after_id: z.string().uuid().nullish(),
});

const serializeStage = (row) => ({
  id: row.id,
  pipeline: row.pipeline_id,
  name: row.name,
  color: row.color,
  kind: row.kind,
  sort: row.sort,
  system_key: row.system_key ?? null,
  is_locked: Boolean(row.is_locked),
});

/* ---------- Varonkalar ---------- */

pipelinesRouter.get('/pipelines/', async (req, res) => {
  const archived = req.query.is_archived === 'true';
  const rows = await query(
    `SELECT p.*, (SELECT count(*) FROM leads l WHERE l.pipeline_id = p.id AND l.deleted_at IS NULL)::int AS lead_count
       FROM pipelines p WHERE p.organization_id = $1 AND p.is_archived = $2 AND p.system_key IS NULL
      ORDER BY p.sort, p.created_at`,
    [req.user.organizationId, archived],
  );
  res.json({
    data: rows.map((row) => ({
      id: row.id,
      name: row.name,
      color: row.color,
      description: row.description,
      lead_count: row.lead_count,
      is_locked: row.is_locked,
      is_archived: row.is_archived,
      is_auto_filled: false,
    })),
  });
});

pipelinesRouter.get('/pipelines/:id/', async (req, res) => {
  const pipeline = await loadPipeline(req);
  const stages = await query(`SELECT * FROM lead_stages WHERE pipeline_id = $1 ORDER BY sort`, [
    pipeline.id,
  ]);
  const sections = await query(
    `SELECT sc.* FROM stage_sections sc JOIN lead_stages s ON s.id = sc.stage_id
      WHERE s.pipeline_id = $1 ORDER BY sc.sort, sc.created_at`,
    [pipeline.id],
  );
  res.json({
    data: {
      id: pipeline.id,
      name: pipeline.name,
      color: pipeline.color,
      description: pipeline.description,
      is_locked: pipeline.is_locked,
      stages: stages.map((stage) => ({
        ...serializeStage(stage),
        sections: sections
          .filter((section) => section.stage_id === stage.id)
          .map((section) => ({ id: section.id, name: section.name, sort: section.sort })),
      })),
    },
  });
});

const pipelineSchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: z.string().regex(HEX).default('#0068ff'),
  description: z.string().trim().max(500).default(''),
});

/** Yangi varonka standart bosqichlar bilan yaratiladi */
const DEFAULT_STAGES = [
  [{ uz: 'Yangi lid', ru: 'Новый лид', en: 'New lead' }, '#9ca3af', 'open'],
  [{ uz: "Bog'lanildi", ru: 'Связались', en: 'Contacted' }, '#3b82f6', 'open'],
  [{ uz: 'Sotildi', ru: 'Продано', en: 'Won' }, '#22c55e', 'won'],
  [{ uz: "Yo'qotildi", ru: 'Потерян', en: 'Lost' }, '#ef4444', 'lost'],
];

pipelinesRouter.post('/pipelines/', async (req, res) => {
  const body = pipelineSchema.parse(req.body);
  const org = req.user.organizationId;
  const id = await transaction(async (client) => {
    const {
      rows: [next],
    } = await client.query(
      `SELECT coalesce(max(sort), -1) + 1 AS sort FROM pipelines WHERE organization_id = $1`,
      [org],
    );
    const {
      rows: [pipeline],
    } = await client.query(
      `INSERT INTO pipelines (organization_id, name, color, description, sort, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [org, body.name, body.color, body.description, next.sort, req.user.id],
    );
    for (const [i, [name, color, kind]] of DEFAULT_STAGES.entries()) {
      await client.query(
        `INSERT INTO lead_stages (organization_id, pipeline_id, name, color, kind, sort) VALUES ($1, $2, $3, $4, $5, $6)`,
        [org, pipeline.id, pick(req.lang, name), color, kind, i],
      );
    }
    return pipeline.id;
  });
  const created = await queryOne(`SELECT * FROM pipelines WHERE id = $1`, [id]);
  await logSetting(req, {
    entity: 'pipeline',
    id,
    action: 'create',
    label: created.name,
    after: created,
    pipeline: id,
  });
  res.status(201).json({ data: { id }, message: pick(req.lang, MSG.saved) });
});

pipelinesRouter.patch('/pipelines/:id/', async (req, res) => {
  const pipeline = await loadPipeline(req);
  const body = onlySent(
    pipelineSchema.partial().extend({ is_archived: z.boolean().optional() }).parse(req.body),
    req.body,
  );
  await query(
    `UPDATE pipelines SET name = coalesce($2, name), color = coalesce($3, color),
            description = coalesce($4, description), is_archived = coalesce($5, is_archived) WHERE id = $1`,
    [
      pipeline.id,
      body.name ?? null,
      body.color ?? null,
      body.description ?? null,
      body.is_archived ?? null,
    ],
  );
  const after = await queryOne(`SELECT * FROM pipelines WHERE id = $1`, [pipeline.id]);
  await logSetting(req, {
    entity: 'pipeline',
    id: pipeline.id,
    action: 'update',
    label: after.name,
    before: pipeline,
    after,
    pipeline: pipeline.id,
  });
  res.json({ message: pick(req.lang, MSG.saved) });
});

pipelinesRouter.delete('/pipelines/:id/', async (req, res) => {
  const pipeline = await loadPipeline(req);
  if (pipeline.is_locked)
    throw badRequest('pipeline_locked', { message: pick(req.lang, MSG.locked) });
  const leads = await queryOne(
    `SELECT count(*)::int AS n FROM leads WHERE pipeline_id = $1 AND deleted_at IS NULL`,
    [pipeline.id],
  );
  if (leads.n > 0)
    throw badRequest('pipeline_has_leads', { message: pick(req.lang, MSG.pipelineHasLeads) });
  await query(`DELETE FROM pipelines WHERE id = $1`, [pipeline.id]);
  await logSetting(req, {
    entity: 'pipeline',
    id: pipeline.id,
    action: 'delete',
    label: pipeline.name,
    before: pipeline,
  });
  res.json({ message: pick(req.lang, MSG.deleted) });
});

pipelinesRouter.post('/pipelines/:id/reorder/', async (req, res) => {
  const pipeline = await loadPipeline(req);
  await reorder(
    'pipelines',
    'organization_id',
    req.user.organizationId,
    pipeline.id,
    reorderSchema.parse(req.body),
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- Doska ---------- */

const TASK_BUCKETS = ['overdue', 'today', 'tomorrow', 'future', 'none'];

/**
 * Lidning eng yaqin ochiq eslatmasi bo'yicha guruh (prod `task_due`):
 * overdue | today | tomorrow | future | none (ochiq eslatma yo'q yoki muddatsiz)
 */
const taskBucketExpr = `(SELECT CASE
    WHEN t.due_at IS NULL THEN 'none'
    WHEN t.due_at < now() THEN 'overdue'
    WHEN t.due_at::date = current_date THEN 'today'
    WHEN t.due_at::date = current_date + 1 THEN 'tomorrow'
    ELSE 'future' END
  FROM (SELECT min(lt.due_at) AS due_at FROM lead_tasks lt
         WHERE lt.lead_id = l.id AND lt.done_at IS NULL) t)`;

/** Doska filtri; `f` (universal filtr daraxti) bo'lsa — mos lidlar id'lari oldindan hisoblanadi */
async function boardFilter(req, pipelineId) {
  const tree = parseTree(req.query.f);
  const rules = tree.rules.filter((rule) => !isRuleEmpty(rule));
  let ids = null;
  if (rules.length && pipelineId) {
    const rows = await loadPipelineLeads(req.user.organizationId, { pipeline: pipelineId });
    ids = applyTree(rows, tree, leadAccessors).map((row) => row.id);
  }
  return {
    ids,
    taskDue: TASK_BUCKETS.includes(req.query.task_due) ? req.query.task_due : null,
    search: String(req.query.search ?? '').trim(),
    mine: req.query.only_mine === 'true' || req.query.only_mine === '1',
    tag: isUuid(req.query.tag) ? req.query.tag : null,
    chatState: req.query.chat_state === 'unread' ? 'unread' : null,
    userId: req.user.id,
  };
}

/** Ustun (yoki bo'lim) lidlari: oxirgi ko'chirilgan yuqorida, `cursor` — siljish */
async function columnLeads(stageId, sectionId, filter, cursor = 0) {
  const params = [stageId];
  const where = [`l.stage_id = $1`, `l.deleted_at IS NULL`];
  if (sectionId === null) where.push(`l.section_id IS NULL`);
  else if (sectionId) {
    params.push(sectionId);
    where.push(`l.section_id = $${params.length}`);
  }
  if (filter.search) {
    params.push(`%${filter.search}%`);
    where.push(
      `(l.full_name ILIKE $${params.length} OR l.phone_number ILIKE $${params.length}
        OR l.comment ILIKE $${params.length}
        OR EXISTS (SELECT 1 FROM lead_tag_links tl JOIN sales_tags st ON st.id = tl.tag_id
                    WHERE tl.lead_id = l.id AND st.name ILIKE $${params.length})
        OR EXISTS (SELECT 1 FROM lead_notes n WHERE n.lead_id = l.id AND n.text ILIKE $${params.length}))`,
    );
  }
  if (filter.ids) {
    params.push(filter.ids);
    where.push(`l.id = ANY($${params.length}::uuid[])`);
  }
  if (filter.chatState === 'unread') where.push(`l.chat_unread > 0`);
  if (filter.taskDue) {
    params.push(filter.taskDue);
    where.push(`${taskBucketExpr} = $${params.length}`);
  }
  if (filter.mine) {
    params.push(filter.userId);
    where.push(`l.responsible_id = $${params.length}`);
  }
  if (filter.tag) {
    params.push(filter.tag);
    where.push(
      `EXISTS (SELECT 1 FROM lead_tag_links t WHERE t.lead_id = l.id AND t.tag_id = $${params.length})`,
    );
  }
  const condition = where.join(' AND ');
  const [rows, stats] = await Promise.all([
    query(
      `SELECT l.id FROM leads l WHERE ${condition} ORDER BY l.moved_at DESC, l.created_at DESC
        LIMIT ${PAGE + 1} OFFSET ${Number(cursor) || 0}`,
      params,
    ),
    queryOne(
      `SELECT count(*)::int AS n, coalesce(sum(l.budget), 0)::bigint AS budget FROM leads l WHERE ${condition}`,
      params,
    ),
  ]);
  const ids = rows.slice(0, PAGE).map((row) => row.id);
  return {
    leads: await leadCards(ids),
    lead_count: stats.n,
    total_budget: Number(stats.budget),
    next_cursor: rows.length > PAGE ? String((Number(cursor) || 0) + PAGE) : null,
  };
}

/** GET /sales/pipelines/:id/board/?search&only_mine&tag */
pipelinesRouter.get('/pipelines/:id/board/', async (req, res) => {
  const pipeline = await loadPipeline(req);
  const filter = await boardFilter(req, pipeline.id);
  const [stages, sections] = await Promise.all([
    query(`SELECT * FROM lead_stages WHERE pipeline_id = $1 ORDER BY sort`, [pipeline.id]),
    query(
      `SELECT sc.* FROM stage_sections sc JOIN lead_stages s ON s.id = sc.stage_id
        WHERE s.pipeline_id = $1 ORDER BY sc.sort, sc.created_at`,
      [pipeline.id],
    ),
  ]);
  const columns = await Promise.all(
    stages.map(async (stage) => {
      const own = sections.filter((section) => section.stage_id === stage.id);
      const [base, parts, all] = await Promise.all([
        columnLeads(stage.id, own.length ? null : undefined, filter),
        Promise.all(
          own.map(async (section) => ({
            id: section.id,
            name: section.name,
            sort: section.sort,
            ...(await columnLeads(stage.id, section.id, filter)),
          })),
        ),
        own.length ? columnLeads(stage.id, undefined, filter) : null,
      ]);
      return {
        stage: serializeStage(stage),
        ...base,
        // Ustun jami — bo'limlar bilan birga
        lead_count: all ? all.lead_count : base.lead_count,
        total_budget: all ? all.total_budget : base.total_budget,
        sections: parts,
      };
    }),
  );
  const open = columns.filter((column) => column.stage.kind === 'open');
  // Eslatma chiplari: faol (ochiq ustundagi) lidlar soni — eslatma muddati bo'yicha
  const bucketRows = await query(
    `SELECT ${taskBucketExpr} AS bucket, count(*)::int AS n FROM leads l
       JOIN lead_stages s ON s.id = l.stage_id
      WHERE l.pipeline_id = $1 AND l.deleted_at IS NULL AND s.kind = 'open'
      GROUP BY 1`,
    [pipeline.id],
  );
  const taskBuckets = Object.fromEntries(TASK_BUCKETS.map((key) => [key, 0]));
  bucketRows.forEach((row) => {
    taskBuckets[row.bucket] = row.n;
  });
  res.json({
    data: {
      pipeline: {
        id: pipeline.id,
        name: pipeline.name,
        color: pipeline.color,
        is_locked: pipeline.is_locked,
      },
      columns,
      total: columns.reduce((sum, column) => sum + column.lead_count, 0),
      total_open: open.reduce((sum, column) => sum + column.lead_count, 0),
      total_budget: open.reduce((sum, column) => sum + column.total_budget, 0),
      task_buckets: taskBuckets,
    },
  });
});

/** GET /sales/stages/:id/leads/?section&cursor — ustunni davom ettirish */
pipelinesRouter.get('/stages/:id/leads/', async (req, res) => {
  const stage = await loadStage(req);
  const section =
    req.query.section === 'none' ? null : isUuid(req.query.section) ? req.query.section : undefined;
  res.json({
    data: await columnLeads(
      stage.id,
      section,
      await boardFilter(req, stage.pipeline_id),
      req.query.cursor,
    ),
  });
});

/* ---------- Bosqichlar ---------- */

const stageSchema = z.object({
  pipeline: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
  color: z.string().regex(HEX).default('#9ca3af'),
  kind: z.enum(['open', 'won', 'lost']).default('open'),
  after_id: z.string().uuid().nullish(),
});

pipelinesRouter.post('/stages/', async (req, res) => {
  const body = stageSchema.parse(req.body);
  const pipeline = await loadPipeline(req, body.pipeline);
  const row = await queryOne(
    `INSERT INTO lead_stages (organization_id, pipeline_id, name, color, kind, sort)
     VALUES ($1, $2, $3, $4, $5, (SELECT coalesce(max(sort), -1) + 1 FROM lead_stages WHERE pipeline_id = $2))
     RETURNING *`,
    [req.user.organizationId, pipeline.id, body.name, body.color, body.kind],
  );
  if (body.after_id) {
    // "Shu yerga bosqich qo'shish" — tanlangan ustundan keyin
    await reorder('lead_stages', 'pipeline_id', pipeline.id, row.id, { before_id: body.after_id });
  }
  await logSetting(req, {
    entity: 'stage',
    id: row.id,
    action: 'create',
    label: row.name,
    after: row,
    pipeline: pipeline.id,
  });
  res.status(201).json({ data: serializeStage(row), message: pick(req.lang, MSG.saved) });
});

pipelinesRouter.patch('/stages/:id/', async (req, res) => {
  const stage = await loadStage(req);
  const body = onlySent(
    stageSchema.omit({ pipeline: true, after_id: true }).partial().parse(req.body),
    req.body,
  );
  if (body.kind && body.kind !== 'open' && stage.kind === 'open') {
    const open = await queryOne(
      `SELECT count(*)::int AS n FROM lead_stages WHERE pipeline_id = $1 AND kind = 'open' AND id <> $2`,
      [stage.pipeline_id, stage.id],
    );
    if (!open.n) throw badRequest('last_open_stage', { message: pick(req.lang, MSG.lastStage) });
  }
  const row = await queryOne(
    `UPDATE lead_stages SET name = coalesce($2, name), color = coalesce($3, color), kind = coalesce($4, kind)
      WHERE id = $1 RETURNING *`,
    [stage.id, body.name ?? null, body.color ?? null, body.kind ?? null],
  );
  if (body.kind) {
    await query(`UPDATE leads SET status = $2 WHERE stage_id = $1 AND deleted_at IS NULL`, [
      stage.id,
      body.kind,
    ]);
  }
  await logSetting(req, {
    entity: 'stage',
    id: stage.id,
    action: 'update',
    label: row.name,
    before: stage,
    after: row,
    pipeline: stage.pipeline_id,
  });
  res.json({ data: serializeStage(row), message: pick(req.lang, MSG.saved) });
});

pipelinesRouter.delete('/stages/:id/', async (req, res) => {
  const stage = await loadStage(req);
  if (stage.is_locked)
    throw badRequest('stage_locked', { message: pick(req.lang, MSG.stageLocked) });
  const leads = await queryOne(
    `SELECT count(*)::int AS n FROM leads WHERE stage_id = $1 AND deleted_at IS NULL`,
    [stage.id],
  );
  if (leads.n > 0)
    throw badRequest('stage_has_leads', { message: pick(req.lang, MSG.stageHasLeads) });
  if (stage.kind === 'open') {
    const open = await queryOne(
      `SELECT count(*)::int AS n FROM lead_stages WHERE pipeline_id = $1 AND kind = 'open' AND id <> $2`,
      [stage.pipeline_id, stage.id],
    );
    if (!open.n) throw badRequest('last_open_stage', { message: pick(req.lang, MSG.lastStage) });
  }
  await query(`DELETE FROM lead_stages WHERE id = $1`, [stage.id]);
  await logSetting(req, {
    entity: 'stage',
    id: stage.id,
    action: 'delete',
    label: stage.name,
    before: stage,
    pipeline: stage.pipeline_id,
  });
  res.json({ message: pick(req.lang, MSG.deleted) });
});

pipelinesRouter.post('/stages/:id/reorder/', async (req, res) => {
  const stage = await loadStage(req);
  await reorder(
    'lead_stages',
    'pipeline_id',
    stage.pipeline_id,
    stage.id,
    reorderSchema.parse(req.body),
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- Bo'limlar ---------- */

const sectionSchema = z.object({
  stage: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
});

pipelinesRouter.post('/sections/', async (req, res) => {
  const body = sectionSchema.parse(req.body);
  const stage = await loadStage(req, body.stage);
  const row = await queryOne(
    `INSERT INTO stage_sections (stage_id, name, sort)
     VALUES ($1, $2, (SELECT coalesce(max(sort), -1) + 1 FROM stage_sections WHERE stage_id = $1)) RETURNING *`,
    [stage.id, body.name],
  );
  await logSetting(req, {
    entity: 'section',
    id: row.id,
    action: 'create',
    label: row.name,
    after: row,
    pipeline: stage.pipeline_id,
  });
  res.status(201).json({
    data: { id: row.id, name: row.name, sort: row.sort },
    message: pick(req.lang, MSG.saved),
  });
});

pipelinesRouter.patch('/sections/:id/', async (req, res) => {
  const section = await loadSection(req);
  const { name } = sectionSchema.pick({ name: true }).parse(req.body);
  await query(`UPDATE stage_sections SET name = $2 WHERE id = $1`, [section.id, name]);
  await logSetting(req, {
    entity: 'section',
    id: section.id,
    action: 'update',
    label: name,
    before: section,
    after: { ...section, name },
    pipeline: section.pipeline_id,
  });
  res.json({ message: pick(req.lang, MSG.saved) });
});

/** Bo'lim o'chsa, lidlari ustunning o'ziga qoladi */
pipelinesRouter.delete('/sections/:id/', async (req, res) => {
  const section = await loadSection(req);
  await query(`DELETE FROM stage_sections WHERE id = $1`, [section.id]);
  await logSetting(req, {
    entity: 'section',
    id: section.id,
    action: 'delete',
    label: section.name,
    before: section,
    pipeline: section.pipeline_id,
  });
  res.json({ message: pick(req.lang, MSG.deleted) });
});

pipelinesRouter.post('/sections/:id/reorder/', async (req, res) => {
  const section = await loadSection(req);
  await reorder(
    'stage_sections',
    'stage_id',
    section.stage_id,
    section.id,
    reorderSchema.parse(req.body),
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});
