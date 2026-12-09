/**
 * Davomat hisoboti (prod `/reports/attendance`, API `GET /management/reports/attendance/`):
 * davomat qilinganlar / kelganlar / kelmaganlar ulushi, kechikib belgilanganlar, keyin
 * tahrirlanganlar, kunlik va hafta kunlari kesimi, guruhlar, ustozlar, ko'p qoldirganlar va
 * kelmay chiqarilganlar. `export=xlsx` — Excel fayl.
 *
 * "Katak" — dars kuni × shu kuni guruhda o'qiyotgan o'quvchi (a'zolik davri, shaxsiy kunlar,
 * bekor qilingan / ko'chirilgan darslar hisobga olinadi). Kelajak kunlari hisoblanmaydi.
 */
import ExcelJS from 'exceljs';
import { Router } from 'express';

import { query } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { addDays, lessonDates } from '#src/modules/billing/billing.js';
import { pick } from '#src/utils/i18n.js';
import { branchParam, todayIso } from '#src/utils/request.js';

import { applyChanges, loadChanges } from './lessonChanges.js';

export const attendanceReportRouter = Router();
attendanceReportRouter.use(requireAuth);

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const EXITED = new Set(['left', 'transferred', 'completed']);
const STATUS_KEY = { '+': 'present', 1: 'late', '-': 'absent', 0: 'excused' };

const pct = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0);
const isoWeekday = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1;
};
const dayDiff = (from, to) => {
  const [a, b] = [from, to].map((iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  });
  return Math.round((b - a) / 864e5);
};
const tashkentDate = (timestamp) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: process.env.TZ || 'Asia/Tashkent' }).format(
    new Date(timestamp),
  );

/** Davr: standart — joriy oy boshidan oxirigacha (prod ham shunday) */
function period(req) {
  const today = todayIso();
  const from = ISO.test(req.query.date_from ?? '') ? req.query.date_from : `${today.slice(0, 8)}01`;
  const monthEnd = (() => {
    const [y, m] = from.split('-').map(Number);
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  })();
  const to = ISO.test(req.query.date_to ?? '') ? req.query.date_to : monthEnd;
  return { from, to: to < from ? from : to, today };
}

function memberWindow(member) {
  const exit = EXITED.has(member.status)
    ? member.left_date
    : member.status === 'frozen'
      ? member.frozen_date
      : null;
  return { from: member.enrolled_date, to: exit ? addDays(exit, -1) : null };
}
const inWindow = (window, date) => date >= window.from && (!window.to || date <= window.to);

const emptyCounts = () => ({
  present: 0,
  late: 0,
  absent: 0,
  excused: 0,
  unmarked: 0,
  late_marked: 0,
});

/** Hisobot uchun xom ma'lumot: guruhlar, a'zolar, dars sanalari, belgilar va kataklar */
async function collect(req) {
  const org = req.user.organizationId;
  const branch = branchParam(req.query.branch);
  const { from, to, today } = period(req);
  const until = to < today ? to : today;
  const params = [org];
  let branchSql = '';
  if (branch) {
    params.push(branch);
    branchSql = `AND g.branch_id = $${params.length}`;
  }
  const groups = await query(
    `SELECT g.id, g.name, g.days, g.start_date, g.end_date, g.teacher_id, g.branch_id,
            t.full_name AS teacher_name, b.name AS branch_name
       FROM groups g
       LEFT JOIN teachers t ON t.id = g.teacher_id
       JOIN branches b ON b.id = g.branch_id
      WHERE g.organization_id = $1 AND g.status <> 'archived' ${branchSql}
      ORDER BY g.name`,
    params,
  );
  const ids = groups.map((g) => g.id);
  if (!ids.length) return { from, to, today, groups: [], cells: [], records: [], members: [] };
  const [members, records] = await Promise.all([
    query(
      `SELECT m.group_id, m.student_id, m.status, m.enrolled_date, m.frozen_date, m.left_date,
              m.custom_days, s.full_name, s.phone_number AS phone
         FROM group_students m JOIN students s ON s.id = m.student_id
        WHERE m.group_id = ANY($1::uuid[]) AND NOT s.is_archived`,
      [ids],
    ),
    query(
      `SELECT a.group_id, a.student_id, a.date, a.status, a.marked_at, a.edited_at, a.edited_by,
              NULLIF(concat_ws(' ', mu.first_name, mu.last_name), '') AS marked_by_name,
              NULLIF(concat_ws(' ', eu.first_name, eu.last_name), '') AS edited_by_name
         FROM attendance a
         LEFT JOIN users mu ON mu.id = a.marked_by
         LEFT JOIN users eu ON eu.id = a.edited_by
        WHERE a.group_id = ANY($1::uuid[]) AND a.date BETWEEN $2 AND $3`,
      [ids, from, until],
    ),
  ]);
  const recordOf = new Map(records.map((r) => [`${r.group_id}:${r.student_id}:${r.date}`, r]));

  // Kataklar: har bir dars kuni × shu kuni guruhda bo'lgan o'quvchi
  const cells = [];
  const lessons = new Map();
  for (const group of groups) {
    const schedule = {
      days: group.days,
      group_start_date: group.start_date,
      group_end_date: group.end_date,
    };
    const changes = await loadChanges(group.id, from, until);
    const dates =
      from <= until
        ? [...applyChanges(lessonDates(schedule, from, until), changes, from, until)]
            .filter((date) => !changes.canceled.has(date))
            .sort()
        : [];
    lessons.set(group.id, dates);
    for (const member of members.filter((m) => m.group_id === group.id)) {
      const window = memberWindow(member);
      const ownDays = member.custom_days?.length ? new Set(member.custom_days.map(Number)) : null;
      for (const date of dates) {
        if (!inWindow(window, date)) continue;
        if (ownDays && !ownDays.has(isoWeekday(date)) && !changes.movedTo.has(date)) continue;
        const record = recordOf.get(`${group.id}:${member.student_id}:${date}`) ?? null;
        // Bugungi dars hali tugamagan bo'lishi mumkin — belgilanmagan katak hisoblanmaydi
        if (!record && date === today) continue;
        cells.push({ group, member, date, record });
      }
    }
    // Jadvaldan tashqari kunga qo'yilgan belgilar ham hisobga kiradi
    for (const record of records.filter((r) => r.group_id === group.id)) {
      if (dates.includes(record.date)) continue;
      const member = members.find(
        (m) => m.group_id === group.id && m.student_id === record.student_id,
      );
      if (member) cells.push({ group, member, date: record.date, record });
    }
  }
  return { from, to, today, groups, members, records, cells, lessons };
}

