/**
 * Mock: O'quv bo'limi (LTV va ushlab qolish) — prod "IT Live academy" namunasidagi
 * raqamlar bilan bir xil: 20 ta to'lagan o'quvchi, jami 9 600 000 so'm, 5 ta "o'rta"
 * xavfdagi o'quvchi. Hisob-kitoblar (o'rtacha LTV, farq, oylik to'lov) server kabi
 * shu yerda bajariladi.
 */

import { ALL_BRANCHES } from '@/config/routes';
import { toIsoDate } from '@/utils/date';
import { storage } from '@/utils/storage';

import { MOCK_BRANCHES } from './mockData';
import { rosterStudents } from './mockRoster';

const SETTINGS_KEY = 'mock_oquv_settings';
const CONTACTS_KEY = 'mock_oquv_risk_contacts';

/** Kichik namuna chegarasi (sozlamadagi "Kam ma'lumot — şundan kam") */
const DEFAULT_MIN_SAMPLE = 15;

/**
 * To'lovlar: [talaba, to'lagan, hisobdagi oylar, manba]. Guruh ichidagi tartib — prod
 * "Öquvçilar" oynasidagi tartib. "Oylar" — o'qish muddati hisobi (oylik to'lov = jami ÷ oylar).
 */
const PAYMENTS = [
  ['Saidova Nilufar', 700000, 1, 'Tavsiya'],
  ['Qodirov Azizbek', 700000, 1, 'Instagram organik'],
  ['Aliyev Sardor', 700000, 1, 'Instagram organik'],
  ['Ismoilov Shoxrux', 350000, 2, 'Telegram reklama'],
  ['Ergashev Doniyor', 600000, 1, 'Telegram reklama'],
  ['Yusupova Malika', 600000, 1, 'Telegram reklama'],
  ['Karimov Javohir', 600000, 2, 'Instagram reklama'],
  ['Raximova Sevara', 300000, 1, 'Telegram reklama'],
  ['Olimov Temur', 600000, 1, 'Telegram reklama'],
  ['Ahmedova Dilfuza', 600000, 1, 'Telegram reklama'],
  ['Valiyev Sanjar', 300000, 1, 'Instagram reklama'],
  ['Hamidov Islom', 500000, 2, 'Instagram reklama'],
  ['Normatov Asadbek', 500000, 1, 'Telegram kanal'],
  ['Abdurahmonova Shahzoda', 500000, 1, 'Telegram kanal'],
  ['Qosimova Mohinur', 250000, 1, 'Telefon'],
  ['Tojiboyeva Gulnoza', 400000, 1, 'Instagram organik'],
  ['Usmonova Feruza', 400000, 1, 'Instagram reklama'],
  ["Jo'rayeva Zarina", 400000, 1, 'Instagram organik'],
  ["Xolmatov Ulug'bek", 400000, 1, 'Telefon'],
  ['Sobirov Akmal', 200000, 1, 'Tavsiya'],
];

/** Tizimdagi birinchi to'lov sanasi — undan oldingilari Modme'da qolgan */
const FIRST_PAYMENT = '2026-12-01';

/** Jalb xarajati (Marketing hisobotidan): reklama 1 500 000 so'm ÷ 20 ta to'lagan */
const ACQUISITION = { spend: 1500000, paid: 20 };

/** Xavf ro'yxati: [talaba, belgilar, oxirgi kelganidan beri kun] — prod'dagi 5 ta "o'rta" */
const RISK = [
  ['Rahimov Abbos', [{ key: 'debt' }, { key: 'new_student' }], 2],
  ['Usmonova Feruza', [{ key: 'low_attendance', value: 67 }, { key: 'new_student' }], 0],
  ['Mirzayev Behruz', [{ key: 'debt' }, { key: 'new_student' }], 2],
  ['Nazarov Otabek', [{ key: 'debt' }, { key: 'new_student' }], 0],
  ['Ergashev Doniyor', [{ key: 'low_attendance', value: 67 }, { key: 'new_student' }], 0],
];

