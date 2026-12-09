/**
 * Sotuv doskasi (lidlar) universal filtri — prod doskadagi "Qidiruv yoki so'z bilan filtr" paneli.
 * Qatorlar — bitta varonkaning lidlari (`params.pipeline`), qiymatlar — accessors.
 */
import { query } from '#src/db/pool.js';
import { pick } from '#src/utils/i18n.js';

const T = {
  lead: { uz: 'Lid', ru: 'Лид', en: 'Lead' },
  name: { uz: 'Ism', ru: 'Имя', en: 'Name' },
  phone: { uz: 'Telefon', ru: 'Телефон', en: 'Phone' },
  stage: { uz: 'Ustun', ru: 'Этап', en: 'Stage' },
  status: { uz: 'Holati', ru: 'Статус', en: 'Status' },
  source: { uz: 'Manba', ru: 'Источник', en: 'Source' },
  tags: { uz: 'Teglar', ru: 'Теги', en: 'Tags' },
  responsible: { uz: "Mas'ul", ru: 'Ответственный', en: 'Responsible' },
  noResponsible: { uz: "Mas'ulsiz", ru: 'Без ответственного', en: 'Unassigned' },
  course: { uz: 'Kurs', ru: 'Курс', en: 'Course' },
  branch: { uz: 'Filial', ru: 'Филиал', en: 'Branch' },
  budget: { uz: 'Byudjet', ru: 'Бюджет', en: 'Budget' },
  dates: { uz: 'Sanalar', ru: 'Даты', en: 'Dates' },
  createdAt: { uz: 'Yaratilgan sana', ru: 'Дата создания', en: 'Created at' },
  movedAt: {
    uz: "Ustunga o'tgan sana",
    ru: 'Дата перехода на этап',
    en: 'Moved to stage at',
  },
  comment: { uz: 'Izoh', ru: 'Комментарий', en: 'Comment' },
};

const STATUSES = {
  open: { uz: 'Faol', ru: 'Активный', en: 'Open' },
  won: { uz: 'Muvaffaqiyatli', ru: 'Успешный', en: 'Won' },
  lost: { uz: "Yo'qotilgan", ru: 'Потерян', en: 'Lost' },
};

const NONE = '__none__';

const choices = (lang, map) =>
  Object.entries(map).map(([value, texts]) => ({ value, label: pick(lang, texts) }));

export async function leadsSchema(organizationId, lang, { pipeline } = {}) {
  const org = [organizationId];
  const [stages, sources, tags, staff, courses, branches] = await Promise.all([
    pipeline
      ? query(
          `SELECT s.id AS value, s.name AS label, s.color FROM lead_stages s
             JOIN pipelines p ON p.id = s.pipeline_id
            WHERE s.pipeline_id = $1 AND p.organization_id = $2 ORDER BY s.sort`,
          [pipeline, organizationId],
        )
      : [],
    query(
      'SELECT id AS value, name AS label, color FROM lead_sources WHERE organization_id = $1 ORDER BY sort, name',
      org,
    ),
    query(
      'SELECT id AS value, name AS label, color FROM sales_tags WHERE organization_id = $1 ORDER BY name',
      org,
    ),
    query(
      `SELECT id AS value, NULLIF(trim(first_name || ' ' || last_name), '') AS label FROM users
        WHERE organization_id = $1 ORDER BY first_name`,
      org,
    ),
    query(
      'SELECT id AS value, name AS label FROM courses WHERE organization_id = $1 ORDER BY name',
      org,
    ),
    query(
      'SELECT id AS value, name AS label FROM branches WHERE organization_id = $1 ORDER BY sort, created_at',
      org,
    ),
  ]);
  const l = (key) => pick(lang, T[key]);
  return {
    sections: [
      {
        key: 'lead',
        label: l('lead'),
        fields: [
          { key: 'full_name', label: l('name'), type: 'text' },
          { key: 'phone', label: l('phone'), type: 'text' },
          { key: 'stage', label: l('stage'), type: 'relation', options: stages },
          { key: 'status', label: l('status'), type: 'choice', options: choices(lang, STATUSES) },
          { key: 'source', label: l('source'), type: 'relation', options: sources },
          { key: 'tags', label: l('tags'), type: 'relation', options: tags },
          {
            key: 'responsible',
            label: l('responsible'),
            type: 'relation',
            options: [{ value: NONE, label: l('noResponsible') }, ...staff],
          },
          { key: 'course', label: l('course'), type: 'relation', options: courses },
          { key: 'branch', label: l('branch'), type: 'relation', options: branches },
          { key: 'budget', label: l('budget'), type: 'money' },
          { key: 'comment', label: l('comment'), type: 'text' },
        ],
      },
      {
        key: 'dates',
        label: l('dates'),
        fields: [
          { key: 'created_at', label: l('createdAt'), type: 'date' },
          { key: 'moved_at', label: l('movedAt'), type: 'date' },
        ],
      },
    ],
  };
}

/** Varonka lidlari (filtr uchun xom qatorlar) */
export async function loadPipelineLeads(organizationId, { pipeline, search } = {}) {
  if (!pipeline) return [];
  const params = [organizationId, pipeline];
  let where = '';
  const needle = String(search ?? '').trim();
  if (needle) {
    params.push(`%${needle}%`);
    where = `AND (l.full_name ILIKE $3 OR l.phone_number ILIKE $3 OR l.comment ILIKE $3)`;
  }
  return query(
    `SELECT l.id, l.full_name, l.phone_number, l.stage_id, l.status, l.source_id, l.responsible_id,
            l.course_id, l.branch_id, l.budget, l.comment, l.created_at, l.moved_at,
            coalesce((SELECT array_agg(tl.tag_id::text) FROM lead_tag_links tl WHERE tl.lead_id = l.id),
                     '{}') AS tag_ids
       FROM leads l
      WHERE l.organization_id = $1 AND l.pipeline_id = $2 AND l.deleted_at IS NULL ${where}`,
    params,
  );
}

const dateOnly = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);

export const leadAccessors = {
  full_name: { type: 'text', get: (l) => l.full_name },
  phone: { type: 'text', get: (l) => l.phone_number },
  stage: { type: 'relation', get: (l) => l.stage_id },
  status: { type: 'choice', get: (l) => l.status },
  source: { type: 'relation', get: (l) => l.source_id },
  tags: { type: 'relation', get: (l) => l.tag_ids ?? [] },
  responsible: { type: 'relation', get: (l) => l.responsible_id ?? NONE },
  course: { type: 'relation', get: (l) => l.course_id },
  branch: { type: 'relation', get: (l) => l.branch_id },
  budget: { type: 'money', get: (l) => (l.budget === null ? null : Number(l.budget)) },
  comment: { type: 'text', get: (l) => l.comment },
  created_at: { type: 'date', get: (l) => dateOnly(l.created_at) },
  moved_at: { type: 'date', get: (l) => dateOnly(l.moved_at) },
};
