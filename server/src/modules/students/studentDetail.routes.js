/**
 * Talaba sahifasi: ma'lumot, tahrirlash, arxivlash/tiklash, guruh amallari, izohlar, tarix, SMS.
 * Yo'llar prod bilan bir xil (`/management/students/...`).
 */
import { Router } from 'express';
import { z } from 'zod';

import { isImageUrl } from '#src/modules/media/media.routes.js';
import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { isUuid, pagination, todayIso } from '#src/utils/request.js';

import { activationPreview, MEMBER_SQL, recalcPreview } from '#src/modules/billing/billing.js';
import { scheduleExit } from '#src/modules/billing/scheduledExits.js';
import { studentAttendance } from '#src/modules/attendance/attendance.routes.js';
import { message } from '#src/utils/i18n.js';

import { logActivity } from './activity.js';
import {
  activateMember,
  archiveStudents,
  enrollMember,
  freezeMember,
  leaveMember,
  setTrial,
  transferMember,
} from './membership.service.js';
import { saveContacts, serializeStudent } from './students.routes.js';
import { loadStudents } from './students.repo.js';

export const studentDetailRouter = Router();
studentDetailRouter.use(requireAuth);

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const uuid = z.string().uuid();
const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((v) => v || null);

/** Tashkilotdagi talaba (arxivdagilar ham) yoki 404 */
export async function findStudent(organizationId, id) {
  if (!isUuid(id)) throw notFound();
  const [student] = await loadStudents(organizationId, { ids: [id], archived: null });
  if (!student) throw notFound();
  return student;
}

/** Talabaning guruh a'zoligi (tashkilot tekshiruvi bilan) */
async function findMembership(organizationId, membershipId) {
  if (!isUuid(membershipId)) throw notFound();
  const row = await queryOne(
    `SELECT m.*, g.name AS group_name FROM group_students m
       JOIN groups g ON g.id = m.group_id
      WHERE m.id = $1 AND g.organization_id = $2`,
    [membershipId, organizationId],
  );
  if (!row) throw notFound();
  return row;
}

const actorOf = (req, studentId) => ({
  organizationId: req.user.organizationId,
  studentId,
  actorId: req.user.id,
});

/* ---------- Izohlar ---------- */

const NOTE_SQL = `SELECT n.id, n.student_id AS student, n.note, n.reminder_at, n.is_completed,
       n.hide_preview, n.created_at, n.updated_at, n.author_id,
       concat_ws(' ', u.first_name, u.last_name) AS author_name
  FROM student_notes n
  JOIN students s ON s.id = n.student_id
  LEFT JOIN users u ON u.id = n.author_id`;

/** GET /management/students/notes/?student_id= */
studentDetailRouter.get('/notes/', async (req, res) => {
  const student = await findStudent(req.user.organizationId, req.query.student_id);
  res.json(
    await query(`${NOTE_SQL} WHERE n.student_id = $1 ORDER BY n.created_at DESC`, [student.id]),
  );
});

const noteSchema = z.object({
  student: uuid,
  note: z.string().trim().min(1),
  reminder_at: z.string().datetime({ offset: true }).nullish(),
});

