/**
 * Sotuv sozlamalari jurnali: o'zgarishni yozish va qaytarish.
 * Bitta so'rov ichidagi barcha yozuvlar bitta `batch`ga tushadi (`req.settingsBatch`).
 */
import { randomUUID } from 'node:crypto';

import { query } from '#src/db/pool.js';

/** Jurnalga yoziladigan va qaytariladigan ustunlar */
export const TRACKED = {
  pipeline: { table: 'pipelines', columns: ['name', 'color', 'description', 'is_archived'] },
  stage: { table: 'lead_stages', columns: ['name', 'color', 'kind'] },
  section: { table: 'stage_sections', columns: ['name'] },
  source: { table: 'lead_sources', columns: ['name', 'color', 'is_active'] },
  tag: { table: 'sales_tags', columns: ['name', 'color', 'is_active'] },
  web_form: { table: 'web_forms', columns: ['name', 'is_active'] },
};

export const snapshot = (entity, row) =>
  row
    ? Object.fromEntries(TRACKED[entity].columns.map((column) => [column, row[column] ?? null]))
    : null;

/**
 * O'zgarishni yozish. `before` / `after` — butun qator (kerakli ustunlar ajratiladi).
 * O'zgarmagan yangilanish yozilmaydi.
 */
export async function logSetting(
  req,
  { entity, id, action, label, before, after, pipeline = null, client = null },
) {
  const from = snapshot(entity, before);
  const to = snapshot(entity, after);
  if (action === 'update' && JSON.stringify(from) === JSON.stringify(to)) return;
  req.settingsBatch ??= randomUUID();
  await (client ?? { query }).query(
    `INSERT INTO sales_settings_log (organization_id, batch, entity, entity_id, action, label, before, after, pipeline_id, user_id, via)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      req.user.organizationId,
      req.settingsBatch,
      entity,
      id,
      action,
      label ?? '',
      from && JSON.stringify(from),
      to && JSON.stringify(to),
      pipeline,
      req.user.id,
      req.settingsVia ?? 'erp',
    ],
  );
}
