/**
 * Sifat nazoratchi dvigateli (prod qoidalar katalogi): qoidalar ma'lumotni tekshiradi va xatolarni
 * (topilmalarni) yozadi. Har yurishda: yangi xatolar qo'shiladi (rejimga qarab navbatga yoki
 * darhol xodimga), takrorlangani yangilanadi, endi topilmaydigan tuzatsa bo'ladigan xatolar
 * "fixed" bo'ladi. AI, qo'ng'iroq va Telegram talab qiladigan qoidalar ro'yxatda turadi —
 * integratsiya ulanmaguncha xato chiqarmaydi.
 */
import { query, queryOne } from '#src/db/pool.js';
import { addDays, lessonDates } from '#src/modules/billing/billing.js';
import { applyChanges, loadChanges } from '#src/modules/attendance/lessonChanges.js';
import {
  datesBetween,
  dayStatus,
  fromMinutes,
  loadContext,
  loadPeople,
} from '#src/modules/hr/davomat.engine.js';
import { todayIso } from '#src/utils/request.js';

const USER_NAME = `NULLIF(trim(u.first_name || ' ' || u.last_name), '')`;

/**
 * Qoidalar katalogi (prod tartibida). params — chegaralar: { key, default, unit }.
 * fixable: false — "Keyin tuzatib bo'lmaydi" (faqat ogohlantirish).
 */
export const RULES = [
  // Moliya
  {
    key: 'deduction_as_payment',
    category: 'finance',
    severity: 'danger',
    fixable: true,
    params: [{ key: 'days', default: 7, unit: 'days' }],
  },
  {
    key: 'payment_deleted_fast',
    category: 'finance',
    severity: 'danger',
    fixable: false,
    params: [
      { key: 'count', default: 3, unit: 'count' },
      { key: 'hours', default: 24, unit: 'hours' },
    ],
  },
  {
    key: 'payment_reduced',
    category: 'finance',
    severity: 'danger',
    fixable: false,
    params: [{ key: 'minutes', default: 10, unit: 'minutes' }],
  },
  {
    key: 'refund_no_reason',
    category: 'finance',
    severity: 'danger',
    fixable: true,
    params: [{ key: 'days', default: 30, unit: 'days' }],
  },
  {
    key: 'payment_backdated',
    category: 'finance',
    severity: 'warning',
    fixable: true,
    params: [{ key: 'days', default: 1, unit: 'days' }],
  },
  {
    key: 'card_no_proof',
    category: 'finance',
    severity: 'warning',
    fixable: true,
    params: [{ key: 'days', default: 7, unit: 'days' }],
  },
  // Davomat
  {
    key: 'attendance_missing',
    category: 'attendance',
    severity: 'danger',
    fixable: true,
    params: [{ key: 'hours', default: 24, unit: 'hours' }],
  },
  {
    key: 'teacher_late',
    category: 'attendance',
    severity: 'warning',
    fixable: false,
    params: [
      { key: 'minutes', default: 10, unit: 'minutes' },
      { key: 'days', default: 7, unit: 'days' },
    ],
  },
  {
    key: 'teacher_absent',
    category: 'attendance',
    severity: 'danger',
    fixable: false,
    params: [{ key: 'days', default: 7, unit: 'days' }],
  },
  {
    key: 'attendance_late',
    category: 'attendance',
    severity: 'warning',
    fixable: false,
    params: [{ key: 'count', default: 2, unit: 'count' }],
  },
  // Muddat
  {
    key: 'lead_unanswered',
    category: 'timeliness',
    severity: 'warning',
    fixable: true,
    params: [{ key: 'hours', default: 2, unit: 'hours' }],
  },
  {
    key: 'telegram_unanswered',
    category: 'timeliness',
    severity: 'warning',
    fixable: true,
    params: [{ key: 'minutes', default: 15, unit: 'minutes' }],
    needs: 'telegram',
  },
  {
    key: 'trial_expired',
    category: 'timeliness',
    severity: 'warning',
    fixable: true,
    params: [{ key: 'days', default: 0, unit: 'days' }],
  },
  // Ma'lumot
  { key: 'phone_missing', category: 'data', severity: 'info', fixable: true, params: [] },
  { key: 'lead_wrong_entry', category: 'data', severity: 'warning', fixable: true, params: [] },
  { key: 'lost_but_studying', category: 'data', severity: 'warning', fixable: true, params: [] },
  { key: 'group_incomplete', category: 'data', severity: 'info', fixable: true, params: [] },
  // Imlo va qo'ng'iroq (AI / telefoniya)
  {
    key: 'spelling',
    category: 'spelling',
    severity: 'info',
    fixable: true,
    params: [
      { key: 'days', default: 7, unit: 'days' },
      { key: 'limit', default: 200, unit: 'count' },
    ],
    needs: 'ai',
  },
  {
    key: 'call_critical',
    category: 'calls',
    severity: 'danger',
    fixable: false,
    params: [{ key: 'days', default: 7, unit: 'days' }],
    needs: 'calls',
  },
  {
    key: 'wrong_number_suspicious',
    category: 'calls',
    severity: 'warning',
    fixable: false,
    params: [{ key: 'days', default: 7, unit: 'days' }],
    needs: 'calls',
  },
];

