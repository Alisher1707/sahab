/**
 * Guruh a'zoligi amallari — hisob-kitob (oylik yechuv) va faoliyat tarixi bilan birga.
 * Route'lar ham, rejalashtirilgan chiqishlar ham shu funksiyalardan foydalanadi.
 */
import { chargeFrom, loadMember, recalcOnExit } from '#src/modules/billing/billing.js';
import { todayIso } from '#src/utils/request.js';

import { logActivity } from './activity.js';

/**
 * Yechuv: sana bugun yoki o'tgan bo'lsa — hozir, kelajak bo'lsa — o'sha kuni (kunlik tekshiruv,
 * `charge_from` orqali). Yechilgan summani qaytaradi (kechiktirilsa 0).
 */
async function chargeOrDefer(client, member, date, actorId) {
  if (date <= todayIso()) return chargeFrom(client, member, date, actorId);
  await client.query('UPDATE group_students SET charge_from = $2 WHERE id = $1', [member.id, date]);
  return 0;
}

const log = (client, member, actorId, action, payload) =>
  logActivity(client, {
    organizationId: member.organization_id,
    studentId: member.student_id,
    actorId,
    action,
    payload: { group: member.group_id, ...payload },
  });

/** Chiqish sanasidan keyingi davomat yozuvlari o'chiriladi (prod ogohlantirishi) */
async function dropAttendanceFrom(client, member, date) {
  await client.query(
    'DELETE FROM attendance WHERE group_id = $1 AND student_id = $2 AND date >= $3',
    [member.group_id, member.student_id, date],
  );
}

/** Faollashtirish (sinovdan yoki muzlatishdan): `date` dan boshlab joriy oy yechiladi */
export async function activateMember(client, membershipId, date, actorId) {
  const member = await loadMember(client, membershipId);
  const wasTrial = member.status === 'trial';
  await client.query(
    `UPDATE group_students SET status = 'studying', activated_date = $2, charge_from = NULL, frozen_date = NULL,
            frozen_until = NULL, come_back_date = NULL, left_date = NULL, exit_reason_id = NULL,
            exit_reason_key = NULL, exit_note = NULL, updated_at = now()
      WHERE id = $1`,
    [member.id, date],
  );
  let charged = 0;
  charged = await chargeOrDefer(client, member, date, actorId);
  await log(client, member, actorId, wasTrial ? 'group_activated' : 'group_unfrozen', {
    date,
    amount: charged || undefined,
  });
  return charged;
}

/** Sinov holatiga qaytarish: joriy oy yechuvi bekor qilinadi */
export async function setTrial(client, membershipId, actorId) {
  const member = await loadMember(client, membershipId);
  if (member.activated_date) await recalcOnExit(client, member, member.activated_date, actorId);
  await client.query(
    `UPDATE group_students SET status = 'trial', activated_date = NULL, charge_from = NULL, updated_at = now()
      WHERE id = $1`,
    [member.id],
  );
  await log(client, member, actorId, 'group_set_trial', {});
}

/** Muzlatish (status frozen). recalculate — sanadan keyingi darslar uchun pul qaytadi */
export async function freezeMember(client, membershipId, opts, actorId) {
  const member = await loadMember(client, membershipId);
  const refund =
    opts.recalculate !== false && member.status === 'studying'
      ? await recalcOnExit(client, member, opts.date, actorId)
      : 0;
  await dropAttendanceFrom(client, member, opts.date);
  await client.query(
    `UPDATE group_students SET status = 'frozen', charge_from = NULL, frozen_date = $2, frozen_until = $3,
            come_back_date = $3, exit_reason_id = $4, exit_note = $5, updated_at = now()
      WHERE id = $1`,
    [member.id, opts.date, opts.until ?? null, opts.reason ?? null, opts.note ?? null],
  );
  await log(client, member, actorId, 'group_frozen', {
    date: opts.date,
    until: opts.until ?? null,
    note: opts.note ?? undefined,
    amount: refund || undefined,
  });
  return refund;
}

/** Guruhdan chiqarish. key: 'left' | 'frozen' (prod: muzlatilgan holda chiqish) */
export async function leaveMember(client, membershipId, opts, actorId) {
  const member = await loadMember(client, membershipId);
  const refund =
    opts.recalculate !== false && member.status === 'studying'
      ? await recalcOnExit(client, member, opts.date, actorId)
      : 0;
  await dropAttendanceFrom(client, member, opts.date);
  const key = opts.key ?? 'left';
  await client.query(
    `UPDATE group_students SET status = 'left', charge_from = NULL, left_date = $2, exit_reason_id = $3,
            exit_reason_key = $4, exit_note = $5, come_back_date = $6, updated_at = now()
      WHERE id = $1`,
    [member.id, opts.date, opts.reason ?? null, key, opts.note ?? null, opts.comeBack ?? null],
  );
  await log(client, member, actorId, key === 'frozen' ? 'group_frozen' : 'group_left', {
    date: opts.date,
    note: opts.note ?? undefined,
    amount: refund || undefined,
  });
  return refund;
}

