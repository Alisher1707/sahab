/**
 * Dars jadvali (prod `GET /management/schedule/`, `GET /management/schedule-settings/`):
 * xonalar × hafta kunlari, ish vaqti bo'yicha 30 daqiqalik ustunlar va har bir guruh kartasi.
 */
import { Router } from 'express';

import { queryOne, query } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { groupAccessors, matchesGroupSearch } from '#src/modules/filters/groupsSchema.js';
import { applyTree, parseTree } from '#src/utils/filterTree.js';
import { branchParam, todayIso } from '#src/utils/request.js';

import { loadGroups } from './groups.repo.js';

export const scheduleRouter = Router();
scheduleRouter.use(requireAuth);

const DAY_KEYS = { 1: 'Du', 2: 'Se', 3: 'Çor', 4: 'Pa', 5: 'Ju', 6: 'Şa', 7: 'Ya' };
const toMinutes = (time) => {
  const [h, m] = String(time).split(':').map(Number);
  return h * 60 + m;
};
const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Hozir dars bo'layotgan guruhmi (bugungi kun va joriy vaqt oralig'ida) */
function isNow(group) {
  const now = new Date();
  const day = now.getDay() === 0 ? 7 : now.getDay();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return (
    (group.days ?? []).map(Number).includes(day) &&
    group.start_time_text &&
    group.end_time_text &&
    minutes >= toMinutes(group.start_time_text) &&
    minutes < toMinutes(group.end_time_text)
  );
}

/** GET /management/schedule/?branch&f&search&now&as_of */
scheduleRouter.get('/schedule/', async (req, res) => {
  const org = req.user.organizationId;
  const branch = branchParam(req.query.branch);
  const work = await queryOne(
    `SELECT to_char(work_start, 'HH24:MI') AS start, to_char(work_end, 'HH24:MI') AS "end"
       FROM organizations WHERE id = $1`,
    [org],
  );
  const start = toMinutes(work?.start ?? '08:00');
  const end = toMinutes(work?.end ?? '20:00');
  const timeslots = Array.from({ length: Math.max(0, Math.ceil((end - start) / 30)) }, (_, i) =>
    toTime(start + i * 30),
  );
  const meta = {
    requested: req.query.as_of ?? null,
    available: false,
    available_from: null,
    slots: timeslots,
  };
  // O'tmish suratlari saqlanmaydi (prod: "Surat hali yig'ilmagan")
  if (req.query.as_of)
    return res.json({ data: { timeslots, rooms: [], teachers: {}, as_of: meta } });

  const tree = parseTree(req.query.f);
  let groups = (await loadGroups(org, { branchId: branch })).filter((g) =>
    matchesGroupSearch(g, req.query.search),
  );
  if (!tree.rules.some((rule) => rule.field === 'status'))
    groups = groups.filter((g) => g.status === 'active');
  groups = applyTree(groups, tree, groupAccessors);
  if (req.query.now === 'true' || req.query.now === '1') groups = groups.filter(isNow);

  const rooms = await query(
    `SELECT r.id, r.name, r.capacity, r.branch_id FROM rooms r JOIN branches b ON b.id = r.branch_id
      WHERE b.organization_id = $1 AND ($2::uuid IS NULL OR r.branch_id = $2) ORDER BY r.name`,
    [org, branch ?? null],
  );
  const byRoom = new Map();
  const today = todayIso();
  const roomOf = (id, name, capacity, branchId) => {
    const key = id ?? `none:${branchId}`;
    if (!byRoom.has(key))
      byRoom.set(key, {
        id: key,
        name: name ?? '—',
        capacity: capacity ?? 0,
        branch_id: branchId,
        days: {},
      });
    return byRoom.get(key);
  };
  for (const group of groups) {
    if (!group.start_time_text) continue;
    const item = {
      id: group.id,
      name: group.name,
      course_name: group.course_name,
      teacher_name: group.teacher_name,
      teacher_id: group.teacher_id,
      room_name: group.room_name,
      start_time: `${group.start_time_text}:00`,
      end_time: `${group.end_time_text ?? group.start_time_text}:00`,
      days_display: (group.days ?? []).map((d) => DAY_KEYS[d]),
      students_count: group.active_students_count + group.trial_students_count,
      active_students_count: group.active_students_count,
      trial_students_count: group.trial_students_count,
      frozen_students_count: group.frozen_students_count,
      debtor_students_count: group.debtor_students_count,
      custom_capacity: null,
      group_color: null,
      schedule_note: null,
      start_date: group.start_date,
      not_started: Boolean(group.start_date && group.start_date > today),
    };
    const daySchedules = group.day_schedules ?? [];
    for (const day of (group.days ?? []).map(Number)) {
      // Kun bo'yicha alohida vaqt / xona (group_day_schedules) bo'lsa — o'shani ishlatadi
      const own = daySchedules.find((d) => Number(d.day) === day);
      const roomRow = own?.room ? rooms.find((r) => r.id === own.room) : null;
      const room = roomRow
        ? roomOf(roomRow.id, roomRow.name, roomRow.capacity, roomRow.branch_id)
        : roomOf(group.room_id, group.room_name, group.room_capacity, group.branch_id);
      const card = own?.start_time
        ? {
            ...item,
            start_time: `${own.start_time}:00`,
            end_time: `${toTime(toMinutes(own.start_time) + (toMinutes(item.end_time) - toMinutes(item.start_time)))}:00`,
          }
        : item;
      const key = DAY_KEYS[day];
      room.days[key] = [...(room.days[key] ?? []), card].sort((a, b) =>
        a.start_time.localeCompare(b.start_time),
      );
    }
  }
  const teachers = {};
  for (const group of groups) {
    if (group.teacher_id) teachers[group.teacher_id] = group.teacher_name;
  }
  res.json({
    data: {
      timeslots,
      rooms: [...byRoom.values()].sort((a, b) => a.name.localeCompare(b.name)),
      teachers,
      as_of: meta,
    },
  });
});

/** GET /management/schedule-settings/ — rang chegaralari va karta maydonlari */
scheduleRouter.get('/schedule-settings/', async (req, res) => {
  res.json({
    color_thresholds: [
      { max_percent: 74, color: '#3b82f6', note: 'Böş joy bor (< 75%)' },
      { max_percent: 99, color: '#eab308', note: 'Deyarli töliq (75–99%)' },
      { max_percent: 100, color: '#22c55e', note: 'Töliq (ideal)' },
      { max_percent: 999, color: '#ef4444', note: 'Siğimdan oşgan' },
    ],
    color_labels: [],
    hidden_colors: [],
    card_slots: ['time', 'students_count', 'group_name', 'course_name', 'teacher', 'debtor_count'],
  });
});