const DEFAULT_RISK = {
  consec_absent: { on: true, value: 2, weight: 3 },
  no_show: { on: true, value: 10, weight: 3 },
  never_came: { on: true, value: 7, weight: 3 },
  low_attendance: { on: true, value: 70, weight: 2 },
  debt: { on: true, value: 30, weight: 2 },
  late: { on: true, value: 3, weight: 1 },
  teacher_changed: { on: true, value: 30, weight: 1 },
  new_student: { on: true, value: 30, multiplier: 1.5 },
  levels: { high: 5, mid: 3 },
  auto_task_high: true,
};

const clone = (value) => JSON.parse(JSON.stringify(value));
const sum = (list, pick) => list.reduce((total, item) => total + (pick(item) ?? 0), 0);
/** Server kabi yaxlitlash (1 xona, yarmi juftga): 1.25 → 1.2, 1.15 → 1.1 */
const round1 = (value) => Math.round(value * 10 - 1e-9) / 10;
const branchName = (id) => MOCK_BRANCHES.find((b) => b.id === id)?.name ?? '';
const teacherKey = (name) => `t-${name.toLowerCase().replace(/[^a-z]+/g, '-')}`;
const inBranch = (branchId, id) => !branchId || branchId === ALL_BRANCHES || branchId === id;

const timeSlot = (time) => {
  const hour = Number(time.slice(0, 2));
  if (hour < 12) return 'morning';
  if (hour < 15) return 'day';
  return 'evening';
};

/** Talabaning faol guruhi (sinovdagilar va boshqa holatlar hisobga kirmaydi) */
const activeMembership = (student) => student.groups.find((m) => m.status === 'studying');

/** To'lagan talabalar — guruh, filial va kesim maydonlari bilan */
function payers(branchId) {
  const students = rosterStudents(ALL_BRANCHES);
  return PAYMENTS.map(([name, paid, span, source], index) => {
    const student = students.find((s) => s.full_name === name);
    const membership = student && activeMembership(student);
    if (!membership) return null;
    const group = membership.groupData;
    return {
      studentId: student.id,
      name,
      paid,
      span,
      months: 1,
      date: `2026-12-0${(index % 5) + 1}`,
      source,
      gender: student.gender,
      group,
      branchId: group.branchId,
    };
  })
    .filter(Boolean)
    .filter((p) => inBranch(branchId, p.branchId));
}

/** Kesim → [kalit, nom, qo'shimcha] */
const CUTS = {
  filial: (p) => [p.branchId, branchName(p.branchId)],
  ustoz: (p) => [teacherKey(p.group.teacher), p.group.teacher],
  kurs: (p) => [p.group.course, p.group.course],
  guruh: (p) => [p.group.id, p.group.name],
  kelgan_oyi: (p) => [p.date.slice(0, 7), p.date.slice(0, 7)],
  manba: (p) => [p.source, p.source],
  sotuvchi: () => ['', null],
  dars_vaqti: (p) => [timeSlot(p.group.time), timeSlot(p.group.time)],
  kunlar: (p) => [String(p.group.days.length), String(p.group.days.length)],
  jins: (p) => [p.gender, p.gender],
};

/** Bir to'plam bo'yicha ko'rsatkichlar */
function aggregate(list) {
  const students = list.length;
  const total = sum(list, (p) => p.paid);
  const spans = sum(list, (p) => p.span);
  return {
    students,
    total,
    total_net: total,
    avg_ltv: students ? Math.round(total / students) : null,
    avg_net: students ? Math.round(total / students) : null,
    avg_months: students ? round1(spans / students) : undefined,
    monthly: spans ? Math.round(total / spans) : null,
  };
}

