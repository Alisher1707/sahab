/**
 * Talaba qo'shish oynasidan kelgan o'quvchi uchun Sotuv bo'limidagi lid kartasi (prod "Lidlar bo'limi"):
 *  - sozlamada ustun tanlangan bo'lsa — karta shu ustunda ochiladi;
 *  - tanlanmagan bo'lsa (eski tartib) — faqat guruhga qo'shilganda, «Sinov darsi» ustunida.
 * Ustunlar faqat "Filial varonkasi"dan (tizim varonkasi emas, arxivlanmagan, birinchi) va oddiy (open).
 * Shu telefondagi ochiq lid bo'lsa — yangisi ochilmaydi, o'sha karta o'quvchiga bog'lanib ko'chiriladi.
 */
import { query, queryOne } from '#src/db/pool.js';

/** "Filial varonkasi"ning oddiy ustunlari (Lidlar bo'limi tanlovi uchun) */
export function branchPipelineStages(orgId) {
  return query(
    `SELECT s.id, s.name, s.color FROM lead_stages s
       JOIN pipelines p ON p.id = s.pipeline_id
      WHERE s.organization_id = $1 AND s.kind = 'open' AND s.system_key IS NULL
        AND p.id = (SELECT id FROM pipelines WHERE organization_id = $1 AND system_key IS NULL
                      AND NOT is_archived ORDER BY sort, created_at LIMIT 1)
      ORDER BY s.sort`,
    [orgId],
  );
}

/** Eski tartibdagi ustun: filial varonkasidagi sinov darsi ustuni */
async function trialStage(orgId) {
  return queryOne(
    `SELECT s.id, s.name, s.pipeline_id FROM lead_stages s
      WHERE s.organization_id = $1 AND s.kind = 'open'
        AND s.pipeline_id = (SELECT id FROM pipelines WHERE organization_id = $1 AND system_key IS NULL
                               AND NOT is_archived ORDER BY sort, created_at LIMIT 1)
        AND (s.system_key = 'trial' OR s.name ILIKE 'sinov%')
      ORDER BY (s.system_key = 'trial') DESC NULLS LAST, s.sort LIMIT 1`,
    [orgId],
  );
}

/**
 * Talaba yaratilgandan keyin (shu tranzaksiya ichida) lid kartasini ochadi yoki bog'laydi.
 * `student`: { id, full_name, phone, branch_id }, `hasGroups` — guruhga sinovga qo'shildimi.
 */
export async function attachStudentLead(
  client,
  { orgId, userId, settingStage, student, hasGroups },
) {
  let stage = null;
  if (settingStage) {
    stage = (
      await client.query(
        `SELECT s.id, s.name, s.pipeline_id FROM lead_stages s
          WHERE s.id = $1 AND s.organization_id = $2 AND s.kind = 'open'`,
        [settingStage, orgId],
      )
    ).rows[0];
  }
  if (!stage && hasGroups) stage = await trialStage(orgId);
  if (!stage) return null;

  const digits = String(student.phone ?? '')
    .replace(/\D/g, '')
    .slice(-9);
  const existing =
    digits.length === 9
      ? (
          await client.query(
            `SELECT id, stage_id FROM leads
              WHERE organization_id = $1 AND deleted_at IS NULL AND status = 'open' AND student_id IS NULL
                AND right(regexp_replace(phone_number, '\\D', '', 'g'), 9) = $2
              ORDER BY created_at DESC LIMIT 1`,
            [orgId, digits],
          )
        ).rows[0]
      : null;

  const trialAt = hasGroups ? new Date() : null;
  if (existing) {
    await client.query(
      `UPDATE leads SET student_id = $2, stage_id = $3, pipeline_id = $4, section_id = NULL,
              trial_at = coalesce(trial_at, $5), moved_at = CASE WHEN stage_id = $3 THEN moved_at ELSE now() END,
              updated_at = now()
        WHERE id = $1`,
      [existing.id, student.id, stage.id, stage.pipeline_id, trialAt],
    );
    await client.query(
      `INSERT INTO lead_events (lead_id, kind, data, user_id) VALUES ($1, 'stage_changed', $2, $3)`,
      [existing.id, JSON.stringify({ to: stage.name, kind: 'open' }), userId],
    );
    return existing.id;
  }

  const {
    rows: [lead],
  } = await client.query(
    `INSERT INTO leads (organization_id, full_name, phone_number, pipeline_id, stage_id, status, branch_id,
       responsible_id, student_id, trial_at, comment, channel, attribution_kind, created_by)
     VALUES ($1, $2, $3, $4, $5, 'open', $6, $7, $8, $9, '', 'other', 'manual', $7) RETURNING id`,
    [
      orgId,
      student.full_name,
      student.phone,
      stage.pipeline_id,
      stage.id,
      student.branch_id,
      userId,
      student.id,
      trialAt,
    ],
  );
  await client.query(
    `INSERT INTO lead_events (lead_id, kind, data, user_id) VALUES ($1, 'created', $2, $3)`,
    [lead.id, JSON.stringify({ stage: stage.name }), userId],
  );
  return lead.id;
}
