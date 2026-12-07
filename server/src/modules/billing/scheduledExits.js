/**
 * Kelajak sanaga rejalashtirilgan muzlatish / guruhdan chiqish (prod scheduled_exit):
 * talaba o'sha kungacha o'qiydi, kun boshida kunlik tekshiruv rejani bajaradi.
 */
import { transaction } from '#src/db/pool.js';
import { freezeMember, leaveMember } from '#src/modules/students/membership.service.js';

export async function applyScheduledExit(id) {
  await transaction(async (client) => {
    const { rows } = await client.query(
      `SELECT * FROM scheduled_exits
        WHERE id = $1 AND applied_at IS NULL AND cancelled_at IS NULL FOR UPDATE`,
      [id],
    );
    const plan = rows[0];
    if (!plan) return;
    const opts = {
      date: plan.date,
      reason: plan.reason_id,
      note: plan.note,
      recalculate: plan.recalculate,
    };
    if (plan.kind === 'freeze') {
      await freezeMember(
        client,
        plan.membership_id,
        { ...opts, until: plan.come_back_date },
        plan.created_by,
      );
    } else {
      await leaveMember(client, plan.membership_id, opts, plan.created_by);
    }
    await client.query('UPDATE scheduled_exits SET applied_at = now() WHERE id = $1', [id]);
  });
}

/** Reja yaratish (bitta a'zolikda bittadan ortiq faol reja bo'lmaydi — eskisi almashtiriladi) */
export async function scheduleExit(
  client,
  { membershipId, kind, date, reason, note, comeBack, recalculate },
  actorId,
) {
  await client.query(
    `UPDATE scheduled_exits SET cancelled_at = now()
      WHERE membership_id = $1 AND applied_at IS NULL AND cancelled_at IS NULL`,
    [membershipId],
  );
  const { rows } = await client.query(
    `INSERT INTO scheduled_exits (membership_id, kind, date, reason_id, note, come_back_date,
                                  recalculate, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      membershipId,
      kind,
      date,
      reason ?? null,
      note ?? null,
      comeBack ?? null,
      recalculate !== false,
      actorId,
    ],
  );
  return rows[0].id;
}
