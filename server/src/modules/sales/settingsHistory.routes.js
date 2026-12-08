/**
 * Sotuv → O'zgarishlar tarixi (prod `/sales/settings-history/`): sozlamalardagi har o'zgarish
 * va uni qaytarish. Qaytarish: tahrir — oldingi qiymatlar, yaratish — o'chirish. O'chirishni
 * qaytarib bo'lmaydi. Keyin yana o'zgargan bo'lsa — ogohlantirish (`force` bilan baribir qaytariladi).
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, HttpError } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid } from '#src/utils/request.js';

import { logSetting, snapshot, TRACKED } from './settingsLog.js';

export const settingsHistoryRouter = Router();
settingsHistoryRouter.use(requireAuth);

const PAGE = 50;
const ENTITY = {
  pipeline: { uz: 'Varonka', ru: 'Воронка', en: 'Pipeline' },
  stage: { uz: 'Ustun', ru: 'Колонка', en: 'Column' },
  section: { uz: "Bo'lim", ru: 'Раздел', en: 'Section' },
  source: { uz: 'Manba', ru: 'Источник', en: 'Source' },
  tag: { uz: 'Teg', ru: 'Тег', en: 'Tag' },
  web_form: { uz: 'Sayt formasi', ru: 'Форма сайта', en: 'Website form' },
};
const ACTION = {
  create: { uz: 'yaratildi', ru: 'создан(а)', en: 'created' },
  update: { uz: "o'zgartirildi", ru: 'изменен(а)', en: 'changed' },
  delete: { uz: "o'chirildi", ru: 'удален(а)', en: 'deleted' },
};
const COLUMN = {
  name: { uz: 'nomi', ru: 'название', en: 'name' },
  color: { uz: 'rangi', ru: 'цвет', en: 'color' },
  description: { uz: 'izohi', ru: 'описание', en: 'description' },
  is_archived: { uz: 'arxiv', ru: 'архив', en: 'archived' },
  kind: { uz: 'turi', ru: 'тип', en: 'type' },
  is_active: { uz: 'faol', ru: 'активен', en: 'active' },
};
const MSG = {
  reverted: { uz: "O'zgarish qaytarildi", ru: 'Изменение отменено', en: 'Change reverted' },
  conflict: {
    uz: "Keyin yana o'zgargan — baribir qaytarilsinmi?",
    ru: 'После этого снова менялось — всё равно отменить?',
    en: 'It changed again later — revert anyway?',
  },
  cannot: {
    uz: "Bu o'zgarishni qaytarib bo'lmaydi",
    ru: 'Это изменение нельзя отменить',
    en: 'This change cannot be reverted',
  },
  hasLeads: {
    uz: "Unda lidlar bor — avval ularni ko'chiring",
    ru: 'В нём есть лиды — сначала перенесите их',
    en: 'It has leads — move them first',
  },
};

const show = (value) =>
  value === null || value === undefined || value === '' ? '—' : String(value);

function describe(lang, row) {
  if (row.action !== 'update') return '';
  return Object.keys(row.after ?? {})
    .filter((key) => JSON.stringify(row.before?.[key]) !== JSON.stringify(row.after?.[key]))
    .map(
      (key) =>
        `${pick(lang, COLUMN[key] ?? { uz: key })}: ${show(row.before?.[key])} → ${show(row.after?.[key])}`,
    )
    .join(' · ');
}

/** GET /sales/settings-history/?pipeline&via&page */
settingsHistoryRouter.get('/settings-history/', async (req, res) => {
  const org = req.user.organizationId;
  const page = Math.max(1, Number(req.query.page) || 1);
  const pipeline = isUuid(req.query.pipeline) ? req.query.pipeline : null;
  const via = ['erp', 'firdavs', 'revert'].includes(req.query.via) ? req.query.via : null;
  const where = `l.organization_id = $1 AND ($2::uuid IS NULL OR l.pipeline_id = $2) AND ($3::text IS NULL OR l.via = $3)`;
  const [rows, total] = await Promise.all([
    query(
      `SELECT l.*, NULLIF(trim(u.first_name || ' ' || u.last_name), '') AS user_name, p.name AS pipeline_name
         FROM sales_settings_log l LEFT JOIN users u ON u.id = l.user_id LEFT JOIN pipelines p ON p.id = l.pipeline_id
        WHERE ${where} ORDER BY l.created_at DESC, l.id DESC LIMIT ${PAGE} OFFSET ${(page - 1) * PAGE}`,
      [org, pipeline, via],
    ),
    queryOne(`SELECT count(*)::int AS n FROM sales_settings_log l WHERE ${where}`, [
      org,
      pipeline,
      via,
    ]),
  ]);
  // Obyekt hali bormi — yo'q bo'lsa qaytarish tugmasi ko'rsatilmaydi
  const alive = new Set();
  for (const [entity, { table }] of Object.entries(TRACKED)) {
    const ids = rows.filter((row) => row.entity === entity).map((row) => row.entity_id);
    if (!ids.length) continue;
    const found = await query(`SELECT id FROM ${table} WHERE id = ANY($1::uuid[])`, [ids]);
    found.forEach((item) => alive.add(item.id));
  }
  res.json({
    data: {
      count: total.n,
      page_size: PAGE,
      results: rows.map((row) => ({
        id: row.id,
        batch: row.batch,
        entity: row.entity,
        action: row.action,
        kind_title: `${pick(req.lang, ENTITY[row.entity])} ${pick(req.lang, ACTION[row.action])}`,
        label: row.label,
        description: describe(req.lang, row),
        user: row.user_id ? { id: row.user_id, name: row.user_name } : null,
        via: row.via,
        pipeline:
          row.pipeline_id && row.pipeline_name
            ? { id: row.pipeline_id, name: row.pipeline_name }
            : null,
        created_at: row.created_at,
        reverted_at: row.reverted_at,
        can_revert:
          !row.reverted_at &&
          row.action !== 'delete' &&
          row.via !== 'revert' &&
          alive.has(row.entity_id),
      })),
    },
  });
});

