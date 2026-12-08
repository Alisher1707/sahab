/**
 * To'lov yozuvlari tarixi: o'zgarishdan oldin asl holat, keyin yangi holat saqlanadi.
 * Ro'yxatda `history` — eskidan yangiga, oxirgisi joriy holat (prod paymentsTab.history).
 */
import { query } from '#src/db/pool.js';

const SNAPSHOT = `
  INSERT INTO transaction_versions
    (transaction_id, reason, kind, amount, group_id, date, payment_method_id, comment, actor_id, created_at)
  SELECT id, $2, kind, amount, group_id, date, payment_method_id, comment, $3, COALESCE($4, now())
    FROM transactions WHERE id = $1`;

/** O'zgarishdan OLDIN chaqiriladi: tarix bo'sh bo'lsa asl holat yoziladi */
export async function rememberOriginal(client, txId) {
  await client.query(
    `INSERT INTO transaction_versions
       (transaction_id, reason, kind, amount, group_id, date, payment_method_id, comment, actor_id, created_at)
     SELECT t.id, 'original', t.kind, t.amount, t.group_id, t.date, t.payment_method_id, t.comment,
            t.created_by, t.created_at
       FROM transactions t
      WHERE t.id = $1
        AND NOT EXISTS (SELECT 1 FROM transaction_versions v WHERE v.transaction_id = t.id)`,
    [txId],
  );
}

/** O'zgarishdan KEYIN: yangi holat (reason: edit | recalc | transfer | split) */
export async function recordVersion(client, txId, reason, actorId = null) {
  await client.query(SNAPSHOT, [txId, reason, actorId, null]);
  await client.query('UPDATE transactions SET updated_by = $2, updated_at = now() WHERE id = $1', [
    txId,
    actorId,
  ]);
}

/** Yozuvlar uchun tarixni biriktiradi (faqat o'zgargan yozuvlarda bo'ladi) */
export async function loadHistory(txIds) {
  if (!txIds.length) return new Map();
  const rows = await query(
    `SELECT v.transaction_id, v.reason, v.kind, v.amount, v.group_id AS "group", g.name AS group_name,
            v.date, pm.name AS payment_method_name, v.comment AS note, v.created_at AS at,
            NULLIF(concat_ws(' ', u.first_name, u.last_name), '') AS actor_name
       FROM transaction_versions v
       LEFT JOIN groups g ON g.id = v.group_id
       LEFT JOIN payment_methods pm ON pm.id = v.payment_method_id
       LEFT JOIN users u ON u.id = v.actor_id
      WHERE v.transaction_id = ANY($1)
      ORDER BY v.created_at, v.id`,
    [txIds],
  );
  return Map.groupBy(rows, (row) => row.transaction_id);
}