export async function loadQualitySettings(org) {
  await query(`INSERT INTO quality_settings (organization_id) VALUES ($1) ON CONFLICT DO NOTHING`, [
    org,
  ]);
  return queryOne(`SELECT * FROM quality_settings WHERE organization_id = $1`, [org]);
}

/** Qoida sozlamasi: standartlar ustiga markaz o'zgarishlari */
export function ruleConfig(settings, rule) {
  const own = settings.rules?.[rule.key] ?? {};
  return {
    ...rule,
    enabled: own.enabled ?? true,
    severity: own.severity ?? rule.severity,
    mode: own.mode ?? 'manual',
    values: Object.fromEntries(
      rule.params.map((p) => [p.key, Number(own.params?.[p.key] ?? p.default)]),
    ),
    changed: Boolean(settings.rules?.[rule.key]),
  };
}

const EXITED = new Set(['left', 'transferred', 'completed']);
const dayIso = (timestamp) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TZ || 'Asia/Tashkent' }).format(
    new Date(timestamp),
  );
const userSubject = (id, name, role) =>
  id ? { subject_key: `u.${id}`, subject_name: name, subject_role: role } : {};

/* ---------- Moliya ---------- */

/** "Ayirib berilgan pullar" — undan keyin N kun ichida o'quvchi darsga kelgan bo'lsa */
async function deductionAsPayment(org, { days }) {
  const rows = await query(
    `SELECT tx.id, tx.amount, tx.date, tx.created_at, tx.created_by, s.id AS student_id, s.full_name, s.branch_id,
            ${USER_NAME} AS user_name, u.role
       FROM transactions tx JOIN students s ON s.id = tx.student_id LEFT JOIN users u ON u.id = tx.created_by
      WHERE tx.organization_id = $1 AND tx.deleted_at IS NULL AND tx.kind = 'deduction'
        AND EXISTS (SELECT 1 FROM attendance a WHERE a.student_id = tx.student_id AND a.status IN ('+', '1')
                     AND a.date > tx.date AND a.date <= tx.date + $2::int)`,
    [org, days],
  );
  return rows.map((r) => ({
    ...userSubject(r.created_by, r.user_name, r.role),
    branch_id: r.branch_id,
    entity_key: `tx:${r.id}`,
    entity_label: r.full_name,
    entity_link: `students/${r.student_id}`,
    occurred_at: r.created_at,
    evidence: { student: r.full_name, amount: Number(r.amount), date: r.date },
  }));
}

/** Bir xodim oxirgi 7 kunda kiritib, tez o'chirgan to'lovlar */
async function paymentDeletedFast(org, { count, hours }) {
  const rows = await query(
    `SELECT tx.created_by, ${USER_NAME} AS user_name, u.role, count(*)::int AS n, max(tx.deleted_at) AS last_at
       FROM transactions tx LEFT JOIN users u ON u.id = tx.created_by
      WHERE tx.organization_id = $1 AND tx.kind = 'payment' AND tx.deleted_at IS NOT NULL
        AND tx.deleted_at > now() - interval '7 days'
        AND tx.deleted_at - tx.created_at <= make_interval(hours => $2::int)
      GROUP BY tx.created_by, user_name, u.role HAVING count(*) >= $3`,
    [org, hours, count],
  );
  return rows.map((r) => ({
    ...userSubject(r.created_by, r.user_name, r.role),
    entity_key: `deleted:${r.created_by}:${dayIso(r.last_at)}`,
    entity_label: r.user_name ?? '—',
    entity_link: null,
    occurred_at: r.last_at,
    evidence: { count: r.n, hours },
  }));
}

