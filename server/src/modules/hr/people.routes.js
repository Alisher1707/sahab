/**
 * Ustoz va xodim profillari (prod `/teacher/:id`, `/staff/:id`) hamda xonalar (prod `/settings/rooms`).
 * Qidiruv panelidagi natijalar shu sahifalarga olib boradi.
 */
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { loadGroups, serializeGroup } from '#src/modules/groups/groups.repo.js';
import { badRequest, notFound } from '#src/utils/httpError.js';
import { pick } from '#src/utils/i18n.js';
import { isUuid } from '#src/utils/request.js';

import { ROLE_KIND } from './davomat.engine.js';

export const peopleRouter = Router();
peopleRouter.use(requireAuth);

const MSG = {
  saved: { uz: 'Saqlandi', ru: 'Сохранено', en: 'Saved' },
  deleted: { uz: "O'chirildi", ru: 'Удалено', en: 'Deleted' },
  roomBusy: {
    uz: "Xonada guruhlar bor — avval guruhlarni boshqa xonaga o'tkazing",
    ru: 'В кабинете есть группы — сначала перенесите их',
    en: 'The room has groups — move them first',
  },
};

/* ---------- Ustoz ---------- */

async function loadTeacher(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `SELECT t.*, b.name AS branch_name FROM teachers t LEFT JOIN branches b ON b.id = t.branch_id
      WHERE t.id = $1 AND t.organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

/** GET /management/teachers/:id/ — profil, guruhlar va hisoblagichlar */
peopleRouter.get('/teachers/:id/', async (req, res) => {
  const teacher = await loadTeacher(req);
  const groups = (await loadGroups(req.user.organizationId)).filter(
    (g) =>
      (g.teacher_id === teacher.id || g.second_teacher_id === teacher.id) &&
      g.status !== 'archived',
  );
  const list = groups.map((g) => serializeGroup(g, req.lang));
  const active = groups.filter((g) => g.status === 'active');
  res.json({
    data: {
      id: teacher.id,
      full_name: teacher.full_name,
      phone: teacher.phone_number,
      branch: teacher.branch_id ? { id: teacher.branch_id, name: teacher.branch_name } : null,
      created_at: teacher.created_at,
      stats: {
        groups_total: groups.length,
        groups_active: active.length,
        students: active.reduce(
          (sum, g) => sum + g.active_students_count + g.trial_students_count,
          0,
        ),
        lessons: list.reduce((sum, g) => sum + (g.number_of_total_lessons ?? 0), 0),
      },
      groups: list.map((g, i) => ({
        id: g.id,
        name: g.name,
        status: g.status,
        course: groups[i].course_name,
        days_display: g.days_display,
        start_time: groups[i].start_time_text,
        room: groups[i].room_name,
        students: groups[i].active_students_count + groups[i].trial_students_count,
        role: groups[i].teacher_id === teacher.id ? 'main' : 'second',
      })),
    },
  });
});

const teacherSchema = z.object({
  full_name: z.string().trim().min(1).max(100),
  phone_number: z.string().trim().max(20).nullish(),
  branch: z.string().uuid().nullish(),
});

/** PATCH /management/teachers/:id/ — "Tahrirlash" */
peopleRouter.patch('/teachers/:id/', async (req, res) => {
  const teacher = await loadTeacher(req);
  const body = teacherSchema.partial().parse(req.body);
  await query(
    `UPDATE teachers SET full_name = $2, phone_number = $3, branch_id = $4 WHERE id = $1`,
    [
      teacher.id,
      body.full_name ?? teacher.full_name,
      body.phone_number === undefined ? teacher.phone_number : body.phone_number || null,
      body.branch === undefined ? teacher.branch_id : body.branch,
    ],
  );
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- Xodim ---------- */

async function loadStaff(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `SELECT u.id, u.first_name, u.last_name, u.phone_number, u.role, u.current_branch, u.is_active, u.created_at
       FROM users u WHERE u.id = $1 AND u.organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

/** GET /management/staff/:id/ — profil (rol, bo'lim, filiallar) */
peopleRouter.get('/staff/:id/', async (req, res) => {
  const user = await loadStaff(req);
  const branches = await query(
    `SELECT id, name FROM branches WHERE organization_id = $1 ORDER BY sort, created_at`,
    [req.user.organizationId],
  );
  const own = branches.find((b) => b.id === user.current_branch);
  res.json({
    data: {
      id: user.id,
      full_name: [user.first_name, user.last_name].filter(Boolean).join(' ') || user.phone_number,
      first_name: user.first_name,
      last_name: user.last_name,
      phone: user.phone_number,
      role: user.role,
      department: ROLE_KIND[user.role] ?? 'branch',
      is_active: user.is_active,
      created_at: user.created_at,
      // Rahbariyat hamma filialda ishlaydi, boshqalar — o'z filialida
      branches: ['founder', 'ceo'].includes(user.role) || !own ? branches : [own],
    },
  });
});

const staffSchema = z.object({
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().max(60),
});

/** PATCH /management/staff/:id/ — ism-familiyani tahrirlash */
peopleRouter.patch('/staff/:id/', async (req, res) => {
  const user = await loadStaff(req);
  const body = staffSchema.partial().parse(req.body);
  await query(`UPDATE users SET first_name = $2, last_name = $3 WHERE id = $1`, [
    user.id,
    body.first_name ?? user.first_name,
    body.last_name ?? user.last_name,
  ]);
  res.json({ message: pick(req.lang, MSG.saved) });
});

/* ---------- Xonalar ---------- */

async function loadRoom(req) {
  if (!isUuid(req.params.id)) throw notFound();
  const row = await queryOne(
    `SELECT r.* FROM rooms r JOIN branches b ON b.id = r.branch_id WHERE r.id = $1 AND b.organization_id = $2`,
    [req.params.id, req.user.organizationId],
  );
  if (!row) throw notFound();
  return row;
}

/** GET /management/rooms/summary/ — filiallar bo'yicha xonalar va o'rinlar, har xonada guruhlar soni */
peopleRouter.get('/rooms/summary/', async (req, res) => {
  const [branches, rooms] = await Promise.all([
    query(`SELECT id, name FROM branches WHERE organization_id = $1 ORDER BY sort, created_at`, [
      req.user.organizationId,
    ]),
    query(
      `SELECT r.id, r.name, r.capacity, r.branch_id,
              (SELECT count(*) FROM groups g WHERE g.room_id = r.id AND g.status <> 'archived')::int AS groups
         FROM rooms r JOIN branches b ON b.id = r.branch_id
        WHERE b.organization_id = $1 ORDER BY r.name`,
      [req.user.organizationId],
    ),
  ]);
  res.json({
    data: branches.map((branch) => {
      const own = rooms.filter((r) => r.branch_id === branch.id);
      return {
        ...branch,
        rooms: own,
        capacity: own.reduce((sum, r) => sum + r.capacity, 0),
      };
    }),
  });
});

const roomSchema = z.object({
  name: z.string().trim().min(1).max(100),
  capacity: z.coerce.number().int().min(0).max(1000),
  branch: z.string().uuid(),
});

peopleRouter.patch('/rooms/:id/', async (req, res) => {
  const room = await loadRoom(req);
  const body = roomSchema.partial().parse(req.body);
  if (body.branch) {
    const branch = await queryOne(
      `SELECT id FROM branches WHERE id = $1 AND organization_id = $2`,
      [body.branch, req.user.organizationId],
    );
    if (!branch) throw badRequest();
  }
  await query(`UPDATE rooms SET name = $2, capacity = $3, branch_id = $4 WHERE id = $1`, [
    room.id,
    body.name ?? room.name,
    body.capacity ?? room.capacity,
    body.branch ?? room.branch_id,
  ]);
  res.json({ message: pick(req.lang, MSG.saved) });
});

peopleRouter.delete('/rooms/:id/', async (req, res) => {
  const room = await loadRoom(req);
  const used = await queryOne(
    `SELECT count(*)::int AS n FROM groups WHERE room_id = $1 AND status <> 'archived'`,
    [room.id],
  );
  if (used.n) throw badRequest('room_busy', { message: pick(req.lang, MSG.roomBusy) });
  await query(`DELETE FROM rooms WHERE id = $1`, [room.id]);
  res.json({ message: pick(req.lang, MSG.deleted) });
});
