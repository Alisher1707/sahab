import { pool, query } from '#src/db/pool.js';
import { todayIso } from '#src/utils/request.js';
import { recordVersion, rememberOriginal } from '#src/modules/finance/history.js';

/**
 * Oylik yechuvlar (prod "Hisobdan yechish"):
 *  - talaba faollashganda joriy oy uchun qolgan darslar soniga qarab yechiladi;
 *  - har oy boshida o'qiyotganlarning to'liq oyi yechiladi (kunlik tekshiruv, takrorlanmaydi);
 *  - muzlatish / chiqishda yechuv chiqish sanasigacha bo'lgan darslarga qayta hisoblanadi;
 *  - narx: guruh narxi (bo'lmasa kurs narxi), oy davomida amal qilgan chegirma bilan.
 * Summa = oylik narx × (davrdagi darslar / oydagi barcha darslar).
 */

const pad = (n) => String(n).padStart(2, '0');
const iso = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parse = (value) => {
  const [y, m, d] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const periodOf = (dateIso) => dateIso.slice(0, 7);
export const monthStart = (period) => `${period}-01`;
export function monthEnd(period) {
  const [y, m] = period.split('-').map(Number);
  return iso(new Date(y, m, 0));
}
export const addDays = (dateIso, days) => {
  const date = parse(dateIso);
  date.setDate(date.getDate() + days);
  return iso(date);
};
const maxIso = (...values) => values.filter(Boolean).sort().at(-1);
const minIso = (...values) => values.filter(Boolean).sort()[0];

/** ISO hafta kuni: 1 — dushanba ... 7 — yakshanba */
const isoWeekday = (date) => ((date.getDay() + 6) % 7) + 1;

/** [from, to] oralig'idagi dars sanalari (guruh jadvali bo'yicha, guruh muddati ichida) */
export function lessonDates(member, from, to) {
  const days = new Set(member.days ?? []);
  if (!days.size) return [];
  const start = maxIso(from, member.group_start_date);
  const end = minIso(to, member.group_end_date);
  if (!start || !end || start > end) return [];
  const result = [];
  for (let date = parse(start); iso(date) <= end; date.setDate(date.getDate() + 1)) {
    if (days.has(isoWeekday(date))) result.push(iso(date));
  }
  return result;
}

/** Oy uchun narx (chegirma bilan). Chegirma oyning biror kunida amal qilsa — qo'llanadi */
export function monthlyPrice(member, period) {
  const base = Number(member.price || member.course_price || 0);
  const discount = member.discount;
  if (!discount) return base;
  const start = monthStart(period);
  const end = monthEnd(period);
  const active =
    (!discount.start_date || discount.start_date <= end) &&
    (!discount.end_date || discount.end_date >= start);
  if (!active) return base;
  if (discount.kind === 'percent') return Math.round((base * (100 - discount.value)) / 100);
  return Number(discount.value);
}

/** Oy ichidagi [from, to] davr uchun yechuv: { lessons, total, amount, price } */
export function chargeFor(member, period, from = monthStart(period), to = monthEnd(period)) {
  const all = lessonDates(member, monthStart(period), monthEnd(period));
  const counted = lessonDates(
    member,
    maxIso(from, monthStart(period)),
    minIso(to, monthEnd(period)),
  );
  const price = monthlyPrice(member, period);
  const amount = all.length ? Math.round((price * counted.length) / all.length) : 0;
  return { lessons: counted.length, total: all.length, amount, price };
}

/** A'zolik ma'lumotlari (jadval, narx, chegirma) — yechuvlarni hisoblash uchun */
export const MEMBER_SQL = `
  SELECT m.id, m.group_id, m.student_id, m.status, m.enrolled_date, m.activated_date, m.charge_from,
         m.frozen_date, m.left_date, g.name AS group_name, g.branch_id, g.organization_id,
         g.days, g.start_date AS group_start_date, g.end_date AS group_end_date, g.price,
         c.price AS course_price, s.full_name AS student_name,
         (SELECT json_build_object('kind', d.kind, 'value', d.value, 'start_date', d.start_date,
                                   'end_date', d.end_date)
            FROM discounts d
           WHERE d.student_id = m.student_id AND d.group_id = m.group_id AND d.deleted_at IS NULL
             AND d.is_active
           ORDER BY d.created_at DESC LIMIT 1) AS discount
    FROM group_students m
    JOIN groups g ON g.id = m.group_id
    JOIN students s ON s.id = m.student_id
    LEFT JOIN courses c ON c.id = g.course_id`;

export async function loadMember(client, membershipId) {
  const { rows } = await client.query(`${MEMBER_SQL} WHERE m.id = $1`, [membershipId]);
  return rows[0] ?? null;
}

const MONTH_NAMES = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];
const chargeComment = (period) => `${MONTH_NAMES[Number(period.slice(5, 7)) - 1]} oyi uchun`;

