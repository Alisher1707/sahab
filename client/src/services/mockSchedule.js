/**
 * Mock: dars jadvali (prod `GET /management/schedule/`) — mock guruhlardan yig'iladi.
 * Javob prod shaklida: { timeslots, rooms: [{ id, name, capacity, branch_id, days: { Du: [...] } }], as_of }.
 * Xalqlar do'stligi filialida guruh yo'q — prod'dagidek "Darslar belgilanmagan".
 */

import { ALL_BRANCHES } from '@/config/routes';
import { applyTree, parseTree } from '@/utils/filterTree';
import { DAY_KEYS } from '@/utils/schedule';

import { groupAccessors } from './mockFilterSchemas';
import { rosterGroups, rosterStudents } from './mockRoster';

const ROOM_CAPACITY = { 'Kompyuter xonasi': 12, '101-xona': 16, '102-xona': 14 };
const WORK_START = '08:00';
const WORK_END = '20:00';

const toMinutes = (time) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Ish vaqti bo'yicha 30 daqiqalik ustunlar: 08:00, 08:30 ... 19:30 */
const TIMESLOTS = Array.from(
  { length: (toMinutes(WORK_END) - toMinutes(WORK_START)) / 30 },
  (_, i) => toTime(toMinutes(WORK_START) + i * 30),
);

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Hozir dars bo'layotgan guruhmi (bugungi kun va joriy vaqt oralig'ida) */
const isNow = (group) => {
  const now = new Date();
  const day = now.getDay() === 0 ? 7 : now.getDay();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return (
    group.days.includes(day) &&
    minutes >= toMinutes(group.time) &&
    minutes < toMinutes(group.endTime)
  );
};

export const mockSchedule = {
  get(branchId, { f, now, as_of: asOf } = {}) {
    const meta = {
      requested: asOf ?? null,
      available: false,
      available_from: null,
      slots: TIMESLOTS,
    };
    // Ötmiş suratlari hali yig'ilmagan (prod: "Surat hali yiğilmagan")
    if (asOf) return { timeslots: TIMESLOTS, rooms: [], teachers: {}, as_of: meta };

    const students = rosterStudents(ALL_BRANCHES);
    const tree = parseTree(f);
    let groups = rosterGroups(branchId).filter((g) =>
      tree.rules.some((r) => r.field === 'status') ? true : g.status === 'active',
    );
    groups = applyTree(groups, tree, groupAccessors);
    if (now) groups = groups.filter(isNow);

    const rooms = new Map();
    for (const group of groups) {
      if (!rooms.has(group.room)) {
        rooms.set(group.room, {
          id: `room-${group.room}`,
          name: group.room,
          capacity: ROOM_CAPACITY[group.room] ?? 0,
          branch_id: group.branchId,
          days: {},
        });
      }
      const room = rooms.get(group.room);
      const members = students.flatMap((s) =>
        s.groups.filter((m) => m.group === group.id).map(() => s),
      );
      const item = {
        id: group.id,
        name: group.name,
        course_name: group.course,
        teacher_name: group.teacher,
        teacher_id: null,
        room_name: group.room,
        start_time: `${group.time}:00`,
        end_time: `${group.endTime}:00`,
        days_display: group.days.map((d) => DAY_KEYS[d]),
        students_count: group.active_students_count + group.trial_students_count,
        active_students_count: group.active_students_count,
        trial_students_count: group.trial_students_count,
        frozen_students_count: group.frozen_students_count,
        debtor_students_count: members.filter((s) => s.balance < 0).length,
        custom_capacity: null,
        group_color: null,
        schedule_note: null,
        start_date: group.startDate,
        not_started: group.startDate > todayIso(),
      };
      for (const day of group.days) {
        const key = DAY_KEYS[day];
        room.days[key] = [...(room.days[key] ?? []), item].sort((a, b) =>
          a.start_time.localeCompare(b.start_time),
        );
      }
    }

    return {
      timeslots: TIMESLOTS,
      rooms: [...rooms.values()].sort((a, b) => a.name.localeCompare(b.name)),
      teachers: {},
      as_of: meta,
    };
  },

  /** Jadval sozlamalari (prod `GET /management/schedule-settings/`): rang chegaralari va izohlari */
  settings() {
    return {
      color_thresholds: [
        { max_percent: 74, color: '#3b82f6', note: 'Böş joy bor (< 75%)' },
        { max_percent: 99, color: '#eab308', note: 'Deyarli töliq (75–99%)' },
        { max_percent: 100, color: '#22c55e', note: 'Töliq (ideal)' },
        { max_percent: 999, color: '#ef4444', note: 'Siğimdan oşgan' },
      ],
      color_labels: [],
      hidden_colors: [],
      card_slots: [
        'time',
        'students_count',
        'group_name',
        'course_name',
        'teacher',
        'debtor_count',
      ],
    };
  },
};
