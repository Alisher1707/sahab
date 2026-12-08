/**
 * Davomat (prod `/management/attendance/`): "+" keldi, "1" kechikdi, "-" kelmadi, "0" sababli.
 * Talaba sahifasidagi oylik lenta — `GET /management/students/:id/attendance/?group_id&month`.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import {
  addDays,
  lessonDates,
  monthEnd,
  monthStart,
  periodOf,
} from '#src/modules/billing/billing.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { isUuid, todayIso } from '#src/utils/request.js';

import { applyChanges, isLessonDay, loadChanges } from './lessonChanges.js';

export const STATUSES = ['+', '1', '-', '0'];
const EXITED = new Set(['left', 'transferred', 'completed']);

const MEMBER_SQL = `
  SELECT m.id, m.group_id, m.student_id, m.status, m.enrolled_date, m.frozen_date, m.left_date,
         m.custom_days, g.days, g.start_date AS group_start_date, g.end_date AS group_end_date,
         g.organization_id
    FROM group_students m
    JOIN groups g ON g.id = m.group_id
    JOIN students s ON s.id = m.student_id`;

async function findMember(organizationId, studentId, groupId) {
  return queryOne(
    `${MEMBER_SQL}
      WHERE s.organization_id = $1 AND m.student_id = $2 AND m.group_id = $3`,
    [organizationId, studentId, groupId],
  );
}

/** A'zolik davri: [qo'shilgan sana, chiqish/muzlatish sanasidan oldingi kun] */
function memberWindow(member) {
  const exit = EXITED.has(member.status)
    ? member.left_date
    : member.status === 'frozen'
      ? member.frozen_date
      : null;
  return { from: member.enrolled_date, to: exit ? addDays(exit, -1) : null };
}

const scheduleOf = (member) => ({
  ...member,
  days: member.custom_days?.length ? member.custom_days : member.days,
});

function inWindow(window, date) {
  return date >= window.from && (!window.to || date <= window.to);
}

/**
 * Sanani tekshiradi: kelajak emas, a'zolik davrida, dars bekor qilinmagan va dars kuni
 * (jadval bo'yicha yoki boshqa kundan ko'chirilgan).
 */
async function assertMarkable(member, date) {
  if (date > todayIso()) throw badRequest('attendance_future');
  if (!inWindow(memberWindow(member), date)) throw badRequest('attendance_not_member');
  const changes = await loadChanges(member.group_id, date, date);
  if (changes.canceled.has(date)) throw badRequest('attendance_canceled');
  const scheduled = lessonDates(scheduleOf(member), date, date).length > 0;
  if (!isLessonDay(scheduled, date, changes)) throw badRequest('attendance_not_lesson');
}

const RECORD_SQL = `
  SELECT a.id, a.student_id, a.date, a.status, a.note, a.marked_at, a.edited_at,
         NULLIF(concat_ws(' ', mu.first_name, mu.last_name), '') AS marked_by,
         NULLIF(concat_ws(' ', eu.first_name, eu.last_name), '') AS edited_by
    FROM attendance a
    LEFT JOIN users mu ON mu.id = a.marked_by
    LEFT JOIN users eu ON eu.id = a.edited_by`;

/** GET /management/students/:id/attendance/?group_id=&month=YYYY-MM */
export async function studentAttendance(req, res) {
  const groupId = req.query.group_id ?? req.query.group;
  if (!isUuid(req.params.id) || !isUuid(groupId)) throw notFound();
  const member = await findMember(req.user.organizationId, req.params.id, groupId);
  if (!member) throw notFound();

  const today = todayIso();
  const window = memberWindow(member);
  const lastActive = window.to && window.to < today ? window.to : today;
  const requested = /^\d{4}-\d{2}$/.test(req.query.month ?? '') ? req.query.month : null;
  const month = requested ?? periodOf(lastActive < window.from ? window.from : lastActive);

  const records = await query(
    `${RECORD_SQL} WHERE a.group_id = $1 AND a.student_id = $2 ORDER BY a.date`,
    [member.group_id, member.student_id],
  );
  const availableMonths = [...new Set(records.map((r) => periodOf(r.date)))].sort();
  const byDate = new Map(records.map((r) => [r.date, r]));

  const from = window.from > monthStart(month) ? window.from : monthStart(month);
  const to = window.to && window.to < monthEnd(month) ? window.to : monthEnd(month);
  const changes = await loadChanges(member.group_id, from, to);
  const dates = applyChanges(lessonDates(scheduleOf(member), from, to), changes, from, to);
  for (const r of records) if (periodOf(r.date) === month) dates.add(r.date);

  const summary = { total: 0, present: 0, late: 0, absent: 0, excused: 0, unmarked: 0 };
  const KEY = { '+': 'present', 1: 'late', '-': 'absent', 0: 'excused' };
  const attendances = [...dates].sort().map((date) => {
    const record = byDate.get(date);
    const future = date > today;
    summary.total += 1;
    if (record) summary[KEY[record.status]] += 1;
    else if (!future) summary.unmarked += 1;
    return {
      id: record?.id ?? null,
      date,
      status: record?.status ?? null,
      note: record?.note ?? null,
      topic: null,
      excuse_reason: null,
      note_template: null,
      exam_score: null,
      can_edit: !future && inWindow(window, date) && !changes.canceled.has(date),
      lock_reason: future
        ? 'future'
        : !inWindow(window, date)
          ? 'not_enrolled'
          : changes.canceled.has(date)
            ? 'canceled'
            : null,
      history: record
        ? {
            marked_by: record.marked_by,
            marked_at: record.marked_at,
            edited_by: record.edited_by,
            edited_at: record.edited_at,
          }
        : null,
    };
  });

  res.json({ data: { month, available_months: availableMonths, attendances, summary } });
}

