/**
 * Guruh darslaridagi o'zgarishlar: bekor qilingan darslar va boshqa kunga ko'chirilgan darslar.
 * Davomat jurnali, talaba lentasi va belgilash tekshiruvi shu yerdan foydalanadi.
 */
import { query } from '#src/db/pool.js';

/**
 * [from, to] oralig'iga tegishli o'zgarishlar:
 *  canceled  — Map(date → reason)
 *  movedFrom — Map(asl sana → yangi sana)
 *  movedTo   — Map(yangi sana → asl sana)
 */
export async function loadChanges(groupId, from, to) {
  const rows = await query(
    `SELECT date, kind, to_date, reason FROM lesson_changes
      WHERE group_id = $1 AND ((date BETWEEN $2 AND $3) OR (to_date BETWEEN $2 AND $3))`,
    [groupId, from, to],
  );
  const changes = { canceled: new Map(), movedFrom: new Map(), movedTo: new Map() };
  for (const row of rows) {
    if (row.kind === 'canceled') changes.canceled.set(row.date, row.reason);
    else {
      changes.movedFrom.set(row.date, row.to_date);
      changes.movedTo.set(row.to_date, row.date);
    }
  }
  return changes;
}

/** Jadval bo'yicha sanalarga o'zgarishlarni qo'llaydi: ko'chirilganlar o'rniga yangi sana */
export function applyChanges(dates, changes, from, to) {
  const result = new Set(dates.filter((date) => !changes.movedFrom.has(date)));
  for (const date of changes.movedTo.keys()) {
    if (date >= from && date <= to) result.add(date);
  }
  return result;
}

/** Sana dars kunimi: jadvalda (ko'chirilmagan) yoki boshqa kundan shu kunga ko'chirilgan */
export const isLessonDay = (scheduled, date, changes) =>
  (scheduled && !changes.movedFrom.has(date)) || changes.movedTo.has(date);