/** POST /management/students/notes/ */
studentDetailRouter.post('/notes/', async (req, res) => {
  const body = noteSchema.parse(req.body);
  const student = await findStudent(req.user.organizationId, body.student);
  const note = await transaction(async (client) => {
    const {
      rows: [row],
    } = await client.query(
      `INSERT INTO student_notes (student_id, author_id, note, reminder_at)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [student.id, req.user.id, body.note, body.reminder_at ?? null],
    );
    await logActivity(client, {
      ...actorOf(req, student.id),
      action: 'note_added',
      payload: { note: body.note },
    });
    return row;
  });
  res.status(201).json(await queryOne(`${NOTE_SQL} WHERE n.id = $1`, [note.id]));
});

async function findNote(req) {
  if (!isUuid(req.params.noteId)) throw notFound();
  const note = await queryOne(`${NOTE_SQL} WHERE n.id = $1 AND s.organization_id = $2`, [
    req.params.noteId,
    req.user.organizationId,
  ]);
  if (!note) throw notFound();
  return note;
}

const noteUpdate = z.object({
  note: z.string().trim().min(1).optional(),
  reminder_at: z.string().datetime({ offset: true }).nullish(),
  is_completed: z.boolean().optional(),
});

async function updateNote(req, res) {
  const note = await findNote(req);
  const body = noteUpdate.parse(req.body);
  await query(
    `UPDATE student_notes SET note = COALESCE($2, note),
            reminder_at = CASE WHEN $3 THEN $4::timestamptz ELSE reminder_at END,
            is_completed = COALESCE($5, is_completed), updated_at = now()
      WHERE id = $1`,
    [
      note.id,
      body.note ?? null,
      'reminder_at' in body,
      body.reminder_at ?? null,
      body.is_completed ?? null,
    ],
  );
  res.json(await queryOne(`${NOTE_SQL} WHERE n.id = $1`, [note.id]));
}

studentDetailRouter.get('/notes/:noteId/', async (req, res) => res.json(await findNote(req)));
studentDetailRouter.put('/notes/:noteId/', updateNote);
studentDetailRouter.patch('/notes/:noteId/', updateNote);

studentDetailRouter.delete('/notes/:noteId/', async (req, res) => {
  const note = await findNote(req);
  await transaction(async (client) => {
    await client.query('DELETE FROM student_notes WHERE id = $1', [note.id]);
    await logActivity(client, {
      ...actorOf(req, note.student),
      action: 'note_deleted',
      payload: { note: note.note },
    });
  });
  res.status(204).end();
});

/** POST /management/students/notes/:id/hide-preview/ — sidebar'dagi "oxirgi izoh"dan olib tashlash */
studentDetailRouter.post('/notes/:noteId/hide-preview/', async (req, res) => {
  const note = await findNote(req);
  await query('UPDATE student_notes SET hide_preview = true WHERE id = $1', [note.id]);
  res.status(204).end();
});

/* ---------- Tarix ---------- */

/** GET /management/students/activities/?student_id=&page= */
studentDetailRouter.get('/activities/', async (req, res) => {
  const student = await findStudent(req.user.organizationId, req.query.student_id);
  const { page, size, offset } = pagination(req.query, { defaultSize: 30, maxSize: 200 });
  const [{ count }] = await query(
    'SELECT count(*)::int AS count FROM student_activities WHERE student_id = $1',
    [student.id],
  );
  const results = await query(
    `SELECT a.id, a.action, a.payload, a.created_at, a.actor_id,
            concat_ws(' ', u.first_name, u.last_name) AS actor_name,
            g.name AS group_name
       FROM student_activities a
       LEFT JOIN users u ON u.id = a.actor_id
       LEFT JOIN groups g ON g.id::text = a.payload->>'group'
      WHERE a.student_id = $1
      ORDER BY a.created_at DESC, a.id
      LIMIT $2 OFFSET $3`,
    [student.id, size, offset],
  );
  res.json({ count, page, page_size: size, results });
});

/* ---------- Guruh amallari ---------- */

const activeGroup = (groupId, orgId) =>
  queryOne("SELECT id FROM groups WHERE id = $1 AND organization_id = $2 AND status = 'active'", [
    groupId,
    orgId,
  ]);

const enrollSchema = z
  .object({
    student: uuid.optional(),
    group: uuid.optional(),
    student_ids: z.array(uuid).optional(),
    group_ids: z.array(uuid).optional(),
    enrolled_date: isoDate.optional(),
    status: z.enum(['trial', 'studying']).default('trial'),
    custom_days: z.array(z.number().int().min(1).max(7)).default([]),
  })
  .refine((b) => (b.student || b.student_ids?.length) && (b.group || b.group_ids?.length));

/**
 * POST /management/students/enroll/ — guruhga qo'shish (sinov yoki darhol faol).
 * Bitta ({ student, group }) yoki ommaviy ({ student_ids, group_ids }).
 */
studentDetailRouter.post('/enroll/', async (req, res) => {
  const body = enrollSchema.parse(req.body);
  const orgId = req.user.organizationId;
  const studentIds = body.student_ids ?? [body.student];
  const groupIds = body.group_ids ?? [body.group];
  const date = body.enrolled_date ?? todayIso();
  const students = await loadStudents(orgId, { ids: studentIds, archived: null });
  if (students.length !== new Set(studentIds).size) throw notFound();
  for (const groupId of groupIds) if (!(await activeGroup(groupId, orgId))) throw badRequest();

  let added = 0;
  await transaction(async (client) => {
    for (const student of students) {
      for (const groupId of groupIds) {
        const current = student.groups_data.find((m) => m.group === groupId);
        if (current && ['trial', 'studying', 'frozen'].includes(current.status)) continue;
        await enrollMember(
          client,
          {
            organizationId: orgId,
            studentId: student.id,
            groupId,
            date,
            status: body.status,
            customDays: body.custom_days,
          },
          req.user.id,
        );
        added += 1;
      }
    }
  });
  if (body.student) {
    res.status(201).json({ data: serializeStudent(await findStudent(orgId, body.student)) });
    return;
  }
  res
    .status(201)
    .json({ message: message(req.lang, 'enrolled', { count: added }), data: { added } });
});

const activateSchema = z.object({
  student_group_id: uuid,
  date: isoDate.optional(),
  active_from: isoDate.optional(),
  preview: z.boolean().optional(),
});

/**
 * POST /management/students/activate-in-group/ — sinovdan yoki muzlatishdan faollashtirish.
 * preview: true — hech narsa o'zgartirmay, qancha yechilishini qaytaradi.
 */
studentDetailRouter.post('/activate-in-group/', async (req, res) => {
  const body = activateSchema.parse(req.body);
  const member = await findMembership(req.user.organizationId, body.student_group_id);
  const frozenExit = member.status === 'left' && member.exit_reason_key === 'frozen';
  if (!['trial', 'frozen'].includes(member.status) && !frozenExit) throw badRequest();
  const date = body.active_from ?? body.date ?? todayIso();
  if (body.preview) {
    const full = await queryOne(`${MEMBER_SQL} WHERE m.id = $1`, [member.id]);
    const row = activationPreview(full, date);
    res.json({ data: { ...row, has_charges: row.total > 0, amount: row.total } });
    return;
  }
  await transaction((client) => activateMember(client, member.id, date, req.user.id));
  res.json({ ok: true });
});

/**
 * POST /management/students/return-to-group/ — "Muzlatildi" bilan chiqqan o'quvchini guruhga
 * qaytarish (sinovsiz, darhol faol). preview: true — qancha yechilishini qaytaradi.
 */
studentDetailRouter.post('/return-to-group/', async (req, res) => {
  const body = z
    .object({
      student_group_id: uuid,
      active_from: isoDate.optional(),
      preview: z.boolean().optional(),
      confirm: z.boolean().optional(),
    })
    .parse(req.body);
  const member = await findMembership(req.user.organizationId, body.student_group_id);
  if (member.status !== 'left' || member.exit_reason_key !== 'frozen') throw badRequest();
  const date = body.active_from ?? todayIso();
  if (!body.confirm) {
    const full = await queryOne(`${MEMBER_SQL} WHERE m.id = $1`, [member.id]);
    const row = activationPreview(full, date);
    res.json({
      data: {
        ...row,
        has_charges: row.total > 0,
        amount: row.total,
        preview_message:
          row.total > 0
            ? message(req.lang, 'return_preview', {
                lessons: row.lessons,
                amount: row.total.toLocaleString('ru-RU').replace(/ /g, ' '),
              })
            : null,
      },
    });
    return;
  }
  await transaction((client) => activateMember(client, member.id, date, req.user.id));
  res.json({ ok: true });
});

/** POST /management/students/bulk-activate-in-group/ — { student_ids | student_group_ids, active_from, confirm } */
studentDetailRouter.post('/bulk-activate-in-group/', async (req, res) => {
  const body = z
    .object({
      student_ids: z.array(uuid).optional(),
      student_group_ids: z.array(uuid).optional(),
      active_from: isoDate.optional(),
      confirm: z.boolean().default(false),
    })
    .parse(req.body);
  const orgId = req.user.organizationId;
  const date = body.active_from ?? todayIso();

  if (!body.confirm) {
    const students = await loadStudents(orgId, { ids: body.student_ids ?? [], archived: null });
    const result = [];
    const skipped = [];
    for (const student of students) {
      const trial = student.groups_data.filter((m) => m.status === 'trial');
      if (!trial.length) {
        skipped.push({
          student_id: student.id,
          student_name: student.full_name,
          reason: 'no_trial_group',
        });
        continue;
      }
      const rows = [];
      for (const m of trial) {
        const full = await queryOne(`${MEMBER_SQL} WHERE m.id = $1`, [m.id]);
        rows.push(activationPreview(full, date));
      }
      result.push({
        student_id: student.id,
        student_name: student.full_name,
        current_balance: student.balance,
        multi_group: rows.length > 1,
        rows,
      });
    }
    res.json({ data: { students: result, skipped, charge_on: date > todayIso() ? date : null } });
    return;
  }

  const ids = body.student_group_ids ?? [];
  const failed = [];
  let activated = 0;
  for (const id of ids) {
    try {
      const member = await findMembership(orgId, id);
      if (member.status !== 'trial') throw badRequest();
      await transaction((client) => activateMember(client, member.id, date, req.user.id));
      activated += 1;
    } catch (error) {
      const row = await queryOne(
        `SELECT s.full_name AS student_name, g.name AS group_name FROM group_students m
           JOIN students s ON s.id = m.student_id JOIN groups g ON g.id = m.group_id WHERE m.id = $1`,
        [id],
      );
      failed.push({ ...row, error: error.message });
    }
  }
  res.json({
    message: message(req.lang, 'activated', { count: activated }),
    data: { activated, failed },
  });
});

/** POST /management/students/set-trial-in-group/ — { student_group_id } */
studentDetailRouter.post('/set-trial-in-group/', async (req, res) => {
  const body = z.object({ student_group_id: uuid }).parse(req.body);
  const member = await findMembership(req.user.organizationId, body.student_group_id);
  if (member.status !== 'studying') throw badRequest();
  await transaction((client) => setTrial(client, member.id, req.user.id));
  res.json({ ok: true });
});

/** GET /management/students/recalc-preview/?student_group_id=&date= — chiqishda qaytadigan summa */
studentDetailRouter.get('/recalc-preview/', async (req, res) => {
  const member = await findMembership(req.user.organizationId, req.query.student_group_id);
  const date = isoDate.safeParse(req.query.date).success ? req.query.date : todayIso();
  const full = await queryOne(`${MEMBER_SQL} WHERE m.id = $1`, [member.id]);
  const preview = await recalcPreview(full, date);
  const { count } = await queryOne(
    'SELECT count(*)::int AS count FROM attendance WHERE group_id = $1 AND student_id = $2 AND date >= $3',
    [member.group_id, member.student_id, date],
  );
  res.json({ data: { ...preview, attendance_count: count } });
});

const freezeSchema = z.object({
  student_group_id: uuid,
  date: isoDate,
  until: isoDate.nullish(),
  reason: uuid.nullish(),
  note: optionalText,
  recalculate: z.boolean().default(true),
});

/** POST /management/students/freeze-in-group/ — kelajak sana bo'lsa rejalashtiriladi */
studentDetailRouter.post('/freeze-in-group/', async (req, res) => {
  const body = freezeSchema.parse(req.body);
  const member = await findMembership(req.user.organizationId, body.student_group_id);
  if (!['studying', 'trial'].includes(member.status)) throw badRequest();
  await transaction(async (client) => {
    if (body.date > todayIso()) {
      await scheduleExit(
        client,
        {
          membershipId: member.id,
          kind: 'freeze',
          date: body.date,
          reason: body.reason,
          note: body.note,
          comeBack: body.until,
          recalculate: body.recalculate,
        },
        req.user.id,
      );
      return;
    }
    await freezeMember(client, member.id, body, req.user.id);
  });
  res.json({ ok: true, scheduled: body.date > todayIso() });
});

const unenrollSchema = z.object({
  student: uuid,
  group: uuid,
  date: isoDate,
  reason: uuid.nullish(),
  note: optionalText,
  recalculate: z.boolean().default(true),
  preset: z.enum(['left', 'frozen']).default('left'),
  come_back_date: isoDate.nullish(),
});

/** POST /management/students/unenroll/ — guruhdan chiqarish (kelajak sana — rejalashtiriladi) */
studentDetailRouter.post('/unenroll/', async (req, res) => {
  const body = unenrollSchema.parse(req.body);
  const student = await findStudent(req.user.organizationId, body.student);
  const member = student.groups_data.find((m) => m.group === body.group);
  if (!member || ['left', 'transferred', 'completed'].includes(member.status)) throw badRequest();
  const future = body.date > todayIso();
  await transaction(async (client) => {
    if (future) {
      await scheduleExit(
        client,
        {
          membershipId: member.id,
          kind: body.preset === 'frozen' ? 'freeze' : 'leave',
          date: body.date,
          reason: body.reason,
          note: body.note,
          comeBack: body.come_back_date,
          recalculate: body.recalculate,
        },
        req.user.id,
      );
      return;
    }
    await leaveMember(
      client,
      member.id,
      { ...body, key: body.preset, comeBack: body.come_back_date },
      req.user.id,
    );
  });
  res.json({ ok: true, scheduled: future });
});

/** DELETE /management/students/scheduled-exits/:id/ — rejani bekor qilish */
studentDetailRouter.delete('/scheduled-exits/:id/', async (req, res) => {
  if (!isUuid(req.params.id)) throw notFound();
  const plan = await queryOne(
    `SELECT e.id, m.student_id, m.group_id FROM scheduled_exits e
       JOIN group_students m ON m.id = e.membership_id JOIN groups g ON g.id = m.group_id
      WHERE e.id = $1 AND g.organization_id = $2 AND e.applied_at IS NULL AND e.cancelled_at IS NULL`,
    [req.params.id, req.user.organizationId],
  );
  if (!plan) throw notFound();
  await transaction(async (client) => {
    await client.query('UPDATE scheduled_exits SET cancelled_at = now() WHERE id = $1', [plan.id]);
    await logActivity(client, {
      ...actorOf(req, plan.student_id),
      action: 'scheduled_exit_cancelled',
      payload: { group: plan.group_id },
    });
  });
  res.status(204).end();
});

/** GET /management/students/transfer/discounts/?student=&from_group= — ko'chirsa bo'ladigan chegirma */
studentDetailRouter.get('/transfer/discounts/', async (req, res) => {
  const student = await findStudent(req.user.organizationId, req.query.student);
  const member = student.groups_data.find((m) => m.group === req.query.from_group);
  const discount = member?.discount;
  res.json({ data: { discounts: discount ? [{ ...discount, from_price: member.price }] : [] } });
});

const transferSchema = z.object({
  student: uuid,
  from_group: uuid,
  to_group: uuid,
  date: isoDate,
  status: z.enum(['trial', 'studying']).optional(),
  recalculate: z.boolean().default(true),
  carry_discount: z.boolean().default(false),
  note: optionalText,
});

/** POST /management/students/transfer/ — boshqa guruhga o'tkazish */
studentDetailRouter.post('/transfer/', async (req, res) => {
  const body = transferSchema.parse(req.body);
  const orgId = req.user.organizationId;
  const student = await findStudent(orgId, body.student);
  const member = student.groups_data.find((m) => m.group === body.from_group);
  if (!member || !['trial', 'studying', 'frozen'].includes(member.status)) throw badRequest();
  if (body.from_group === body.to_group || !(await activeGroup(body.to_group, orgId))) {
    throw badRequest();
  }
  await transaction(async (client) => {
    const discount = member.discount;
    if (body.carry_discount && discount) {
      const { rows } = await client.query('SELECT price FROM groups WHERE id = $1', [
        body.to_group,
      ]);
      const samePrice = Number(rows[0]?.price) === Number(member.price);
      if (discount.discount_type === 'percentage' || samePrice) {
        await client.query(
          `INSERT INTO discounts (student_id, group_id, kind, value, start_date, end_date, comment, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            student.id,
            body.to_group,
            discount.discount_type === 'percentage' ? 'percent' : 'amount',
            discount.value,
            body.date,
            discount.end_date,
            discount.comment,
            req.user.id,
          ],
        );
      }
    }
    await transferMember(
      client,
      member.id,
      {
        toGroup: body.to_group,
        date: body.date,
        status: body.status,
        recalculate: body.recalculate,
      },
      req.user.id,
    );
  });
  res.json({ ok: true });
});