/** To'lov summasi keyin (N daqiqadan keyin) kamaytirilgan */
async function paymentReduced(org, { minutes }) {
  const rows = await query(
    `SELECT tx.id, tx.amount, v.amount AS old_amount, v.created_at, v.actor_id, s.id AS student_id, s.full_name,
            s.branch_id, ${USER_NAME} AS user_name, u.role
       FROM transaction_versions v
       JOIN transactions tx ON tx.id = v.transaction_id AND tx.deleted_at IS NULL AND tx.kind = 'payment'
       JOIN students s ON s.id = tx.student_id
       LEFT JOIN users u ON u.id = v.actor_id
      WHERE tx.organization_id = $1 AND v.amount > tx.amount
        AND v.created_at - tx.created_at > make_interval(mins => $2::int)
        AND v.created_at > now() - interval '30 days'`,
    [org, minutes],
  );
  return rows.map((r) => ({
    ...userSubject(r.actor_id, r.user_name, r.role),
    branch_id: r.branch_id,
    entity_key: `reduced:${r.id}`,
    entity_label: r.full_name,
    entity_link: `students/${r.student_id}`,
    occurred_at: r.created_at,
    evidence: { student: r.full_name, old: Number(r.old_amount), amount: Number(r.amount) },
  }));
}

/** Qaytarim sababsiz yoki o'quvchi hali o'qiyapti */
async function refundNoReason(org, { days }) {
  const rows = await query(
    `SELECT tx.id, tx.amount, tx.date, tx.created_at, tx.created_by, tx.reason_id, s.id AS student_id, s.full_name,
            s.branch_id, ${USER_NAME} AS user_name, u.role,
            EXISTS (SELECT 1 FROM group_students m WHERE m.student_id = s.id AND m.status = 'studying') AS studying
       FROM transactions tx JOIN students s ON s.id = tx.student_id LEFT JOIN users u ON u.id = tx.created_by
      WHERE tx.organization_id = $1 AND tx.deleted_at IS NULL AND tx.kind = 'refund'
        AND tx.date >= current_date - $2::int`,
    [org, days],
  );
  return rows
    .filter((r) => !r.reason_id || r.studying)
    .map((r) => ({
      ...userSubject(r.created_by, r.user_name, r.role),
      branch_id: r.branch_id,
      entity_key: `refund:${r.id}`,
      entity_label: r.full_name,
      entity_link: `students/${r.student_id}`,
      occurred_at: r.created_at,
      evidence: {
        student: r.full_name,
        amount: Number(r.amount),
        reason: r.reason_id ? 'studying' : 'none',
      },
    }));
}

/** To'lov sanasi kiritilgan kundan N+ kun oldin */
async function paymentBackdated(org, { days }) {
  const rows = await query(
    `SELECT tx.id, tx.amount, tx.date, tx.created_at, tx.created_by, s.id AS student_id, s.full_name, s.branch_id,
            ${USER_NAME} AS user_name, u.role,
            ((tx.created_at AT TIME ZONE current_setting('TimeZone'))::date - tx.date) AS back
       FROM transactions tx JOIN students s ON s.id = tx.student_id LEFT JOIN users u ON u.id = tx.created_by
      WHERE tx.organization_id = $1 AND tx.deleted_at IS NULL AND tx.kind = 'payment'
        AND tx.created_at > now() - interval '60 days'
        AND (tx.created_at AT TIME ZONE current_setting('TimeZone'))::date - tx.date >= $2::int`,
    [org, Math.max(1, days)],
  );
  return rows.map((r) => ({
    ...userSubject(r.created_by, r.user_name, r.role),
    branch_id: r.branch_id,
    entity_key: `backdated:${r.id}`,
    entity_label: r.full_name,
    entity_link: `students/${r.student_id}`,
    occurred_at: r.created_at,
    evidence: { student: r.full_name, amount: Number(r.amount), date: r.date, back: r.back },
  }));
}

