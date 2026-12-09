/**
 * Bosh sahifa kartalari — prod ta'riflari bo'yicha (common:dashboard.info.*):
 * o'rinlar (guruhdagi a'zolik) va o'quvchilar alohida sanaladi, oy — tanlangan oy.
 */
import { query } from '#src/db/pool.js';
import { lessonDates } from '#src/modules/billing/billing.js';
import { applyChanges, loadChanges } from '#src/modules/attendance/lessonChanges.js';
import { todayIso } from '#src/utils/request.js';

/** Sinov darslari limiti va "ketma-ket kelmagan" chegarasi (prod standartlari) */
export const TRIAL_LESSONS = 1;
export const ABSENT_STREAK = 3;

const inRange = (date, from, to) => Boolean(date) && date >= from && date <= to;

export async function dashboardStats(org, branch, from, to) {
  const today = todayIso();
  const [members, balances, payments, marks] = await Promise.all([
    query(
      `SELECT m.id, m.student_id, m.group_id, m.status, m.enrolled_date, m.trial_date, m.activated_date,
              m.frozen_date, m.left_date, g.status AS group_status, g.days, g.start_date, g.end_date,
              s.joined_date, s.created_at
         FROM group_students m
         JOIN groups g ON g.id = m.group_id
         JOIN students s ON s.id = m.student_id AND NOT s.is_archived
        WHERE g.organization_id = $1 AND ($2::uuid IS NULL OR g.branch_id = $2)`,
      [org, branch],
    ),
    // Har bir o'quvchi × guruh hisobi; joriy oy yechuvlari alohida (eski qarz uchun)
    query(
      `SELECT tx.student_id, tx.group_id,
              sum(CASE WHEN tx.kind IN ('payment', 'transfer_in') THEN tx.amount ELSE -tx.amount END) AS balance,
              sum(CASE WHEN tx.kind = 'charge' AND tx.date BETWEEN $2 AND $3 THEN tx.amount ELSE 0 END) AS month_charge
         FROM transactions tx WHERE tx.organization_id = $1 AND tx.deleted_at IS NULL
        GROUP BY tx.student_id, tx.group_id`,
      [org, from, to],
    ),
    query(
      `SELECT DISTINCT student_id FROM transactions
        WHERE organization_id = $1 AND deleted_at IS NULL AND kind = 'payment' AND date BETWEEN $2 AND $3`,
      [org, from, to],
    ),
    query(
      `SELECT a.student_id, a.group_id, a.status FROM attendance a
        WHERE a.organization_id = $1 ORDER BY a.date DESC`,
      [org],
    ),
  ]);
  const studentIds = new Set(members.map((m) => m.student_id));
  const studying = members.filter((m) => m.status === 'studying');
  const studyingStudents = new Set(studying.map((m) => m.student_id));

  // O'quvchi qarzlari: birorta guruhda manfiy hisob
  const debtorSet = new Set();
  const oldDebtorSet = new Set();
  for (const row of balances) {
    if (!studentIds.has(row.student_id)) continue;
    const balance = Number(row.balance);
    if (balance < 0) debtorSet.add(row.student_id);
    if (balance + Number(row.month_charge) < 0) oldDebtorSet.add(row.student_id);
  }
  const paidSet = new Set(payments.map((p) => p.student_id));

  // Birinchi faollashish sanasi (sinov hisobga olinmaydi)
  const firstActivation = new Map();
  for (const m of members) {
    if (!m.activated_date) continue;
    const current = firstActivation.get(m.student_id);
    if (!current || m.activated_date < current) firstActivation.set(m.student_id, m.activated_date);
  }
  const joined = [...firstActivation.entries()]
    .filter(([id, date]) => inRange(date, from, to) && studyingStudents.has(id))
    .map(([id]) => id);
  // Markazga shu oy qo'shilganlar (o'quvchi sanasi bo'yicha)
  const newStudents = new Set(
    members
      .filter((m) => inRange(m.joined_date ?? String(m.created_at).slice(0, 10), from, to))
      .map((m) => m.student_id),
  );

  // Sinov muddati o'tgan: limit darslar o'tib, keyingi dars kuni ham kelgan, qaror yo'q
  let trialExpired = 0;
  for (const m of members.filter((x) => x.status === 'trial')) {
    const start = m.trial_date ?? m.enrolled_date;
    if (!start || start > today) continue;
    const changes = await loadChanges(m.group_id, start, today);
    const dates = [
      ...applyChanges(
        lessonDates(
          { days: m.days, group_start_date: m.start_date, group_end_date: m.end_date },
          start,
          today,
        ),
        changes,
        start,
        today,
      ),
    ]
      .filter((d) => !changes.canceled.has(d))
      .sort();
    if (dates.length > TRIAL_LESSONS) trialExpired += 1;
  }

  // Ketma-ket 3 darsga kelmagan faol o'quvchilar (sababli ham kiradi)
  const streak = new Map();
  for (const mark of marks) {
    const key = `${mark.student_id}:${mark.group_id}`;
    const state = streak.get(key) ?? { count: 0, done: false };
    if (state.done) continue;
    if (mark.status === '-' || mark.status === '0') state.count += 1;
    else state.done = true;
    streak.set(key, state);
  }
  const notAttending = new Set(
    studying
      .filter((m) => (streak.get(`${m.student_id}:${m.group_id}`)?.count ?? 0) >= ABSENT_STREAK)
      .map((m) => m.student_id),
  );

  const leftThisMonth = members.filter(
    (m) => m.status === 'left' && inRange(m.left_date, from, to),
  );
  const leftStudents = new Set(leftThisMonth.map((m) => m.student_id));
  const everLeftBefore = (studentId, date) =>
    members.some(
      (m) => m.student_id === studentId && m.status === 'left' && m.left_date && m.left_date < date,
    );

  const activeGroupIds = new Set(
    studying
      .filter((m) => !['archived', 'finished'].includes(m.group_status))
      .map((m) => m.group_id),
  );

  return {
    activeGroups: activeGroupIds.size,
    activeStudents: studying.length,
    paidThisMonth: [...paidSet].filter((id) => studentIds.has(id) && !debtorSet.has(id)).length,
    debtors: debtorSet.size,
    oldDebtors: oldDebtorSet.size,
    joinedThisMonth: joined.length,
    newDebtors: [...newStudents].filter((id) => debtorSet.has(id)).length,
    trial: members.filter((m) => m.status === 'trial').length,
    trialExpired,
    notAttending: notAttending.size,
    frozen: new Set(members.filter((m) => m.status === 'frozen').map((m) => m.student_id)).size,
    leftFromActive: leftThisMonth.filter((m) => m.activated_date).length,
    leftFromTrial: leftThisMonth.filter((m) => !m.activated_date).length,
    leftButActive: [...leftStudents].filter((id) => studyingStudents.has(id)).length,
    restoredFromFrozen: studying.filter(
      (m) =>
        m.frozen_date && inRange(m.activated_date, from, to) && m.frozen_date < m.activated_date,
    ).length,
    restoredFromArchive: new Set(
      studying
        .filter(
          (m) =>
            inRange(m.activated_date, from, to) && everLeftBefore(m.student_id, m.activated_date),
        )
        .map((m) => m.student_id),
    ).size,
  };
}
