/**
 * Hisobotlar → Sotuv hisoboti (prod `reports/sales`): tanlangan varonka va davr bo'yicha
 * bosqichlar voronkasi (qaysi bosqichgacha yetgan), manba / sotuvchi / filial kesimida
 * ustunlar (hozirgi bosqich), yo'qotilgan va konversiya; katak bosilsa — lidlar; Excel.
 */
import ExcelJS from 'exceljs';
import { Router } from 'express';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid, todayIso } from '#src/utils/request.js';

import { leadCards } from './leadCards.js';

export const salesReportRouter = Router();
salesReportRouter.use(requireAuth);

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const USER_NAME = `NULLIF(trim(u.first_name || ' ' || u.last_name), '')`;
const NONE = { uz: "Ko'rsatilmagan", ru: 'Не указано', en: 'Not set' };

/** Kesimlar: kalit ifodasi, nomi va bog'lanish */
const DIMS = {
  source: {
    key: 'l.source_id',
    label: 's.name',
    join: 'LEFT JOIN lead_sources s ON s.id = l.source_id',
  },
  staff: {
    key: 'l.responsible_id',
    label: USER_NAME,
    join: 'LEFT JOIN users u ON u.id = l.responsible_id',
  },
  branch: {
    key: 'l.branch_id',
    label: 'b.name',
    join: 'LEFT JOIN branches b ON b.id = l.branch_id',
  },
};

async function context(req) {
  const org = req.user.organizationId;
  const today = todayIso();
  const from = ISO.test(req.query.date_from ?? '')
    ? req.query.date_from
    : `${today.slice(0, 7)}-01`;
  const to = ISO.test(req.query.date_to ?? '') ? req.query.date_to : today;
  if (from > to) throw badRequest();
  let pipelineId = isUuid(req.query.pipeline) ? req.query.pipeline : null;
  if (!pipelineId) {
    const first = await queryOne(
      `SELECT id FROM pipelines WHERE organization_id = $1 AND NOT is_archived ORDER BY sort LIMIT 1`,
      [org],
    );
    pipelineId = first?.id ?? null;
  }
  const pipeline = pipelineId
    ? await queryOne(
        `SELECT id, name, color FROM pipelines WHERE id = $1 AND organization_id = $2`,
        [pipelineId, org],
      )
    : null;
  if (pipelineId && !pipeline) throw notFound();
  const stages = pipeline
    ? await query(
        `SELECT id, name, color, kind, sort FROM lead_stages WHERE pipeline_id = $1 ORDER BY sort`,
        [pipeline.id],
      )
    : [];
  return { org, from, to, pipeline, stages };
}

const BASE = `l.organization_id = $1 AND l.deleted_at IS NULL AND l.pipeline_id = $2
  AND l.created_at::date BETWEEN $3 AND $4`;