/** Naqd emas (karta / o'tkazma), lekin chek biriktirilmagan */
async function cardNoProof(org, { days }) {
  const rows = await query(
    `SELECT tx.id, tx.amount, tx.date, tx.created_at, tx.created_by, s.id AS student_id, s.full_name, s.branch_id,
            pm.name AS method, ${USER_NAME} AS user_name, u.role
       FROM transactions tx
       JOIN students s ON s.id = tx.student_id
       JOIN payment_methods pm ON pm.id = tx.payment_method_id
       LEFT JOIN users u ON u.id = tx.created_by
      WHERE tx.organization_id = $1 AND tx.deleted_at IS NULL AND tx.kind = 'payment'
        AND tx.date >= current_date - $2::int
        AND pm.name !~* '(naqd|нал|cash)'
        AND NOT EXISTS (SELECT 1 FROM payment_proofs p WHERE p.transaction_id = tx.id AND p.deleted_at IS NULL)`,
    [org, days],
  );
  return rows.map((r) => ({
    ...userSubject(r.created_by, r.user_name, r.role),
    branch_id: r.branch_id,
    entity_key: `proof:${r.id}`,
    entity_label: r.full_name,
    entity_link: `students/${r.student_id}`,
    occurred_at: r.created_at,
    evidence: { student: r.full_name, amount: Number(r.amount), method: r.method },
  }));
}

/* ---------- Davomat ---------- */

/** Dars bo'lgan, bekor qilinmagan, N soatdan keyin ham davomat belgilanmagan */
async function attendanceMissing(org, { hours }) {
  const now = new Date();
  const to = todayIso();
  const from = addDays(to, -30);
  const groups = await query(
    `SELECT g.id, g.name, g.days, g.start_date, g.end_date, g.start_time, g.branch_id, g.teacher_id,
            t.full_name AS teacher
       FROM groups g LEFT JOIN teachers t ON t.id = g.teacher_id
      WHERE g.organization_id = $1 AND g.status = 'active' AND g.start_time IS NOT NULL`,
    [org],
  );
  const result = [];
  for (const group of groups) {
    const changes = await loadChanges(group.id, from, to);
    const dates = [
      ...applyChanges(
        lessonDates(
          { days: group.days, group_start_date: group.start_date, group_end_date: group.end_date },
          from,
          to,
        ),
        changes,
        from,
        to,
      ),
    ].filter((date) => !changes.canceled.has(date));
    if (!dates.length) continue;
    const [members, marks] = await Promise.all([
      query(
        `SELECT m.student_id, m.status, m.enrolled_date, m.frozen_date, m.left_date
           FROM group_students m JOIN students s ON s.id = m.student_id AND NOT s.is_archived
          WHERE m.group_id = $1`,
        [group.id],
      ),
      query(
        `SELECT student_id, date FROM attendance WHERE group_id = $1 AND date BETWEEN $2 AND $3`,
        [group.id, from, to],
      ),
    ]);
    const marked = new Set(marks.map((m) => `${m.student_id}:${m.date}`));
    const [h, mi] = String(group.start_time).split(':').map(Number);
    for (const date of dates) {
      const [y, mo, d] = date.split('-').map(Number);
      const start = new Date(y, mo - 1, d, h, mi);
      if (now - start < hours * 3600 * 1000) continue;
      const expected = members.filter((m) => {
        const exit = EXITED.has(m.status)
          ? m.left_date
          : m.status === 'frozen'
            ? m.frozen_date
            : null;
        return m.enrolled_date <= date && (!exit || addDays(exit, -1) >= date);
      });
      const missing = expected.filter((m) => !marked.has(`${m.student_id}:${date}`)).length;
      if (!missing) continue;
      result.push({
        subject_key: group.teacher_id ? `t.${group.teacher_id}` : null,
        subject_name: group.teacher,
        subject_role: 'teacher',
        branch_id: group.branch_id,
        entity_key: `group:${group.id}:${date}`,
        entity_label: `${group.name} · ${date}`,
        entity_link: `groups/${group.id}`,
        occurred_at: start.toISOString(),
        evidence: { group: group.name, date, missing, expected: expected.length },
      });
    }
  }
  return result;
}