/**
 * Guruhga qo'shish (yoki chiqib ketgan a'zolikni qayta ochish). status=studying bo'lsa
 * qo'shilgan sanadan yechiladi. A'zolik id sini qaytaradi.
 */
export async function enrollMember(
  client,
  { organizationId, studentId, groupId, date, status, customDays },
  actorId,
) {
  const { rows } = await client.query(
    `INSERT INTO group_students (group_id, student_id, status, enrolled_date, trial_date,
                                 activated_date, custom_days)
     VALUES ($1, $2, $3, $4, $4, $5, $6)
     ON CONFLICT (group_id, student_id) DO UPDATE SET status = EXCLUDED.status,
       enrolled_date = EXCLUDED.enrolled_date, trial_date = EXCLUDED.trial_date,
       activated_date = EXCLUDED.activated_date, custom_days = EXCLUDED.custom_days,
       frozen_date = NULL, frozen_until = NULL, come_back_date = NULL, left_date = NULL,
       exit_reason_id = NULL, exit_reason_key = NULL, exit_note = NULL, updated_at = now()
     RETURNING id`,
    [
      groupId,
      studentId,
      status,
      date,
      status === 'studying' ? date : null,
      customDays?.length ? customDays : null,
    ],
  );
  const member = await loadMember(client, rows[0].id);
  await logActivity(client, {
    organizationId,
    studentId,
    actorId,
    action: 'group_added',
    payload: { group: groupId, status, date },
  });
  if (status === 'studying') await chargeOrDefer(client, member, date, actorId);
  return member.id;
}

/** Boshqa guruhga o'tkazish: eskisidan chiqadi (qayta hisob), yangisiga qo'shiladi */
export async function transferMember(
  client,
  membershipId,
  { toGroup, date, status, recalculate },
  actorId,
) {
  const member = await loadMember(client, membershipId);
  if (recalculate !== false && member.status === 'studying')
    await recalcOnExit(client, member, date, actorId);
  await dropAttendanceFrom(client, member, date);
  await client.query(
    `UPDATE group_students SET status = 'transferred', charge_from = NULL, left_date = $2,
            exit_reason_key = 'transferred', updated_at = now() WHERE id = $1`,
    [member.id, date],
  );
  const nextStatus = status ?? (member.status === 'trial' ? 'trial' : 'studying');
  const { rows } = await client.query(
    `INSERT INTO group_students (group_id, student_id, status, enrolled_date, trial_date,
                                 activated_date)
     VALUES ($1, $2, $3, $4, $4, $5)
     ON CONFLICT (group_id, student_id) DO UPDATE SET status = EXCLUDED.status,
       enrolled_date = EXCLUDED.enrolled_date, activated_date = EXCLUDED.activated_date,
       frozen_date = NULL, frozen_until = NULL, come_back_date = NULL, left_date = NULL,
       exit_reason_id = NULL, exit_reason_key = NULL, exit_note = NULL, updated_at = now()
     RETURNING id`,
    [toGroup, member.student_id, nextStatus, date, nextStatus === 'studying' ? date : null],
  );
  const target = await loadMember(client, rows[0].id);
  if (nextStatus === 'studying') await chargeOrDefer(client, target, date, actorId);
  await logActivity(client, {
    organizationId: member.organization_id,
    studentId: member.student_id,
    actorId,
    action: 'group_transferred',
    payload: { group: toGroup, from_group: member.group_id, date },
  });
  return target;
}

/**
 * Talabalarni arxivlash: faol a'zoliklari bugundan yopiladi (joriy oy qayta hisoblanadi),
 * kelajakdagi rejalar bekor qilinadi. Arxivlanganlar id larini qaytaradi.
 */
export async function archiveStudents(client, { organizationId, ids, reason, note }, actorId) {
  const { rows } = await client.query(
    `UPDATE students SET is_archived = true, archived_at = now(), archive_reason_id = $3,
            archive_note = $4, updated_at = now()
      WHERE organization_id = $1 AND id = ANY($2) AND NOT is_archived RETURNING id`,
    [organizationId, ids, reason ?? null, note || null],
  );
  const archivedIds = rows.map((r) => r.id);
  const { rows: members } = await client.query(
    `SELECT id FROM group_students
      WHERE student_id = ANY($1) AND status IN ('trial', 'studying', 'frozen')`,
    [archivedIds],
  );
  const today = todayIso();
  for (const member of members) {
    await client.query(
      `UPDATE scheduled_exits SET cancelled_at = now()
        WHERE membership_id = $1 AND applied_at IS NULL AND cancelled_at IS NULL`,
      [member.id],
    );
    await leaveMember(client, member.id, { date: today, key: 'archived' }, actorId);
  }
  for (const studentId of archivedIds) {
    await logActivity(client, {
      organizationId,
      studentId,
      actorId,
      action: 'archived',
      payload: { reason: reason ?? null, note: note || null },
    });
  }
  return archivedIds;
}