/** Hisobot ma'lumoti (sahifa va Excel uchun umumiy) */
async function buildReport(req, ctx) {
  const params = [ctx.org, ctx.pipeline.id, ctx.from, ctx.to];
  const byStage = await query(
    `SELECT l.stage_id, count(*)::int AS n FROM leads l WHERE ${BASE} GROUP BY 1`,
    params,
  );
  const countOf = (stageId) => byStage.find((row) => row.stage_id === stageId)?.n ?? 0;
  const total = byStage.reduce((sum, row) => sum + row.n, 0);

  // Voronka: ochiq bosqichlar tartibida "shu bosqichga yoki undan keyinga yetganlar" (+ yutuq)
  const progress = ctx.stages.filter((stage) => stage.kind !== 'lost');
  const funnel = progress.map((stage, index) => {
    const reached = progress.slice(index).reduce((sum, item) => sum + countOf(item.id), 0);
    return { stage, count: reached };
  });
  funnel.unshift({ stage: null, count: total });
  const funnelRows = funnel.map((row, index) => ({
    ...row,
    pct_of_base: total ? Math.round((row.count / total) * 100) : 0,
    pct_of_prev:
      index > 0 && funnel[index - 1].count
        ? Math.round((row.count / funnel[index - 1].count) * 100)
        : null,
  }));

  const blocks = {};
  for (const [dim, spec] of Object.entries(DIMS)) {
    const rows = await query(
      `SELECT ${spec.key} AS key, ${spec.label} AS label, l.stage_id, count(*)::int AS n
         FROM leads l ${spec.join} WHERE ${BASE} GROUP BY 1, 2, 3`,
      params,
    );
    const groups = new Map();
    rows.forEach((row) => {
      const key = row.key ?? 'none';
      const group = groups.get(key) ?? {
        key,
        label: row.label ?? pick(req.lang, NONE),
        cells: {},
        total: 0,
      };
      group.cells[row.stage_id] = (group.cells[row.stage_id] ?? 0) + row.n;
      group.total += row.n;
      groups.set(key, group);
    });
    blocks[dim] = [...groups.values()]
      .map((group) => {
        const won = ctx.stages
          .filter((s) => s.kind === 'won')
          .reduce((sum, s) => sum + (group.cells[s.id] ?? 0), 0);
        const lost = ctx.stages
          .filter((s) => s.kind === 'lost')
          .reduce((sum, s) => sum + (group.cells[s.id] ?? 0), 0);
        return {
          ...group,
          won,
          lost,
          share: total ? Math.round((group.total / total) * 100) : 0,
          conversion: group.total ? Math.round((won / group.total) * 100) : 0,
        };
      })
      .sort((a, b) => b.total - a.total);
  }
  const lostReasons = await query(
    `SELECT coalesce(NULLIF(trim(l.lost_reason), ''), '—') AS reason, count(*)::int AS n
       FROM leads l JOIN lead_stages s ON s.id = l.stage_id
      WHERE ${BASE} AND s.kind = 'lost' GROUP BY 1 ORDER BY 2 DESC LIMIT 10`,
    params,
  );
  return {
    pipeline: ctx.pipeline,
    stages: ctx.stages,
    period: { from: ctx.from, to: ctx.to },
    total,
    won: ctx.stages.filter((s) => s.kind === 'won').reduce((sum, s) => sum + countOf(s.id), 0),
    lost: ctx.stages.filter((s) => s.kind === 'lost').reduce((sum, s) => sum + countOf(s.id), 0),
    funnel: funnelRows,
    blocks,
    lost_reasons: lostReasons,
  };
}

/** GET /sales/report/?pipeline&date_from&date_to */
salesReportRouter.get('/report/', async (req, res) => {
  const ctx = await context(req);
  if (!ctx.pipeline) {
    res.json({
      data: {
        pipeline: null,
        stages: [],
        funnel: [],
        blocks: {},
        period: { from: ctx.from, to: ctx.to },
      },
    });
    return;
  }
  res.json({ data: await buildReport(req, ctx) });
});

/** Katak lidlari: kesim kaliti, bosqich yoki "voronka qatori" (shu bosqichgacha yetganlar) */
function cellWhere(req, ctx, params) {
  const where = [BASE];
  const dim = DIMS[req.query.dim];
  if (dim) {
    if (req.query.key === 'none') where.push(`${dim.key} IS NULL`);
    else if (isUuid(req.query.key)) {
      params.push(req.query.key);
      where.push(`${dim.key} = $${params.length}`);
    }
  }
  if (isUuid(req.query.stage)) {
    params.push(req.query.stage);
    where.push(`l.stage_id = $${params.length}`);
  }
  if (['won', 'lost'].includes(req.query.kind)) {
    params.push(ctx.stages.filter((s) => s.kind === req.query.kind).map((s) => s.id));
    where.push(`l.stage_id = ANY($${params.length}::uuid[])`);
  }
  if (isUuid(req.query.reached)) {
    const progress = ctx.stages.filter((stage) => stage.kind !== 'lost');
    const index = progress.findIndex((stage) => stage.id === req.query.reached);
    params.push(progress.slice(Math.max(index, 0)).map((stage) => stage.id));
    where.push(`l.stage_id = ANY($${params.length}::uuid[])`);
  }
  if (req.query.reached === 'open') {
    params.push(ctx.stages.filter((s) => s.kind !== 'lost').map((s) => s.id));
    where.push(`l.stage_id = ANY($${params.length}::uuid[])`);
  }
  return where.join(' AND ');
}