/** POST /management/students/set-enrolled-date/ */
studentDetailRouter.post('/set-enrolled-date/', async (req, res) => {
  const body = z.object({ student_group_id: uuid, enrolled_date: isoDate }).parse(req.body);
  const member = await findMembership(req.user.organizationId, body.student_group_id);
  await transaction(async (client) => {
    await client.query(
      `UPDATE group_students SET enrolled_date = $2, trial_date = COALESCE(trial_date, $2),
              updated_at = now() WHERE id = $1`,
      [member.id, body.enrolled_date],
    );
    await logActivity(client, {
      ...actorOf(req, member.student_id),
      action: 'enrolled_date_changed',
      payload: { group: member.group_id, from: member.enrolled_date, date: body.enrolled_date },
    });
  });
  res.json({ ok: true });
});

/* ---------- SMS ---------- */

/** POST /management/students/send-sms/ — { studentIds, message } (provayder ulanmagan: navbatga) */
studentDetailRouter.post('/send-sms/', async (req, res) => {
  const body = z
    .object({
      studentIds: z.array(uuid).min(1),
      message: z.string().trim().min(1),
      template_id: uuid.nullish(),
    })
    .parse(req.body);
  const orgId = req.user.organizationId;
  const students = await query(
    'SELECT id, phone_number, full_name FROM students WHERE organization_id = $1 AND id = ANY($2)',
    [orgId, body.studentIds],
  );
  await transaction(async (client) => {
    for (const s of students) {
      await client.query(
        `INSERT INTO sms_messages (organization_id, recipient_type, recipient_id, phone_number,
                                   text, template_id, created_by)
         VALUES ($1, 'student', $2, $3, $4, $5, $6)`,
        [
          orgId,
          s.id,
          s.phone_number,
          body.message.replaceAll('{student}', s.full_name),
          body.template_id ?? null,
          req.user.id,
        ],
      );
    }
  });
  res.json({ sent: students.length });
});