/** Ustozlar davomati (HR → Davomat): kechikish va kelmaslik, oxirgi N kun (bugunsiz) */
async function teacherDays(org, days) {
  const to = addDays(todayIso(), -1);
  const from = addDays(todayIso(), -days);
  const { people } = await loadPeople(org, { kind: 'teacher' });
  const ctx = await loadContext(org, people, from, to);
  const result = [];
  for (const person of people)
    for (const date of datesBetween(from, to))
      result.push({ person, date, day: dayStatus(person, date, ctx) });
  return result;
}

const lessonOf = (day) => (day.expected.blocks?.[0] ? day.expected.blocks[0].start : null);

async function teacherLate(org, { minutes, days }) {
  const rows = await teacherDays(org, days);
  return rows
    .filter(
      ({ day }) => day.expected.expected && day.in && day.arrival - day.expected.start > minutes,
    )
    .map(({ person, date, day }) => ({
      subject_key: person.user_id,
      subject_name: person.name,
      subject_role: 'teacher',
      branch_id: person.branch_id,
      entity_key: `tlate:${person.user_id}:${date}`,
      entity_label: `${person.name} · ${date}`,
      entity_link: 'hr/davomat/journal',
      occurred_at: day.in.at,
      evidence: {
        date,
        lesson: lessonOf(day),
        expected: fromMinutes(day.expected.start),
        arrived: fromMinutes(day.arrival),
        late: day.arrival - day.expected.start,
      },
    }));
}

async function teacherAbsent(org, { days }) {
  const rows = await teacherDays(org, days);
  return rows
    .filter(({ day }) => day.status === 'absent')
    .map(({ person, date, day }) => {
      const lesson = lessonOf(day);
      const [y, mo, d] = date.split('-').map(Number);
      const [h, mi] = (lesson ?? '00:00').split(':').map(Number);
      return {
        subject_key: person.user_id,
        subject_name: person.name,
        subject_role: 'teacher',
        branch_id: person.branch_id,
        entity_key: `tabsent:${person.user_id}:${date}`,
        entity_label: `${person.name} · ${date}`,
        entity_link: 'hr/davomat/journal',
        occurred_at: new Date(y, mo - 1, d, h, mi).toISOString(),
        evidence: { date, lesson, lessons: day.expected.lessons ?? 1 },
      };
    });
}

/** Bir kishi oxirgi 7 kunda N+ darsning davomatini dars kunidan keyin belgilagan */
async function attendanceLate(org, { count }) {
  const rows = await query(
    `SELECT a.marked_by, ${USER_NAME} AS user_name, u.role, a.group_id, g.name, g.branch_id, a.date,
            min(a.marked_at) AS marked_at
       FROM attendance a JOIN groups g ON g.id = a.group_id LEFT JOIN users u ON u.id = a.marked_by
      WHERE a.organization_id = $1 AND a.marked_at > now() - interval '7 days'
        AND (a.marked_at AT TIME ZONE current_setting('TimeZone'))::date > a.date
      GROUP BY a.marked_by, user_name, u.role, a.group_id, g.name, g.branch_id, a.date`,
    [org],
  );
  const byUser = new Map();
  for (const row of rows) byUser.set(row.marked_by, [...(byUser.get(row.marked_by) ?? []), row]);
  const result = [];
  for (const [userId, list] of byUser) {
    if (list.length < count) continue;
    for (const row of list)
      result.push({
        ...userSubject(userId, row.user_name, row.role),
        branch_id: row.branch_id,
        entity_key: `alate:${row.group_id}:${row.date}`,
        entity_label: `${row.name} · ${row.date}`,
        entity_link: `groups/${row.group_id}`,
        occurred_at: row.marked_at,
        evidence: { group: row.name, date: row.date },
      });
  }
  return result;
}

/* ---------- Muddat ---------- */

