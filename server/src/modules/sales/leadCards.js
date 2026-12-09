/**
 * Doskadagi lid kartochkasi: ism, telefon, mas'ul, teglar, manba, kurs, byudjet, eng yaqin vazifa,
 * vazifa va izohlar soni. Bitta so'rovlar to'plami bilan berilgan id'lar tartibida qaytadi.
 */
import { query } from '#src/db/pool.js';

const USER_NAME = `NULLIF(trim(u.first_name || ' ' || u.last_name), '')`;

export async function leadCards(ids) {
  if (!ids.length) return [];
  const [rows, tags, tasks] = await Promise.all([
    query(
      `SELECT l.id, l.full_name, l.phone_number, l.pipeline_id, l.stage_id, l.section_id, l.status, l.budget,
              l.created_at, l.moved_at, l.channel, l.chat_channel, l.chat_unread, l.chat_awaiting_since,
              l.responsible_id, ${USER_NAME} AS responsible_name,
              src.id AS source_id, src.name AS source_name, src.color AS source_color,
              c.id AS course_id, c.name AS course_name,
              (SELECT count(*) FROM lead_notes n WHERE n.lead_id = l.id)::int AS notes_count
         FROM leads l
         LEFT JOIN users u ON u.id = l.responsible_id
         LEFT JOIN lead_sources src ON src.id = l.source_id
         LEFT JOIN courses c ON c.id = l.course_id
        WHERE l.id = ANY($1::uuid[])`,
      [ids],
    ),
    query(
      `SELECT tl.lead_id, t.id, t.name, t.color FROM lead_tag_links tl JOIN sales_tags t ON t.id = tl.tag_id
        WHERE tl.lead_id = ANY($1::uuid[]) ORDER BY t.name`,
      [ids],
    ),
    query(
      `SELECT lead_id, id, text, due_at FROM lead_tasks
        WHERE lead_id = ANY($1::uuid[]) AND done_at IS NULL ORDER BY due_at NULLS LAST, created_at`,
      [ids],
    ),
  ]);
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((row) => {
      const open = tasks.filter((task) => task.lead_id === row.id);
      return {
        id: row.id,
        full_name: row.full_name,
        phone_number: row.phone_number,
        pipeline: row.pipeline_id,
        stage: row.stage_id,
        section: row.section_id,
        status: row.status,
        budget: row.budget === null ? null : Number(row.budget),
        channel: row.channel,
        created_at: row.created_at,
        moved_at: row.moved_at,
        responsible: row.responsible_id
          ? { id: row.responsible_id, name: row.responsible_name }
          : null,
        source: row.source_id
          ? { id: row.source_id, name: row.source_name, color: row.source_color }
          : null,
        course: row.course_id ? { id: row.course_id, name: row.course_name } : null,
        tags: tags
          .filter((tag) => tag.lead_id === row.id)
          .map(({ id, name, color }) => ({ id, name, color })),
        next_task: open[0] ? { id: open[0].id, text: open[0].text, due_at: open[0].due_at } : null,
        tasks_count: open.length,
        notes_count: row.notes_count,
        chat_channel: row.chat_channel ?? null,
        chat_unread: row.chat_unread ?? 0,
        chat_awaiting_since: row.chat_awaiting_since ?? null,
      };
    });
}