/** Katakni hisobga qo'shadi */
function count(target, cell) {
  if (!cell.record) {
    target.unmarked += 1;
    return;
  }
  target[STATUS_KEY[cell.record.status]] += 1;
  if (tashkentDate(cell.record.marked_at) > cell.date) target.late_marked += 1;
}

const withRates = (row) => {
  const marked = row.present + row.late + row.absent + row.excused;
  return {
    ...row,
    marked,
    marked_rate: pct(marked, marked + row.unmarked),
    rate: pct(row.present + row.late, marked),
    late_marked_pct: pct(row.late_marked, marked),
  };
};

export async function buildReport(req) {
  const data = await collect(req);
  const { cells, groups, members, lessons } = data;
  const total = emptyCounts();
  cells.forEach((cell) => count(total, cell));
  const summaryRow = withRates(total);
  const marked = summaryRow.marked;

  // Kechikib belgilanganlar: belgi qo'yilgan kun − dars kuni
  const delays = { next_day: 0, d2_7: 0, d8plus: 0 };
  const lateRows = new Map();
  for (const cell of cells) {
    if (!cell.record) continue;
    const markedOn = tashkentDate(cell.record.marked_at);
    const delay = dayDiff(cell.date, markedOn);
    if (delay < 1) continue;
    if (delay === 1) delays.next_day += 1;
    else if (delay <= 7) delays.d2_7 += 1;
    else delays.d8plus += 1;
    const key = `${cell.group.id}:${cell.date}:${markedOn}`;
    const row = lateRows.get(key) ?? {
      date: cell.date,
      group_id: cell.group.id,
      group_name: cell.group.name,
      teacher_id: cell.group.teacher_id,
      teacher_name: cell.group.teacher_name,
      marked_on: markedOn,
      delay_days: delay,
      marked_by: cell.record.marked_by_name,
      total_marks: 0,
    };
    row.total_marks += 1;
    lateRows.set(key, row);
  }

  // Keyin tahrirlangan belgilar — muallif bo'yicha
  const byAuthor = new Map();
  for (const cell of cells) {
    if (!cell.record?.edited_at) continue;
    const name = cell.record.edited_by_name ?? '—';
    byAuthor.set(name, (byAuthor.get(name) ?? 0) + 1);
  }
  const edited = [...byAuthor.entries()]
    .map(([author, value]) => ({ author_name: author, count: value }))
    .sort((a, b) => b.count - a.count);

  // Kunlik va hafta kunlari
  const daily = new Map();
  const weekdays = new Map();
  for (const cell of cells) {
    const day = daily.get(cell.date) ?? { date: cell.date, ...emptyCounts() };
    count(day, cell);
    daily.set(cell.date, day);
    const weekday = isoWeekday(cell.date);
    const week = weekdays.get(weekday) ?? { weekday, ...emptyCounts() };
    count(week, cell);
    weekdays.set(weekday, week);
  }

  // Guruhlar va ustozlar kesimi
  const groupRows = groups
    .map((group) => {
      const own = cells.filter((cell) => cell.group.id === group.id);
      const counts = emptyCounts();
      own.forEach((cell) => count(counts, cell));
      return withRates({
        id: group.id,
        name: group.name,
        teacher_id: group.teacher_id,
        teacher_name: group.teacher_name,
        branch_name: group.branch_name,
        students: new Set(own.map((cell) => cell.member.student_id)).size,
        lessons: (lessons.get(group.id) ?? []).length,
        ...counts,
      });
    })
    .filter((row) => row.lessons > 0 || row.marked > 0);
  const teachers = new Map();
  for (const row of groupRows) {
    if (!row.teacher_id) continue;
    const teacher = teachers.get(row.teacher_id) ?? {
      id: row.teacher_id,
      name: row.teacher_name,
      groups_count: 0,
      students: 0,
      lessons: 0,
      ...emptyCounts(),
    };
    teacher.groups_count += 1;
    teacher.students += row.students;
    teacher.lessons += row.lessons;
    for (const key of Object.keys(emptyCounts())) teacher[key] += row[key];
    teachers.set(row.teacher_id, teacher);
  }

  // Ko'p qoldirganlar: davrda kelmagan (sababsiz) darsi bor o'quvchilar, ketma-ket qoldirish bilan
  const absentees = [];
  for (const member of members) {
    const own = cells
      .filter((cell) => cell.member === member && cell.record)
      .sort((a, b) => (a.date < b.date ? -1 : 1));
    const missed = own.filter((cell) => cell.record.status === '-').length;
    if (!missed || EXITED.has(member.status)) continue;
    let streak = 0;
    for (let i = own.length - 1; i >= 0 && own[i].record.status === '-'; i -= 1) streak += 1;
    const group = groups.find((g) => g.id === member.group_id);
    absentees.push({
      student_id: member.student_id,
      student_name: member.full_name,
      phone: member.phone,
      group_id: member.group_id,
      group_name: group?.name,
      missed,
      streak,
      last_absent_date: [...own].reverse().find((cell) => cell.record.status === '-')?.date,
    });
  }
  absentees.sort((a, b) => b.streak - a.streak || b.missed - a.missed);

  // Kelmay chiqarilganlar: guruhdan chiqqan, oxirgi belgisi "kelmadi" yoki "sababli"
  const lastMarks = await query(
    `SELECT DISTINCT ON (a.group_id, a.student_id) a.group_id, a.student_id, a.date, a.status
       FROM attendance a WHERE a.group_id = ANY($1::uuid[])
      ORDER BY a.group_id, a.student_id, a.date DESC`,
    [groups.map((g) => g.id)],
  );
  const lastOf = new Map(lastMarks.map((r) => [`${r.group_id}:${r.student_id}`, r]));
  const removed = members
    .filter((m) => m.status === 'left' && m.left_date >= data.from && m.left_date <= data.to)
    .map((member) => ({ member, last: lastOf.get(`${member.group_id}:${member.student_id}`) }))
    .filter(({ last }) => last && (last.status === '-' || last.status === '0'))
    .map(({ member, last }) => {
      const group = groups.find((g) => g.id === member.group_id);
      return {
        student_id: member.student_id,
        student_name: member.full_name,
        phone: member.phone,
        group_id: member.group_id,
        group_name: group?.name,
        teacher_id: group?.teacher_id ?? null,
        teacher_name: group?.teacher_name ?? null,
        left_date: member.left_date,
        last_status: STATUS_KEY[last.status],
        last_date: last.date,
      };
    });

  const branches = [...new Set(groups.map((g) => g.branch_id))];
  return {
    period: { date_from: data.from, date_to: data.to },
    branches,
    summary: {
      ...summaryRow,
      attended: total.present + total.late,
      missed: total.absent + total.excused,
      missed_rate: pct(total.absent + total.excused, marked),
      present_pct: pct(total.present, marked),
      late_pct: pct(total.late, marked),
      absent_pct: pct(total.absent, marked),
      excused_pct: pct(total.excused, marked),
      late_marked_split: {
        next_day: delays.next_day,
        d2_7: delays.d2_7,
        d8plus: delays.d8plus,
      },
      edited_total: edited.reduce((sum, row) => sum + row.count, 0),
      edited_by_author: edited,
      lessons_held: groupRows.reduce((sum, row) => sum + row.lessons, 0),
      groups_count: groupRows.length,
      students_count: new Set(cells.map((cell) => cell.member.student_id)).size,
      total_marks: marked,
    },
    daily: [...daily.values()].sort((a, b) => (a.date < b.date ? -1 : 1)),
    weekdays: [...weekdays.values()]
      .map((row) => ({ weekday: row.weekday, rate: withRates(row).rate }))
      .sort((a, b) => a.weekday - b.weekday),
    groups: groupRows,
    teachers: [...teachers.values()].map(withRates),
    absentees,
    late_marked: [...lateRows.values()].sort((a, b) => (a.date < b.date ? 1 : -1)),
    removed_absent: removed,
  };
}