/** Yangi lidga N soat ichida hech qanday amal yo'q */
async function leadUnanswered(org, { hours }) {
  const rows = await query(
    `SELECT l.id, l.full_name, l.pipeline_id, l.branch_id, l.created_at, l.responsible_id,
            ${USER_NAME} AS user_name, u.role
       FROM leads l LEFT JOIN users u ON u.id = l.responsible_id
      WHERE l.organization_id = $1 AND l.deleted_at IS NULL AND l.status = 'open'
        AND l.created_at < now() - make_interval(hours => $2::int)
        AND l.created_at > now() - interval '30 days'
        AND NOT EXISTS (SELECT 1 FROM lead_notes n WHERE n.lead_id = l.id)
        AND NOT EXISTS (SELECT 1 FROM lead_tasks t WHERE t.lead_id = l.id)
        AND NOT EXISTS (SELECT 1 FROM lead_events e WHERE e.lead_id = l.id AND e.created_at > l.created_at + interval '1 minute')`,
    [org, hours],
  );
  return rows.map((r) => ({
    ...userSubject(r.responsible_id, r.user_name, r.role),
    branch_id: r.branch_id,
    entity_key: `lead:${r.id}`,
    entity_label: r.full_name,
    entity_link: `sales/pipelines/${r.pipeline_id}/leads/${r.id}`,
    occurred_at: r.created_at,
    evidence: { lead: r.full_name, hours },
  }));
}