async function existingCharge(client, membershipId, period) {
  const { rows } = await client.query(
    `SELECT id, amount, lessons FROM transactions
      WHERE membership_id = $1 AND period = $2 AND kind = 'charge' AND deleted_at IS NULL`,
    [membershipId, period],
  );
  return rows[0] ?? null;
}

/**
 * [from, oy oxiri] uchun yechuv qo'shadi: oy uchun yechuv bo'lmasa — yangisi, bo'lsa (masalan,
 * muzlatishdan qaytganda) — mavjudiga qo'shiladi. Yechilgan summani qaytaradi.
 */
export async function chargeFrom(client, member, from, actorId = null) {
  const period = periodOf(from);
  const part = chargeFor(member, period, from);
  if (!part.lessons) return 0;
  const existing = await existingCharge(client, member.id, period);
  if (existing) {
    await rememberOriginal(client, existing.id);
    await client.query(
      'UPDATE transactions SET amount = amount + $2, lessons = COALESCE(lessons, 0) + $3 WHERE id = $1',
      [existing.id, part.amount, part.lessons],
    );
    await recordVersion(client, existing.id, 'recalc', actorId);
    return part.amount;
  }
  await client.query(
    `INSERT INTO transactions (organization_id, branch_id, student_id, group_id, membership_id,
                               kind, amount, period, lessons, date, comment, created_by)
     VALUES ($1, $2, $3, $4, $5, 'charge', $6, $7, $8, $9, $10, $11)`,
    [
      member.organization_id,
      member.branch_id,
      member.student_id,
      member.group_id,
      member.id,
      part.amount,
      period,
      part.lessons,
      maxIso(from, monthStart(period)),
      chargeComment(period),
      actorId,
    ],
  );
  return part.amount;
}

/**
 * Chiqish (muzlatish / guruhdan chiqish) sanasidan boshlab joriy oy yechuvini kamaytiradi:
 * `date` va undan keyingi darslar uchun yechilgan summa balansga qaytadi.
 */
export async function recalcOnExit(client, member, date, actorId = null) {
  const period = periodOf(date);
  const existing = await existingCharge(client, member.id, period);
  if (!existing) return 0;
  const refund = chargeFor(member, period, date);
  const amount = Math.min(refund.amount, existing.amount);
  const lessons = Math.min(refund.lessons, existing.lessons ?? refund.lessons);
  if (!amount) return 0;
  await rememberOriginal(client, existing.id);
  await client.query(
    'UPDATE transactions SET amount = amount - $2, lessons = GREATEST(COALESCE(lessons, 0) - $3, 0) WHERE id = $1',
    [existing.id, amount, lessons],
  );
  await recordVersion(client, existing.id, 'recalc', actorId);
  return amount;
}

/** Qayta hisoblash oldindan ko'rinishi (prod recalc-preview) */
export async function recalcPreview(member, date) {
  const client = await pool.connect();
  try {
    const period = periodOf(date);
    const existing = await existingCharge(client, member.id, period);
    const refund = existing ? chargeFor(member, period, date) : { amount: 0, lessons: 0 };
    return {
      has_charge: Boolean(existing),
      charged: existing?.amount ?? 0,
      lessons: refund.lessons,
      refund: Math.min(refund.amount, existing?.amount ?? 0),
    };
  } finally {
    client.release();
  }
}

