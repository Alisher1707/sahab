/**
 * Talaba sahifasi: ma'lumot, tahrirlash, arxivlash/tiklash, guruh amallari, izohlar, tarix, SMS.
 * Yo'llar prod bilan bir xil (`/management/students/...`).
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { isUuid, pagination, todayIso } from '#src/utils/request.js';

import { logActivity } from './activity.js';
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

const enrollSchema = z.object({
  student: uuid,
  group: uuid,
  enrolled_date: isoDate,
  status: z.enum(['trial', 'studying']).default('trial'),
  custom_days: z.array(z.number().int().min(1).max(7)).default([]),
});

/** POST /management/students/enroll/ — guruhga qo'shish (sinov yoki darhol faol) */
studentDetailRouter.post('/enroll/', async (req, res) => {
  const body = enrollSchema.parse(req.body);
  const orgId = req.user.organizationId;
  const student = await findStudent(orgId, body.student);
  const group = await queryOne(
    "SELECT id FROM groups WHERE id = $1 AND organization_id = $2 AND status = 'active'",
    [body.group, orgId],
  );
  if (!group) throw badRequest();

  await transaction(async (client) => {
    const custom = body.custom_days.length ? body.custom_days : null;
    const studying = body.status === 'studying';
    // Avval chiqib ketgan bo'lsa — a'zolik qayta ochiladi
    await client.query(
      `INSERT INTO group_students (group_id, student_id, status, enrolled_date, trial_date,
                                   activated_date, custom_days)
       VALUES ($1, $2, $3, $4, $4, $5, $6)
       ON CONFLICT (group_id, student_id) DO UPDATE SET status = EXCLUDED.status,
         enrolled_date = EXCLUDED.enrolled_date, trial_date = EXCLUDED.trial_date,
         activated_date = EXCLUDED.activated_date, custom_days = EXCLUDED.custom_days,
         frozen_date = NULL, frozen_until = NULL, left_date = NULL, exit_reason_id = NULL,
         exit_reason_key = NULL, exit_note = NULL, updated_at = now()`,
      [
        group.id,
        student.id,
        body.status,
        body.enrolled_date,
        studying ? body.enrolled_date : null,
        custom,
      ],
    );
    await logActivity(client, {
      ...actorOf(req, student.id),
      action: 'group_added',
      payload: { group: group.id, status: body.status, date: body.enrolled_date },
    });
  });
  res.status(201).json({ data: serializeStudent(await findStudent(orgId, student.id)) });
});

const membershipAction = z.object({
  student_group_id: uuid,
  date: isoDate.optional(),
});

/** POST /management/students/activate-in-group/ — sinovdan yoki muzlatishdan faollashtirish */
studentDetailRouter.post('/activate-in-group/', async (req, res) => {
  const body = membershipAction.parse(req.body);
  const member = await findMembership(req.user.organizationId, body.student_group_id);
  const frozenExit = member.status === 'left' && member.exit_reason_key === 'frozen';
  if (!['trial', 'frozen'].includes(member.status) && !frozenExit) throw badRequest();
  const date = body.date ?? todayIso();
  await transaction(async (client) => {
    await client.query(
      `UPDATE group_students SET status = 'studying', activated_date = COALESCE(activated_date, $2),
              frozen_date = NULL, frozen_until = NULL, left_date = NULL, exit_reason_id = NULL,
              exit_reason_key = NULL, exit_note = NULL, updated_at = now()
        WHERE id = $1`,
      [member.id, date],
    );
    await logActivity(client, {
      ...actorOf(req, member.student_id),
      action: member.status === 'trial' ? 'group_activated' : 'group_unfrozen',
      payload: { group: member.group_id, date },
    });
  });
  res.json({ ok: true });
});

const freezeSchema = z.object({
  student_group_id: uuid,
  date: isoDate,
  until: isoDate.nullish(),
  reason: uuid.nullish(),
  note: optionalText,
});