/** Sinov darslari tugagan, keyingi dars kuni kelgan — na faollashtirilgan, na chiqarilgan */
async function trialExpired(org, { days }) {
  const today = todayIso();
  const rows = await query(
    `SELECT m.id, m.student_id, m.enrolled_date, m.trial_date, s.full_name, g.id AS group_id, g.name AS group_name,
            g.days, g.start_date, g.end_date, g.branch_id, g.teacher_id, t.full_name AS teacher
       FROM group_students m JOIN students s ON s.id = m.student_id AND NOT s.is_archived
       JOIN groups g ON g.id = m.group_id LEFT JOIN teachers t ON t.id = g.teacher_id
      WHERE g.organization_id = $1 AND m.status = 'trial'`,
    [org],
  );
  const result = [];
  for (const r of rows) {
    const start = r.trial_date ?? r.enrolled_date;
    if (!start || start > today) continue;
    const changes = await loadChanges(r.group_id, start, today);
    const dates = [
      ...applyChanges(
        lessonDates(
          { days: r.days, group_start_date: r.start_date, group_end_date: r.end_date },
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
    // Limit — 1 ta sinov darsi; keyingi dars kuni kelgan va undan beri N kun o'tgan
    if (dates.length < 2 || addDays(dates[1], days) > today) continue;
    result.push({
      subject_key: r.teacher_id ? `t.${r.teacher_id}` : null,
      subject_name: r.teacher,
      subject_role: 'teacher',
      branch_id: r.branch_id,
      entity_key: `trial:${r.id}`,
      entity_label: r.full_name,
      entity_link: `students/${r.student_id}`,
      occurred_at: dates[1],
      evidence: { student: r.full_name, group: r.group_name, lessons: 1 },
    });
  }
  return result;
}

/* ---------- Ma'lumot ---------- */

async function phoneMissing(org) {
  const rows = await query(
    `SELECT s.id, s.full_name, s.phone_number, s.branch_id FROM students s
      WHERE s.organization_id = $1 AND NOT s.is_archived
        AND EXISTS (SELECT 1 FROM group_students m WHERE m.student_id = s.id AND m.status IN ('studying', 'trial'))
        AND (s.phone_number IS NULL OR s.phone_number !~ '^\\+998[0-9]{9}$')`,
    [org],
  );
  return rows.map((r) => ({
    branch_id: r.branch_id,
    entity_key: `phone:${r.id}`,
    entity_label: r.full_name,
    entity_link: `students/${r.id}`,
    occurred_at: null,
    evidence: { student: r.full_name, phone: r.phone_number ?? '' },
  }));
}

async function leadWrongEntry(org) {
  const rows = await query(
    `SELECT l.id, l.full_name, l.pipeline_id, l.branch_id, l.updated_at, l.responsible_id, ${USER_NAME} AS user_name, u.role
       FROM leads l LEFT JOIN users u ON u.id = l.responsible_id
      WHERE l.organization_id = $1 AND l.deleted_at IS NULL AND l.status = 'lost'
        AND l.lost_reason ~* '(noto.?g.?ri kiritil|неверно|wrong entry)'`,
    [org],
  );
  return rows.map((r) => ({
    ...userSubject(r.responsible_id, r.user_name, r.role),
    branch_id: r.branch_id,
    entity_key: `wrong:${r.id}`,
    entity_label: r.full_name,
    entity_link: `sales/pipelines/${r.pipeline_id}/leads/${r.id}`,
    occurred_at: r.updated_at,
    evidence: { lead: r.full_name },
  }));
}

async function lostButStudying(org) {
  const rows = await query(
    `SELECT l.id, l.full_name, l.pipeline_id, l.branch_id, l.updated_at, l.responsible_id, ${USER_NAME} AS user_name, u.role
       FROM leads l LEFT JOIN users u ON u.id = l.responsible_id
      WHERE l.organization_id = $1 AND l.deleted_at IS NULL AND l.status = 'lost' AND l.student_id IS NOT NULL
        AND EXISTS (SELECT 1 FROM group_students m WHERE m.student_id = l.student_id AND m.status = 'studying')`,
    [org],
  );
  return rows.map((r) => ({
    ...userSubject(r.responsible_id, r.user_name, r.role),
    branch_id: r.branch_id,
    entity_key: `lost:${r.id}`,
    entity_label: r.full_name,
    entity_link: `sales/pipelines/${r.pipeline_id}/leads/${r.id}`,
    occurred_at: r.updated_at,
    evidence: { lead: r.full_name },
  }));
}

async function groupIncomplete(org) {
  const rows = await query(
    `SELECT id, name, branch_id, teacher_id, room_id, days FROM groups
      WHERE organization_id = $1 AND status = 'active'
        AND (teacher_id IS NULL OR room_id IS NULL OR coalesce(array_length(days, 1), 0) = 0)`,
    [org],
  );
  return rows.map((g) => ({
    branch_id: g.branch_id,
    entity_key: `group:${g.id}`,
    entity_label: g.name,
    entity_link: `groups/${g.id}`,
    occurred_at: null,
    evidence: {
      group: g.name,
      missing: [!g.teacher_id && 'teacher', !g.room_id && 'room', !g.days?.length && 'days'].filter(
        Boolean,
      ),
    },
  }));
}

const CHECKS = {
  deduction_as_payment: deductionAsPayment,
  payment_deleted_fast: paymentDeletedFast,
  payment_reduced: paymentReduced,
  refund_no_reason: refundNoReason,
  payment_backdated: paymentBackdated,
  card_no_proof: cardNoProof,
  attendance_missing: attendanceMissing,
  teacher_late: teacherLate,
  teacher_absent: teacherAbsent,
  attendance_late: attendanceLate,
  lead_unanswered: leadUnanswered,
  trial_expired: trialExpired,
  phone_missing: phoneMissing,
  lead_wrong_entry: leadWrongEntry,
  lost_but_studying: lostButStudying,
  group_incomplete: groupIncomplete,
};

/** Rejim bo'yicha yangi xato holati: Qo'lda — navbat, Yarim — faqat muhim navbatda, Avto — darhol */
const initialStatus = (mode, severity) =>
  mode === 'auto'
    ? 'open'
    : mode === 'semi'
      ? severity === 'danger'
        ? 'queued'
        : 'open'
      : 'queued';

/** Qoidalarni yuritadi: { created, updated, resolved } */
export async function runQuality(org) {
  const settings = await loadQualitySettings(org);
  const found = [];
  for (const rule of RULES) {
    const config = ruleConfig(settings, rule);
    if (!config.enabled || !CHECKS[rule.key]) continue;
    const items = await CHECKS[rule.key](org, config.values);
    found.push(
      ...items.map((item) => ({
        ...item,
        rule_key: rule.key,
        category: rule.category,
        severity: config.severity,
        fixable: rule.fixable,
        mode: config.mode,
      })),
    );
  }
  const key = (row) => `${row.rule_key}|${row.entity_key}`;
  const [active, closed] = await Promise.all([
    query(
      `SELECT id, rule_key, entity_key, fixable FROM quality_findings
        WHERE organization_id = $1 AND status IN ('queued', 'open')`,
      [org],
    ),
    query(
      `SELECT rule_key, entity_key FROM quality_findings
        WHERE organization_id = $1 AND status IN ('unfixable', 'dismissed')`,
      [org],
    ),
  ]);
  const activeBy = new Map(active.map((row) => [key(row), row]));
  const closedSet = new Set(closed.map(key));
  const foundKeys = new Set(found.map(key));
  let created = 0;
  let updated = 0;
  for (const item of found) {
    const existing = activeBy.get(key(item));
    if (existing) {
      await query(
        `UPDATE quality_findings SET last_seen = now(), evidence = $2, entity_label = $3, severity = $4,
           subject_key = $5, subject_name = $6, subject_role = $7 WHERE id = $1`,
        [
          existing.id,
          JSON.stringify(item.evidence),
          item.entity_label,
          item.severity,
          item.subject_key ?? null,
          item.subject_name ?? null,
          item.subject_role ?? null,
        ],
      );
      updated += 1;
      continue;
    }
    // "Xato emas" yoki "Tuzatib bo'lmaydi" deb yopilgan xato qayta ochilmaydi
    if (closedSet.has(key(item))) continue;
    await query(
      `INSERT INTO quality_findings (organization_id, branch_id, rule_key, category, severity, subject_key,
         subject_name, subject_role, entity_key, entity_label, entity_link, occurred_at, evidence, fixable, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
      [
        org,
        item.branch_id ?? null,
        item.rule_key,
        item.category,
        item.severity,
        item.subject_key ?? null,
        item.subject_name ?? null,
        item.subject_role ?? null,
        item.entity_key,
        item.entity_label,
        item.entity_link ?? null,
        item.occurred_at ?? null,
        JSON.stringify(item.evidence),
        item.fixable,
        initialStatus(item.mode, item.severity),
      ],
    );
    created += 1;
  }
  // Endi topilmayotgan (tuzatilgan) xatolar — tizim o'zi yopadi; navbatdagisi tasdiqsiz yo'qoladi
  const gone = active.filter((row) => row.fixable && !foundKeys.has(key(row)));
  if (gone.length) {
    await query(
      `UPDATE quality_findings SET status = 'fixed', resolved_at = now(), resolved_kind = 'system'
        WHERE id = ANY($1::uuid[])`,
      [gone.map((row) => row.id)],
    );
  }
  await query(`UPDATE quality_settings SET last_run_at = now() WHERE organization_id = $1`, [org]);
  return { created, updated, resolved: gone.length };
}

/** Bosh sahifa va hisobot uchun sonlar: ochiq, shu oyda tuzatilgan / tuzatib bo'lmaydi, navbat */
export async function qualityCounts(org, { branch = null, from, to }) {
  return queryOne(
    `SELECT count(*) FILTER (WHERE status = 'open')::int AS open,
            count(*) FILTER (WHERE status = 'open' AND severity = 'danger')::int AS danger,
            count(*) FILTER (WHERE status = 'queued')::int AS queued,
            count(*) FILTER (WHERE status = 'fixed' AND resolved_at::date BETWEEN $3 AND $4)::int AS fixed,
            count(*) FILTER (WHERE status = 'unfixable' AND resolved_at::date BETWEEN $3 AND $4)::int AS unfixable,
            count(*) FILTER (WHERE status = 'open' AND first_seen::date < $3)::int AS carried
       FROM quality_findings
      WHERE organization_id = $1 AND ($2::uuid IS NULL OR branch_id = $2)`,
    [org, branch, from, to],
  );
}

/** Soatlik avtomatik tekshiruv (server ichida) */
export function startQualityScheduler() {
  const tick = async () => {
    try {
      const orgs = await query(`SELECT id FROM organizations`);
      for (const org of orgs) await runQuality(org.id);
    } catch (error) {
      console.error('quality run failed', error);
    }
  };
  setTimeout(tick, 20_000);
  return setInterval(tick, 60 * 60 * 1000);
}
