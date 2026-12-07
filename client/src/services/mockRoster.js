/**
 * Mock: talabalar va guruhlar ro'yxati — prod namunasidagi ("IT Live sayxun filial")
 * 26 ta talaba va 5 ta guruh. Xalqlar do'stligi filiali bo'sh (prod'dagidek).
 * Talaba qo'shish oynasida yaratilganlar ham shu ro'yxatga qo'shiladi.
 */

import { storage } from '@/utils/storage';

import { ALL_BRANCHES, MOCK_BRANCHES } from './mockData';

const [SAYXUN] = MOCK_BRANCHES;
const CREATED_KEY = 'mock_created_students';
const ARCHIVED_KEY = 'mock_archived_students';
const GROUP_STATUS_KEY = 'mock_group_status';

const archived = (key) => new Set(storage.getJSON(key) ?? []);

/** Arxivlash (ro'yxatdan yashirish) — localStorage'da saqlanadi */
export function archiveItems(kind, ids) {
  if (kind === 'groups') {
    ids.forEach((id) => setGroupStatus(id, 'archived'));
    return;
  }
  storage.setJSON(ARCHIVED_KEY, [...new Set([...(storage.getJSON(ARCHIVED_KEY) ?? []), ...ids])]);
}

/** Guruh holatini o'zgartirish (yakunlash / arxivlash) */
export function setGroupStatus(id, status) {
  storage.setJSON(GROUP_STATUS_KEY, { ...(storage.getJSON(GROUP_STATUS_KEY) ?? {}), [id]: status });
}

/** days: 1 — dushanba ... 7 — yakshanba */
export const ROSTER_GROUPS = [
  {
    id: 'g-frontend-02',
    name: 'Frontend-02',
    course: 'Frontend dasturlash',
    teacher: 'Rustamov Jasur',
    days: [2, 4, 6],
    time: '18:00',
    endTime: '20:00',
    room: 'Kompyuter xonasi',
    startDate: '2026-11-02',
    price: 600000,
  },
  {
    id: 'g-foundation-01',
    name: 'Foundation-01',
    course: 'Foundation dasturlash (12-18 yosh)',
    teacher: 'Abdullayeva Madina',
    days: [2, 4, 6],
    time: '09:00',
    endTime: '10:30',
    room: '101-xona',
    startDate: '2026-10-06',
    price: 500000,
  },
  {
    id: 'g-savod-01',
    name: 'Savodxonlik-01',
    course: 'Kompyuter savodxonligi',
    teacher: 'Karimova Dilnoza',
    days: [1, 3, 5],
    time: '10:00',
    endTime: '11:30',
    room: '102-xona',
    startDate: '2026-10-05',
    price: 400000,
  },
  {
    id: 'g-python-01',
    name: 'Python-01',
    course: 'Python Backend',
    teacher: 'Tursunov Bekzod',
    days: [2, 4, 6],
    time: '16:00',
    endTime: '18:00',
    room: 'Kompyuter xonasi',
    startDate: '2026-09-15',
    price: 700000,
  },
  {
    id: 'g-frontend-01',
    name: 'Frontend-01',
    course: 'Frontend dasturlash',
    teacher: 'Rustamov Jasur',
    days: [1, 3, 5],
    time: '14:00',
    endTime: '16:00',
    room: '101-xona',
    startDate: '2026-09-01',
    price: 600000,
  },
].map((group, index) => ({ ...group, order: index + 1, status: 'active', branchId: SAYXUN.id }));

/** [ism, telefon (oxirgi 7 raqam), guruh, balans, holat] — prod ro'yxati tartibida */
const SEED = [
  ['Sharipova Kamola', '913005617', 'g-frontend-02', 0, 'trial'],
  ['Mamatqulova Laylo', '913003288', 'g-frontend-02', 0, 'trial'],
  ['Olimov Temur', '913005480', 'g-frontend-02', 0],
  ['Baxtiyorov Firdavs', '913003151', 'g-frontend-02', 0, 'trial'],
  ['Ahmedova Dilfuza', '913003014', 'g-frontend-02', 0],
  ['Valiyev Sanjar', '913002877', 'g-frontend-02', -300000],
  ['Rahimov Abbos', '913002740', 'g-foundation-01', -500000],
  ['Qosimova Mohinur', '913002603', 'g-foundation-01', -250000],
  ['Normatov Asadbek', '913002466', 'g-foundation-01', 0],
  ['Abdurahmonova Shahzoda', '913002329', 'g-foundation-01', 0],
  ['Hamidov Islom', '913002192', 'g-foundation-01', 0],
  ['Usmonova Feruza', '913002055', 'g-savod-01', 34000],
  ['Sobirov Akmal', '913001918', 'g-savod-01', -166000],
  ["Jo'rayeva Zarina", '913001781', 'g-savod-01', 34000],
  ["Xolmatov Ulug'bek", '913001644', 'g-savod-01', 34000],
  ['Tojiboyeva Gulnoza', '913001507', 'g-savod-01', 34000],
  ['Mirzayev Behruz', '913001370', 'g-python-01', -700000],
  ['Ismoilov Shoxrux', '913001233', 'g-python-01', -350000],
  ['Saidova Nilufar', '913001096', 'g-python-01', 0],
  ['Qodirov Azizbek', '913000959', 'g-python-01', 0],
  ['Nazarov Otabek', '913000822', 'g-frontend-01', -550000],
  ['Raximova Sevara', '913000685', 'g-frontend-01', -250000],
  ['Ergashev Doniyor', '913000548', 'g-frontend-01', 50000],
  ['Yusupova Malika', '913000411', 'g-frontend-01', 50000],
  ['Karimov Javohir', '913000274', 'g-frontend-01', 50000],
  ['Aliyev Sardor', '901234501', 'g-python-01', 0],
];