export const attendanceRouter = Router();
attendanceRouter.use(requireAuth);

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const weekdayOf = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return WEEKDAY[new Date(y, m - 1, d).getDay()];
};

/**
 * GET /management/attendance/?group_id&month=YYYY-MM&ordering&show_all — guruh davomat jadvali
 * (prod getGroupAttendance): oy dars sanalari va har bir o'quvchi belgilari.
 */
attendanceRouter.get('/', async (req, res) => {
  const groupId = req.query.group_id;
  if (!isUuid(groupId)) throw notFound();
  const group = await queryOne(
    'SELECT id, days, start_date, end_date FROM groups WHERE id = $1 AND organization_id = $2',
    [groupId, req.user.organizationId],
  );
  if (!group) throw notFound();
  const today = todayIso();
  const month = /^\d{4}-\d{2}$/.test(req.query.month ?? '') ? req.query.month : periodOf(today);
  const from = monthStart(month);
  const to = monthEnd(month);
  const showAll = req.query.show_all === 'true';
  const order =
    {
      newest: 'm.enrolled_date DESC, s.full_name',
      oldest: 'm.enrolled_date, s.full_name',
      z_a: 's.full_name DESC',
    }[req.query.ordering] ?? 's.full_name';

  const members = await query(
    `SELECT m.id, m.student_id, m.status, m.enrolled_date, m.activated_date, m.frozen_date,
            m.left_date, m.exit_reason_key, m.custom_days, s.full_name, s.photo, s.is_archived,
            r.name AS exit_reason,
            (SELECT json_build_object('id', e.id, 'kind', e.kind, 'date', e.date)
               FROM scheduled_exits e
              WHERE e.membership_id = m.id AND e.applied_at IS NULL AND e.cancelled_at IS NULL
              LIMIT 1) AS scheduled_exit
       FROM group_students m
       JOIN students s ON s.id = m.student_id
       LEFT JOIN reasons r ON r.id = m.exit_reason_id
      WHERE m.group_id = $1
      ORDER BY ${order}`,
    [group.id],
  );
  const records = await query(
    `${RECORD_SQL} WHERE a.group_id = $1 AND a.date BETWEEN $2 AND $3 ORDER BY a.date`,
    [group.id, from, to],
  );
  const byKey = new Map(records.map((r) => [`${r.student_id}:${r.date}`, r]));

  const groupSchedule = {
    days: group.days,
    group_start_date: group.start_date,
    group_end_date: group.end_date,
  };
  const changes = await loadChanges(group.id, from, to);
  const dates = applyChanges(lessonDates(groupSchedule, from, to), changes, from, to);
  for (const r of records) dates.add(r.date);
  const substitutes = await query(
    `SELECT s.id, s.date, s.teacher_id, s.overlap_decision, t.full_name AS name
       FROM substitutions s JOIN teachers t ON t.id = s.teacher_id
      WHERE s.group_id = $1 AND s.date BETWEEN $2 AND $3`,
    [group.id, from, to],
  );
  const substituteOf = new Map(substitutes.map((s) => [s.date, s]));
  const exams = await query(
    `SELECT e.id, e.date, e.passing_score, r.student_id, r.score, r.attended
       FROM exams e LEFT JOIN exam_results r ON r.exam_id = e.id
      WHERE e.group_id = $1 AND e.date BETWEEN $2 AND $3 AND e.status IS DISTINCT FROM 'canceled'`,
    [group.id, from, to],
  );
  const examDates = new Set(exams.map((e) => e.date));
  for (const date of examDates) dates.add(date);
  const examResult = new Map(
    exams.filter((e) => e.student_id).map((e) => [`${e.student_id}:${e.date}`, e]),
  );
  const sortedDates = [...dates].sort();

  const students = [];
  for (const member of members) {
    const window = memberWindow(member);
    const overlaps = window.from <= to && (!window.to || window.to >= from);
    const current =
      !member.is_archived &&
      (['trial', 'studying', 'frozen'].includes(member.status) ||
        (member.status === 'left' && member.exit_reason_key === 'frozen'));
    if (!showAll && !current && !overlaps) continue;
    if (!showAll && member.is_archived) continue;
    const ownDays = scheduleOf({ ...member, days: group.days });
    const attendances = sortedDates.map((date) => {
      const record = byKey.get(`${member.student_id}:${date}`);
      const future = date > today;
      const enrolled = inWindow(window, date);
      const scheduled =
        lessonDates({ ...groupSchedule, days: ownDays.days }, date, date).length > 0;
      const lessonDay = isLessonDay(scheduled, date, changes);
      const lockReason = changes.canceled.has(date)
        ? 'canceled'
        : future
          ? 'future'
          : !enrolled
            ? 'not_enrolled'
            : !lessonDay
              ? 'not_student_day'
              : null;
      return {
        id: record?.id ?? null,
        date,
        status: record?.status ?? null,
        note: record?.note ?? null,
        note_template: null,
        exam_score:
          examResult.get(`${member.student_id}:${date}`)?.score == null
            ? null
            : Number(examResult.get(`${member.student_id}:${date}`).score),
        is_exam: examDates.has(date),
        is_passed: (() => {
          const result = examResult.get(`${member.student_id}:${date}`);
          if (!result?.attended || result.score === null) return null;
          return Number(result.score) >= Number(result.passing_score);
        })(),
        can_edit: !lockReason,
        lock_reason: lockReason,
        late_marked: false,
        history: record
          ? {
              marked_by: record.marked_by,
              marked_at: record.marked_at,
              edited_by: record.edited_by,
              edited_at: record.edited_at,
              edited: Boolean(record.edited_at),
            }
          : null,
      };
    });
    students.push({
      student_id: member.student_id,
      name: member.full_name,
      photo: member.photo,
      student_group_status:
        member.status === 'left' && member.exit_reason_key === 'frozen' ? 'frozen' : member.status,
      is_removed_from_group: ['left', 'transferred', 'completed'].includes(member.status),
      is_archived: member.is_archived,
      enrolled_date: member.enrolled_date,
      active_from: member.activated_date,
      freeze_from:
        member.status === 'frozen'
          ? member.frozen_date
          : member.exit_reason_key === 'frozen'
            ? member.left_date
            : null,
      freeze_reason_name:
        member.exit_reason_key === 'frozen' || member.status === 'frozen'
          ? member.exit_reason
          : null,
      left_date:
        member.status === 'left' && member.exit_reason_key !== 'frozen' ? member.left_date : null,
      left_reason_name: member.status === 'left' ? member.exit_reason : null,
      transferred_date: member.status === 'transferred' ? member.left_date : null,
      scheduled_exit: member.scheduled_exit,
      attendances,
    });
  }

  res.json({
    data: {
      period: month,
      days: group.days,
      modules: [],
      selected_module_id: null,
      dates: sortedDates.map((date) => ({
        date,
        weekday: weekdayOf(date),
        substitute_teacher: substituteOf.has(date)
          ? {
              id: substituteOf.get(date).id,
              teacher_id: substituteOf.get(date).teacher_id,
              name: substituteOf.get(date).name,
              has_overlap: Boolean(substituteOf.get(date).overlap_decision),
              overlap_decision: substituteOf.get(date).overlap_decision,
            }
          : null,
        module_start: null,
        is_canceled: changes.canceled.has(date),
        cancel_reason: changes.canceled.get(date) ?? null,
        moved_from: changes.movedTo.get(date) ?? null,
        attendance_deadline: null,
      })),
      students,
    },
  });
});

const markSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(STATUSES),
  group_id: z.string().uuid(),
  student_id: z.string().uuid(),
  note: z.string().trim().nullish(),
});

const serialize = (row) => ({
  id: row.id,
  date: row.date,
  status: row.status,
  note: row.note,
  group_id: row.group_id,
  student_id: row.student_id,
});

/** Davomat tarixiga yozuv (prod attendance-history) */
export function logAttendance(
  runner,
  { groupId, studentId = null, date, action, from = null, to = null, payload = {}, actorId },
) {
  return runner.query(
    `INSERT INTO attendance_events (group_id, student_id, date, action, from_status, to_status, payload, actor_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [groupId, studentId, date, action, from, to, payload, actorId],
  );
}

const pool = { query };

/** POST /management/attendance/ — belgilash (shu kun uchun bor bo'lsa yangilanadi) */
attendanceRouter.post('/', async (req, res) => {
  const body = markSchema.parse(req.body);
  const member = await findMember(req.user.organizationId, body.student_id, body.group_id);
  if (!member) throw notFound();
  await assertMarkable(member, body.date);
  const previous = await queryOne(
    'SELECT status FROM attendance WHERE group_id = $1 AND student_id = $2 AND date = $3',
    [body.group_id, body.student_id, body.date],
  );
  const row = await queryOne(
    `INSERT INTO attendance (organization_id, group_id, student_id, date, status, note, marked_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (group_id, student_id, date) DO UPDATE
       SET status = EXCLUDED.status, note = COALESCE(EXCLUDED.note, attendance.note),
           edited_by = EXCLUDED.marked_by, edited_at = now()
     RETURNING *`,
    [
      req.user.organizationId,
      body.group_id,
      body.student_id,
      body.date,
      body.status,
      body.note || null,
      req.user.id,
    ],
  );
  await logAttendance(pool, {
    groupId: body.group_id,
    studentId: body.student_id,
    date: body.date,
    action: previous ? 'changed' : 'created',
    from: previous?.status ?? null,
    to: body.status,
    actorId: req.user.id,
  });
  res.status(201).json({ data: serialize(row) });
});

async function findRecord(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne('SELECT * FROM attendance WHERE id = $1 AND organization_id = $2', [
    req.params.id,
    req.user.organizationId,
  ]);
  if (!row) throw notFound();
  return row;
}

/** PATCH /management/attendance/:id/ — { status?, note? } */
attendanceRouter.patch('/:id/', async (req, res) => {
  const record = await findRecord(req);
  const body = markSchema.partial().parse(req.body);
  const member = await findMember(req.user.organizationId, record.student_id, record.group_id);
  if (member) await assertMarkable(member, record.date);
  const row = await queryOne(
    `UPDATE attendance SET status = COALESCE($2, status), note = COALESCE($3, note),
            edited_by = $4, edited_at = now()
      WHERE id = $1 RETURNING *`,
    [record.id, body.status ?? null, body.note ?? null, req.user.id],
  );
  if (body.status && body.status !== record.status) {
    await logAttendance(pool, {
      groupId: record.group_id,
      studentId: record.student_id,
      date: record.date,
      action: 'changed',
      from: record.status,
      to: body.status,
      actorId: req.user.id,
    });
  }
  res.json({ data: serialize(row) });
});

/** DELETE /management/attendance/:id/ — belgini olib tashlash */
attendanceRouter.delete('/:id/', async (req, res) => {
  const record = await findRecord(req);
  await query('DELETE FROM attendance WHERE id = $1', [record.id]);
  await logAttendance(pool, {
    groupId: record.group_id,
    studentId: record.student_id,
    date: record.date,
    action: 'removed',
    from: record.status,
    actorId: req.user.id,
  });
  res.status(204).end();
});

/** GET /management/attendance/history/?group&page — davomat o'zgarishlari */
attendanceRouter.get('/history/', async (req, res) => {
  if (!isUuid(req.query.group)) throw notFound();
  const group = await queryOne('SELECT id FROM groups WHERE id = $1 AND organization_id = $2', [
    req.query.group,
    req.user.organizationId,
  ]);
  if (!group) throw notFound();
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const size = 30;
  const { count } = await queryOne(
    'SELECT count(*)::int AS count FROM attendance_events WHERE group_id = $1',
    [group.id],
  );
  const rows = await query(
    `SELECT e.id, e.date, e.action, e.from_status, e.to_status, e.payload, e.created_at,
            s.full_name AS student_name,
            NULLIF(concat_ws(' ', u.first_name, u.last_name), '') AS actor_name
       FROM attendance_events e
       LEFT JOIN students s ON s.id = e.student_id
       LEFT JOIN users u ON u.id = e.actor_id
      WHERE e.group_id = $1 ORDER BY e.created_at DESC LIMIT $2 OFFSET $3`,
    [group.id, size, (page - 1) * size],
  );
  res.json({ count, page, page_size: size, results: { data: rows } });
});