/** Markaz (umumiy) ko'rsatkichlari — o'qish muddati to'langan oylar bo'yicha */
function centerOf(list) {
  const students = list.length;
  const total = sum(list, (p) => p.paid);
  const months = sum(list, (p) => p.months);
  return {
    students,
    total,
    total_net: total,
    avg_ltv: students ? Math.round(total / students) : null,
    avg_net: students ? Math.round(total / students) : null,
    avg_months: students ? round1(months / students) : null,
    monthly: months ? Math.round(total / months) : null,
    half_life: null,
    half_life_min: null,
    left_avg: null,
  };
}

const inPeriod = (date, { date_from: from, date_to: to }) =>
  (!from || date >= from) && (!to || date <= to);

/** Retention davri: prod serveri qaytargan oraliq ("12 oy" — yil almashishida xato bilan) */
function retentionPeriod(today) {
  const month = today.getMonth() + 2;
  const from =
    month > 12
      ? `${today.getFullYear() + 1}-01-01`
      : `${today.getFullYear() - 1}-${String(month).padStart(2, '0')}-01`;
  return { from, to: toIsoDate(today) };
}

const daysAgo = (today, days) => {
  const date = new Date(today);
  date.setDate(date.getDate() - days);
  return toIsoDate(date);
};

const contacts = () => storage.getJSON(CONTACTS_KEY) ?? {};