async function hasLeads(entity, id) {
  const column = { pipeline: 'pipeline_id', stage: 'stage_id' }[entity];
  if (!column) return false;
  const row = await queryOne(
    `SELECT 1 FROM leads WHERE ${column} = $1 AND deleted_at IS NULL LIMIT 1`,
    [id],
  );
  return Boolean(row);
}

/** POST /sales/settings-history/revert/ { batch, force } */
settingsHistoryRouter.post('/settings-history/revert/', async (req, res) => {
  const org = req.user.organizationId;
  const { batch, force } = z
    .object({ batch: z.string().uuid(), force: z.boolean().optional() })
    .parse(req.body);
  const rows = await query(
    `SELECT * FROM sales_settings_log WHERE organization_id = $1 AND batch = $2 AND reverted_at IS NULL
      ORDER BY id DESC`,
    [org, batch],
  );
  if (!rows.length || rows.some((row) => row.action === 'delete' || row.via === 'revert')) {
    throw badRequest('cannot_revert', { message: pick(req.lang, MSG.cannot) });
  }
  // Tekshiruv: hozirgi holat jurnaldagi "keyin"ga tengmi, lidlar to'sqinlik qilmaydimi
  for (const row of rows) {
    const { table } = TRACKED[row.entity];
    const current = await queryOne(`SELECT * FROM ${table} WHERE id = $1`, [row.entity_id]);
    if (!current) throw badRequest('cannot_revert', { message: pick(req.lang, MSG.cannot) });
    if (row.action === 'create' && (await hasLeads(row.entity, row.entity_id))) {
      throw badRequest('has_leads', { message: pick(req.lang, MSG.hasLeads) });
    }
    if (
      row.action === 'update' &&
      !force &&
      JSON.stringify(snapshot(row.entity, current)) !== JSON.stringify(row.after)
    ) {
      throw new HttpError(409, 'conflict', { message: pick(req.lang, MSG.conflict) });
    }
  }
  req.settingsVia = 'revert';
  await transaction(async (client) => {
    for (const row of rows) {
      const { table, columns } = TRACKED[row.entity];
      const current = (await client.query(`SELECT * FROM ${table} WHERE id = $1`, [row.entity_id]))
        .rows[0];
      if (row.action === 'create') {
        await client.query(`DELETE FROM ${table} WHERE id = $1`, [row.entity_id]);
        await logSetting(req, {
          client,
          entity: row.entity,
          id: row.entity_id,
          action: 'delete',
          label: row.label,
          before: current,
          pipeline: row.pipeline_id,
        });
      } else {
        const keys = columns.filter((column) => row.before && column in row.before);
        await client.query(
          `UPDATE ${table} SET ${keys.map((key, i) => `${key} = $${i + 2}`).join(', ')} WHERE id = $1`,
          [row.entity_id, ...keys.map((key) => row.before[key])],
        );
        await logSetting(req, {
          client,
          entity: row.entity,
          id: row.entity_id,
          action: 'update',
          label: row.label,
          before: current,
          after: { ...current, ...row.before },
          pipeline: row.pipeline_id,
        });
      }
      await client.query(`UPDATE sales_settings_log SET reverted_at = now() WHERE id = $1`, [
        row.id,
      ]);
    }
  });
  res.json({ message: pick(req.lang, MSG.reverted) });
});