const T = {
  title: { uz: 'Davomat hisoboti', ru: 'Отчёт по посещаемости', en: 'Attendance report' },
  groups: { uz: 'Guruhlar', ru: 'Группы', en: 'Groups' },
  teachers: { uz: 'Ustozlar', ru: 'Учителя', en: 'Teachers' },
  absentees: { uz: "Ko'p qoldirganlar", ru: 'Часто пропускают', en: 'Frequent absentees' },
  head: {
    uz: [
      'Nomi',
      'Ustoz',
      "O'quvchilar",
      'Darslar',
      'Vaqtida',
      'Kechikkan',
      'Kelmagan',
      'Sababli',
      "Bo'sh",
      'Davomat %',
      'Qatnashgan %',
    ],
    ru: [
      'Название',
      'Учитель',
      'Ученики',
      'Уроки',
      'Вовремя',
      'Опоздал',
      'Не пришёл',
      'Уважительно',
      'Пусто',
      'Отмечено %',
      'Посещаемость %',
    ],
    en: [
      'Name',
      'Teacher',
      'Students',
      'Lessons',
      'On time',
      'Late',
      'Absent',
      'Excused',
      'Empty',
      'Marked %',
      'Attended %',
    ],
  },
  absentHead: {
    uz: ["O'quvchi", 'Telefon', 'Guruh', 'Qoldirgan', 'Ketma-ket', 'Oxirgi qoldirgan'],
    ru: ['Ученик', 'Телефон', 'Группа', 'Пропуски', 'Подряд', 'Последний пропуск'],
    en: ['Student', 'Phone', 'Group', 'Missed', 'Streak', 'Last absence'],
  },
};