export const mockOquv = {
  ltv(branchId, params) {
    const today = new Date();
    const period = {
      from: params.date_from ?? FIRST_PAYMENT,
      to: params.date_to ?? toIsoDate(today),
    };
    const scope = payers(branchId)
      .filter((p) => inPeriod(p.date, { date_from: period.from, date_to: period.to }))
      .filter((p) => !params.branch || p.branchId === params.branch)
      .filter((p) => !params.teacher || teacherKey(p.group.teacher) === params.teacher)
      .filter((p) => !params.course || p.group.course === params.course);

    const center = centerOf(scope);
    const minSample = this.settings().min_sample;
    const cut = CUTS[params.cut] ? params.cut : 'filial';
    const buckets = new Map();
    scope.forEach((p) => {
      const [key, name] = CUTS[cut](p);
      if (!buckets.has(key)) buckets.set(key, { key, name, list: [] });
      buckets.get(key).list.push(p);
    });

    const rows = [...buckets.values()].map(({ key, name, list }) => {
      const stats = aggregate(list);
      const row = {
        key,
        name,
        ...stats,
        diff_pct: center.avg_ltv
          ? Math.round(((stats.avg_ltv - center.avg_ltv) / center.avg_ltv) * 100)
          : null,
        few: stats.students < minSample,
      };
      if (cut === 'ustoz') {
        row.groups = String(new Set(list.map((p) => p.group.id)).size);
        row.starters = 0;
        row.starters_studying = 0;
      }
      return row;
    });

    return {
      period,
      legacy: false,
      can: { money: true, net: true, leadership: true },
      center,
      rows,
    };
  },

  ltvStudents(branchId, { group, date_from: from, date_to: to }) {
    const paid = new Map(
      payers(branchId)
        .filter((p) => inPeriod(p.date, { date_from: from, date_to: to }))
        .map((p) => [p.studentId, p]),
    );
    const order = PAYMENTS.map(([name]) => name);
    const rows = rosterStudents(branchId)
      .filter((s) => s.groups.some((m) => m.group === group && m.status === 'studying'))
      .map((s) => ({
        student_id: s.id,
        name: s.full_name,
        status: 'studying',
        months: 1,
        paid: paid.get(s.id)?.paid ?? 0,
        net: paid.get(s.id)?.paid ?? 0,
        order: order.indexOf(s.full_name),
      }))
      .sort((a, b) => b.paid - a.paid || a.order - b.order);
    return { can: { money: true, net: true }, rows };
  },

  ltvCohorts() {
    return { can: { money: true }, rows: [] };
  },

  acquisition() {
    return {
      cps: Math.round(ACQUISITION.spend / ACQUISITION.paid),
      spend: ACQUISITION.spend,
      paid: ACQUISITION.paid,
      unconverted: [],
    };
  },

  retention(branchId, cut, params) {
    const today = new Date();
    const period = {
      from: params.date_from ?? retentionPeriod(today).from,
      to: params.date_to ?? toIsoDate(today),
    };
    const prevMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
    const risk = this.risk(branchId, 'high');
    const empty = { n: 0, stayed: 0, pct: null };
    return {
      period,
      meta: {
        trial_from: period.from,
        trial_to: toIsoDate(prevMonthEnd),
        churn_month: toIsoDate(prevMonthEnd).slice(0, 7),
        legacy_start: null,
      },
      total: {
        trial: empty,
        d30: empty,
        d60: empty,
        churn: { n: 0, left: 0, frozen: 0, pct: null },
        risk: { high: risk.counts.high, mid: risk.counts.mid },
      },
      rows: [],
    };
  },

  retentionCohorts() {
    const today = new Date();
    return {
      cohorts: [],
      courses: { days: 60, from: daysAgo(today, 90), to: daysAgo(today, 60), rows: [] },
    };
  },

  retentionReasons(branchId, params) {
    return {
      from: params.date_from ?? retentionPeriod(new Date()).from,
      to: params.date_to ?? toIsoDate(new Date()),
      total: 0,
      lost: 0,
      frozen: 0,
      unknown_pct: null,
      rows: [],
      process: {},
    };
  },

  risk(branchId, level) {
    const today = new Date();
    const students = rosterStudents(branchId);
    const log = contacts();
    const entries = RISK.map(([name, signals, ago], index) => {
      const student = students.find((s) => s.full_name === name);
      const membership = student && activeMembership(student);
      if (!membership) return null;
      const id = index + 1;
      const last = (log[id] ?? [])[0];
      return {
        id,
        student_id: student.id,
        name,
        phone: student.phone_number,
        course_name: membership.groupData.course,
        group_name: membership.groupData.name,
        level: 'mid',
        signals,
        last_present: daysAgo(today, ago),
        last_result: last?.result || null,
        task_id: null,
      };
    }).filter(Boolean);
    const counts = {
      high: entries.filter((e) => e.level === 'high').length,
      mid: entries.filter((e) => e.level === 'mid').length,
      low: entries.filter((e) => e.level === 'low').length,
    };
    return {
      rows: entries.filter((e) => e.level === level),
      counts,
      frozen_count: 0,
      updated: toIsoDate(today),
      stale_groups: [],
      can_work: true,
    };
  },

  frozen() {
    return { rows: [], count: 0 };
  },

  riskRefresh() {
    return { opened: 0, closed: 0 };
  },

  riskContacts(entryId) {
    return contacts()[entryId] ?? [];
  },

  riskResult(entryId, { result, channel, note }) {
    const log = contacts();
    const entry = { id: Date.now(), at: toIsoDate(new Date()), channel, result, note, actor: null };
    storage.setJSON(CONTACTS_KEY, { ...log, [entryId]: [entry, ...(log[entryId] ?? [])] });
  },

  settings() {
    const saved = storage.getJSON(SETTINGS_KEY) ?? {};
    return {
      risk: { ...clone(DEFAULT_RISK), ...saved.risk },
      defaults: clone(DEFAULT_RISK),
      task_responsible: saved.task_responsible ?? {},
      min_sample: saved.min_sample ?? DEFAULT_MIN_SAMPLE,
      responsible: MOCK_BRANCHES.map((b) => ({ branch_id: b.id, name: b.name, users: [] })),
    };
  },

  saveSettings(payload) {
    storage.setJSON(SETTINGS_KEY, payload);
  },

  modmeHistory() {
    return { job: null, legacy: { payment: 0, charge: 0 }, raw: null };
  },
};