/** Faollashtirish oldindan ko'rinishi: bitta a'zolik uchun qancha yechiladi */
export function activationPreview(member, activeFrom) {
  const today = todayIso();
  const from = activeFrom || today;
  const period = periodOf(from);
  const part = chargeFor(member, period, from);
  return {
    student_group_id: member.id,
    group_id: member.group_id,
    group_name: member.group_name,
    lessons: part.lessons,
    total: part.amount,
    full_month: from <= monthStart(period),
    price: part.price,
    charge_on: from > today ? from : null,
  };
}

/**
 * Kunlik tekshiruv (takrorlanmaydi): muddati kelgan rejalashtirilgan chiqishlarni bajaradi
 * va o'qiyotganlar uchun joriy oy yechuvini yaratadi.
 */
export async function runDailyBilling() {
  const today = todayIso();
  const period = periodOf(today);
  const { applyScheduledExit } = await import('./scheduledExits.js');

  const due = await query(
    `SELECT id FROM scheduled_exits
      WHERE applied_at IS NULL AND cancelled_at IS NULL AND date <= $1 ORDER BY date`,
    [today],
  );
  for (const row of due) await applyScheduledExit(row.id);

  // Kelajak sanadan faollashtirilganlar: sanasi kelganda yechiladi
  const pending = await query(
    `${MEMBER_SQL}
      WHERE m.status = 'studying' AND m.charge_from <= $1`,
    [today],
  );
  for (const member of pending) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        'UPDATE group_students SET charge_from = NULL WHERE id = $1 AND charge_from IS NOT NULL RETURNING id',
        [member.id],
      );
      if (rows.length) await chargeFrom(client, member, member.charge_from);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  const members = await query(
    `${MEMBER_SQL}
      WHERE m.status = 'studying' AND m.activated_date <= $1 AND g.status = 'active'
        AND m.charge_from IS NULL
        AND NOT EXISTS (SELECT 1 FROM transactions t WHERE t.membership_id = m.id
                          AND t.period = $2 AND t.kind = 'charge' AND t.deleted_at IS NULL)`,
    [today, period],
  );
  const client = await pool.connect();
  try {
    for (const member of members) {
      await client.query('BEGIN');
      await chargeFrom(client, member, maxIso(member.activated_date, monthStart(period)));
      await client.query('COMMIT');
    }
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  return { charged: members.length, exits: due.length };
}

/** Server ishga tushganda va har soatda (oy almashishi va rejalarni o'tkazib yubormaslik uchun) */
export function startBillingScheduler() {
  const run = () => runDailyBilling().catch((error) => console.error('[billing]', error.message));
  run();
  return setInterval(run, 60 * 60 * 1000);
}

/**
 * Chegirma qo'shilgan / o'zgargan / o'chirilganda joriy oy yechuvini yangi narx bo'yicha
 * qayta hisoblaydi (yechilgan darslar soni o'zgarmaydi). Farqni qaytaradi.
 */
export async function recalcCurrentCharge(client, membershipId, actorId = null) {
  const member = await loadMember(client, membershipId);
  if (!member) return 0;
  const period = periodOf(todayIso());
  const existing = await existingCharge(client, member.id, period);
  if (!existing?.lessons) return 0;
  const all = lessonDates(member, monthStart(period), monthEnd(period)).length;
  if (!all) return 0;
  const amount = Math.round((monthlyPrice(member, period) * existing.lessons) / all);
  const diff = amount - Number(existing.amount);
  if (!diff) return 0;
  await rememberOriginal(client, existing.id);
  await client.query('UPDATE transactions SET amount = $2 WHERE id = $1', [existing.id, amount]);
  await recordVersion(client, existing.id, 'recalc', actorId);
  return diff;
}