/** GET /management/reports/attendance/?date_from&date_to&branch[&export=xlsx] */
attendanceReportRouter.get('/attendance/', async (req, res) => {
  const report = await buildReport(req);
  if (req.query.export !== 'xlsx') return res.json({ data: report });
  const book = new ExcelJS.Workbook();
  const addTable = (name, head, rows) => {
    const sheet = book.addWorksheet(name);
    sheet.addRow([
      `${pick(req.lang, T.title)} · ${report.period.date_from} — ${report.period.date_to}`,
    ]);
    sheet.addRow(head).font = { bold: true };
    rows.forEach((row) => sheet.addRow(row));
    sheet.columns.forEach((column, index) => {
      column.width = index === 0 ? 26 : 14;
    });
  };
  const head = T.head[req.lang] ?? T.head.uz;
  const line = (row, first, second) => [
    first,
    second ?? '',
    row.students,
    row.lessons,
    row.present,
    row.late,
    row.absent,
    row.excused,
    row.unmarked,
    row.marked_rate,
    row.rate,
  ];
  addTable(
    pick(req.lang, T.groups),
    head,
    report.groups.map((row) => line(row, row.name, row.teacher_name)),
  );
  addTable(
    pick(req.lang, T.teachers),
    head,
    report.teachers.map((row) => line(row, row.name, '')),
  );
  addTable(
    pick(req.lang, T.absentees),
    T.absentHead[req.lang] ?? T.absentHead.uz,
    report.absentees.map((row) => [
      row.student_name,
      row.phone,
      row.group_name,
      row.missed,
      row.streak,
      row.last_absent_date,
    ]),
  );
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="davomat-${report.period.date_from}-${report.period.date_to}.xlsx"`,
  );
  await book.xlsx.write(res);
  return res.end();
});

/** GET /management/reports/attendance/students/?date&status — kunlik grafikdagi segment ro'yxati */
attendanceReportRouter.get('/attendance/students/', async (req, res) => {
  const date = ISO.test(req.query.date ?? '') ? req.query.date : null;
  const status = String(req.query.status ?? '');
  const data = await collect({
    ...req,
    query: {
      ...req.query,
      date_from: date ?? req.query.date_from,
      date_to: date ?? req.query.date_to,
    },
  });
  const students = data.cells
    .filter((cell) => (date ? cell.date === date : true))
    .filter((cell) =>
      status === 'unmarked'
        ? !cell.record
        : cell.record && STATUS_KEY[cell.record.status] === status,
    )
    .map((cell) => ({
      student_id: cell.member.student_id,
      student_name: cell.member.full_name,
      phone: cell.member.phone,
      group_id: cell.group.id,
      group_name: cell.group.name,
      date: cell.date,
      status: cell.record ? STATUS_KEY[cell.record.status] : 'unmarked',
    }));
  res.json({ data: { students } });
});