/** GET /sales/report/leads/?pipeline&date_from&date_to&dim&key&stage&kind&reached&offset */
salesReportRouter.get('/report/leads/', async (req, res) => {
  const ctx = await context(req);
  if (!ctx.pipeline) throw notFound();
  const params = [ctx.org, ctx.pipeline.id, ctx.from, ctx.to];
  const where = cellWhere(req, ctx, params);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const joins = Object.values(DIMS)
    .map((dim) => dim.join)
    .join(' ');
  const [rows, count] = await Promise.all([
    query(
      `SELECT l.id FROM leads l ${joins} WHERE ${where} ORDER BY l.created_at DESC LIMIT 50 OFFSET ${offset}`,
      params,
    ),
    queryOne(`SELECT count(*)::int AS n FROM leads l ${joins} WHERE ${where}`, params),
  ]);
  res.json({
    data: {
      results: await leadCards(rows.map((row) => row.id)),
      count: count.n,
      offset,
      limit: 50,
    },
  });
});

const TITLES = {
  funnel: { uz: 'Varonka', ru: 'Воронка', en: 'Funnel' },
  source: { uz: "Manbalar bo'yicha", ru: 'По источникам', en: 'By source' },
  staff: { uz: "Sotuvchilar bo'yicha", ru: 'По продавцам', en: 'By staff' },
  branch: { uz: "Filiallar bo'yicha", ru: 'По филиалам', en: 'By branch' },
  total: { uz: 'Jami', ru: 'Всего', en: 'Total' },
  lost: { uz: "Yo'qotildi", ru: 'Потеряно', en: 'Lost' },
  conversion: { uz: 'Konversiya, %', ru: 'Конверсия, %', en: 'Conversion, %' },
  all: { uz: 'Barcha lidlar', ru: 'Все лиды', en: 'All leads' },
};

/** GET /sales/report/export.xlsx */
salesReportRouter.get('/report/export.xlsx', async (req, res) => {
  const ctx = await context(req);
  if (!ctx.pipeline) throw notFound();
  const payload = await buildReport(req, ctx);
  const book = new ExcelJS.Workbook();
  const funnelSheet = book.addWorksheet(pick(req.lang, TITLES.funnel));
  funnelSheet.addRow([`${ctx.pipeline.name} · ${ctx.from} — ${ctx.to}`]);
  payload.funnel.forEach((row) =>
    funnelSheet.addRow([
      row.stage?.name ?? pick(req.lang, TITLES.all),
      row.count,
      `${row.pct_of_base}%`,
    ]),
  );
  funnelSheet.getColumn(1).width = 28;
  for (const dim of ['source', 'staff', 'branch']) {
    const sheet = book.addWorksheet(pick(req.lang, TITLES[dim]));
    const header = sheet.addRow([
      '',
      pick(req.lang, TITLES.total),
      ...ctx.stages.map((stage) => stage.name),
      pick(req.lang, TITLES.conversion),
    ]);
    header.font = { bold: true };
    payload.blocks[dim].forEach((row) =>
      sheet.addRow([
        row.label,
        row.total,
        ...ctx.stages.map((stage) => row.cells[stage.id] ?? 0),
        row.conversion,
      ]),
    );
    sheet.getColumn(1).width = 28;
  }
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="sales-report-${ctx.from}-${ctx.to}.xlsx"`,
  );
  await book.xlsx.write(res);
  res.end();
});