/** GET /management/students/:id/sms/ — talabaga yuborilgan SMS'lar */
studentDetailRouter.get('/:id/attendance/', studentAttendance);

/** GET /management/students/:id/calls/ — qo'ng'iroqlar (telefoniya ulanmagan: bo'sh ro'yxat) */
studentDetailRouter.get('/:id/calls/', async (req, res) => {
  await findStudent(req.user.organizationId, req.params.id);
  res.json({ data: [], count: 0 });
});

studentDetailRouter.get('/:id/sms/', async (req, res) => {
  const student = await findStudent(req.user.organizationId, req.params.id);
  res.json(
    await query(
      `SELECT m.id, m.phone_number, m.text, m.status, m.created_at,
              concat_ws(' ', u.first_name, u.last_name) AS sender_name
         FROM sms_messages m LEFT JOIN users u ON u.id = m.created_by
        WHERE m.recipient_type IN ('student', 'student_parent') AND m.recipient_id = $1
        ORDER BY m.created_at DESC`,
      [student.id],
    ),
  );
});

/* ---------- Bitta talaba ---------- */

/** GET /management/students/:id/ */
studentDetailRouter.get('/:id/', async (req, res) => {
  const student = await findStudent(req.user.organizationId, req.params.id);
  res.json({ data: serializeStudent(student) });
});