const pad = (n) => String(n).padStart(2, '0');

const isFemale = (name) => /(ova|eva|yeva)$/i.test(name.split(' ')[0]);

const SEED_STUDENTS = SEED.map(([fullName, phone, groupId, balance, status = 'studying'], i) => {
  const group = ROSTER_GROUPS.find((g) => g.id === groupId);
  // Eng yangisi — birinchi (prod ro'yxati yaratilgan sana bo'yicha kamayib boradi)
  const created = `2026-${i < 6 ? '12' : '11'}-${pad(i < 6 ? 6 - i : 30 - (i - 6))}`;
  return {
    id: `s-${pad(i + 1)}`,
    full_name: fullName,
    photo: null,
    phone_number: `+998${phone}`,
    gender: isFemale(fullName) ? 'female' : 'male',
    branchId: SAYXUN.id,
    balance,
    old_debt: 0,
    created_at: `${created}T10:00:00`,
    joined_date: created,
    birth_date: `${2000 + (i % 12)}-${pad((i % 12) + 1)}-${pad((i % 27) + 1)}`,
    last_note: null,
    tags: [],
    has_contract: false,
    contacts: {},
    groups: [{ id: `${groupId}-${i}`, group: groupId, status, enrolled_date: group.startDate }],
  };
});

/** Talaba qo'shish oynasida yaratilganlar (payload → ro'yxat qatori) */
function createdStudents() {
  return (storage.getJSON(CREATED_KEY) ?? []).map((s) => {
    const firstGroup = ROSTER_GROUPS.find((g) => g.id === s.groups?.[0]?.group);
    return {
      id: s.id,
      full_name: s.full_name,
      photo: null,
      phone_number: s.phone,
      gender: s.gender,
      branchId:
        s.branch && s.branch !== ALL_BRANCHES ? s.branch : (firstGroup?.branchId ?? SAYXUN.id),
      balance: 0,
      old_debt: 0,
      created_at: s.created_at ?? new Date(Number(s.id.slice(2)) || Date.now()).toISOString(),
      joined_date: s.joined_date,
      birth_date: s.birth_date,
      last_note: null,
      tags: s.tags ?? [],
      has_contract: false,
      contacts: {
        address: s.address,
        telegram_username: s.telegram_username,
        parent_phone_number: s.extra_contact_phone,
        parent_name: s.extra_contact_name,
        education: s.education,
        passport_number: s.passport_number,
      },
      groups: (s.groups ?? []).map((g, i) => ({
        id: `${s.id}-${i}`,
        group: g.group,
        status: 'trial',
        enrolled_date: g.enrolled_date,
      })),
    };
  });
}

const inBranch = (item, branchId) => branchId === ALL_BRANCHES || item.branchId === branchId;

/** Talabalar (yangilari birinchi), guruh ma'lumotlari bilan boyitilgan */
export function rosterStudents(branchId) {
  const hidden = archived(ARCHIVED_KEY);
  return [...createdStudents().reverse(), ...SEED_STUDENTS]
    .filter((s) => inBranch(s, branchId) && !hidden.has(s.id))
    .map((s) => ({
      ...s,
      branch_name: MOCK_BRANCHES.find((b) => b.id === s.branchId)?.name ?? '',
      groups: s.groups
        .map((m) => {
          const group = ROSTER_GROUPS.find((g) => g.id === m.group);
          return group && { ...m, group_name: group.name, groupData: group };
        })
        .filter(Boolean),
    }));
}

/** Guruhlar — faol/sinov/muzlatilgan talabalar soni bilan */
export function rosterGroups(branchId) {
  const students = rosterStudents(ALL_BRANCHES);
  const statuses = storage.getJSON(GROUP_STATUS_KEY) ?? {};
  return ROSTER_GROUPS.filter((g) => inBranch(g, branchId)).map((group) => {
    const members = students.flatMap((s) => s.groups.filter((m) => m.group === group.id));
    const count = (status) => members.filter((m) => m.status === status).length;
    return {
      ...group,
      branch_name: MOCK_BRANCHES.find((b) => b.id === group.branchId)?.name ?? '',
      active_students_count: count('studying'),
      trial_students_count: count('trial'),
      frozen_students_count: count('frozen'),
      tags: [],
      status: statuses[group.id] ?? group.status,
    };
  });
}