/** POST /management/students/freeze-in-group/ */
studentDetailRouter.post('/freeze-in-group/', async (req, res) => {
  const body = freezeSchema.parse(req.body);
  const member = await findMembership(req.user.organizationId, body.student_group_id);
  if (!['studying', 'trial'].includes(member.status)) throw badRequest();
  await transaction(async (client) => {
    await client.query(
      `UPDATE group_students SET status = 'frozen', frozen_date = $2, frozen_until = $3,
              exit_reason_id = $4, exit_note = $5, updated_at = now()
        WHERE id = $1`,
      [member.id, body.date, body.until ?? null, body.reason ?? null, body.note],
    );
    await logActivity(client, {
      ...actorOf(req, member.student_id),
      action: 'group_frozen',
      payload: { group: member.group_id, date: body.date, until: body.until ?? null },
    });
  });
  res.json({ ok: true });
});

const unenrollSchema = z.object({
  student: uuid,
  group: uuid,
  date: isoDate,
  reason: uuid.nullish(),
  note: optionalText,
});

/** POST /management/students/unenroll/ — guruhdan chiqarish */
studentDetailRouter.post('/unenroll/', async (req, res) => {
  const body = unenrollSchema.parse(req.body);
  const student = await findStudent(req.user.organizationId, body.student);
  const member = student.groups_data.find((m) => m.group === body.group);
  if (!member || ['left', 'transferred', 'completed'].includes(member.status)) throw badRequest();
  await transaction(async (client) => {
    await client.query(
      `UPDATE group_students SET status = 'left', left_date = $2, exit_reason_id = $3,
              exit_reason_key = 'left', exit_note = $4, updated_at = now()
        WHERE id = $1`,
      [member.id, body.date, body.reason ?? null, body.note],
    );
    await logActivity(client, {
      ...actorOf(req, student.id),
      action: 'group_left',
      payload: { group: body.group, date: body.date, note: body.note },
    });
  });
  res.json({ ok: true });
});

const transferSchema = z.object({
  student: uuid,
  from_group: uuid,
  to_group: uuid,
  date: isoDate,
  status: z.enum(['trial', 'studying']).optional(),
});

/** POST /management/students/transfer/ — boshqa guruhga o'tkazish */
studentDetailRouter.post('/transfer/', async (req, res) => {
  const body = transferSchema.parse(req.body);
  const orgId = req.user.organizationId;
  const student = await findStudent(orgId, body.student);
  const member = student.groups_data.find((m) => m.group === body.from_group);
  if (!member || !['trial', 'studying', 'frozen'].includes(member.status)) throw badRequest();
  if (body.from_group === body.to_group) throw badRequest();
  const target = await queryOne(
    "SELECT id FROM groups WHERE id = $1 AND organization_id = $2 AND status = 'active'",
    [body.to_group, orgId],
  );
  if (!target) throw badRequest();
  const status = body.status ?? (member.status === 'trial' ? 'trial' : 'studying');

  await transaction(async (client) => {
    await client.query(
      `UPDATE group_students SET status = 'transferred', left_date = $2,
              exit_reason_key = 'transferred', updated_at = now() WHERE id = $1`,
      [member.id, body.date],
    );
    await client.query(
      `INSERT INTO group_students (group_id, student_id, status, enrolled_date, trial_date,
                                  activated_date)
       VALUES ($1, $2, $3, $4, $4, $5)
       ON CONFLICT (group_id, student_id) DO UPDATE SET status = EXCLUDED.status,
         enrolled_date = EXCLUDED.enrolled_date, activated_date = EXCLUDED.activated_date,
         frozen_date = NULL, frozen_until = NULL, left_date = NULL, exit_reason_id = NULL,
         exit_reason_key = NULL, exit_note = NULL, updated_at = now()`,
      [target.id, student.id, status, body.date, status === 'studying' ? body.date : null],
    );
    await logActivity(client, {
      ...actorOf(req, student.id),
      action: 'group_transferred',
      payload: { group: target.id, from_group: body.from_group, date: body.date },
    });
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
  await transaction(async (client) => {
    await client.query(
      `UPDATE students SET is_archived = true, archived_at = now(), archive_reason_id = $2,
              archive_note = $3, updated_at = now() WHERE id = $1`,
      [student.id, body.archive_reason_id ?? null, body.comment],
    );
    await client.query(
      `UPDATE group_students SET status = 'left', left_date = CURRENT_DATE,
              exit_reason_key = 'archived', updated_at = now()
        WHERE student_id = $1 AND status IN ('trial', 'studying', 'frozen')`,
      [student.id],
    );
    await logActivity(client, {
      ...actorOf(req, student.id),
      action: 'archived',
      payload: { reason: body.archive_reason_id ?? null, note: body.comment },
    });
  });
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