const editSchema = z.object({
  full_name: z.string().trim().min(1).optional(),
  phone: z.string().trim().min(5).optional(),
  gender: z.enum(['male', 'female']).optional(),
  birth_date: isoDate.nullish(),
  joined_date: isoDate.nullish(),
  extra_contact_name: optionalText,
  extra_contact_phone: optionalText,
  telegram_username: optionalText,
  address: optionalText,
  education: optionalText,
  passport_number: optionalText,
  location: z.object({ lat: z.number(), lng: z.number() }).nullish(),
  tags: z.array(uuid).optional(),
  has_contract: z.boolean().optional(),
  photo: z.string().trim().max(500).refine(isImageUrl).nullable().optional(),
  student_groups_update: z
    .array(
      z.object({
        id: uuid,
        enrolled_date: isoDate.optional(),
        custom_days: z.array(z.number().int().min(1).max(7)).optional(),
      }),
    )
    .optional(),
});

/** PATCH /management/students/:id/ — tahrirlash (faqat yuborilgan maydonlar) */
studentDetailRouter.patch('/:id/', async (req, res) => {
  const orgId = req.user.organizationId;
  const student = await findStudent(orgId, req.params.id);
  const body = editSchema.parse(req.body);
  const columns = {
    full_name: body.full_name,
    phone_number: body.phone,
    gender: body.gender,
    birth_date: body.birth_date,
    joined_date: body.joined_date,
    location: body.location,
    has_contract: body.has_contract,
    photo: body.photo,
  };
  const sets = Object.entries(columns).filter(([, value]) => value !== undefined);

  await transaction(async (client) => {
    if (sets.length) {
      await client.query(
        `UPDATE students SET ${sets.map(([key], i) => `${key} = $${i + 2}`).join(', ')},
                updated_at = now() WHERE id = $1`,
        [student.id, ...sets.map(([, value]) => value ?? null)],
      );
    }
    await saveContacts(
      client,
      student.id,
      Object.fromEntries(Object.entries(req.body).filter(([key]) => key in body)),
    );
    if (body.tags) {
      await client.query('DELETE FROM student_tags WHERE student_id = $1', [student.id]);
      await client.query(
        `INSERT INTO student_tags (student_id, tag_id)
         SELECT $1, t.id FROM tags t WHERE t.organization_id = $2 AND t.id = ANY($3)`,
        [student.id, orgId, body.tags],
      );
    }
    for (const update of body.student_groups_update ?? []) {
      const member = student.groups_data.find((m) => m.id === update.id);
      if (!member) continue;
      await client.query(
        `UPDATE group_students SET enrolled_date = COALESCE($2, enrolled_date),
                custom_days = CASE WHEN $3 THEN $4::smallint[] ELSE custom_days END,
                updated_at = now() WHERE id = $1`,
        [
          member.id,
          update.enrolled_date ?? null,
          update.custom_days !== undefined,
          update.custom_days?.length ? update.custom_days : null,
        ],
      );
    }
    await logActivity(client, {
      ...actorOf(req, student.id),
      action: 'edited',
      payload: { fields: Object.keys(body) },
    });
  });
  res.json({ data: serializeStudent(await findStudent(orgId, student.id)) });
});

/** DELETE /management/students/:id/ — arxivga (prod: { archive_reason_id, comment }) */
studentDetailRouter.delete('/:id/', async (req, res) => {
  const student = await findStudent(req.user.organizationId, req.params.id);
  const body = z
    .object({ archive_reason_id: uuid.nullish(), comment: optionalText })
    .parse(req.body ?? {});
  await transaction((client) =>
    archiveStudents(
      client,
      {
        organizationId: req.user.organizationId,
        ids: [student.id],
        reason: body.archive_reason_id,
        note: body.comment,
      },
      req.user.id,
    ),
  );
  res.status(204).end();
});

/** POST /management/students/:id/restore/ — arxivdan qaytarish */
studentDetailRouter.post('/:id/restore/', async (req, res) => {
  const orgId = req.user.organizationId;
  const student = await findStudent(orgId, req.params.id);
  await transaction(async (client) => {
    await client.query(
      `UPDATE students SET is_archived = false, archived_at = NULL, archive_reason_id = NULL,
              archive_note = NULL, updated_at = now() WHERE id = $1`,
      [student.id],
    );
    await logActivity(client, { ...actorOf(req, student.id), action: 'restored' });
  });
  res.json({ data: serializeStudent(await findStudent(orgId, student.id)) });
});
