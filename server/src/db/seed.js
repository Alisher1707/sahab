/**
 * Boshlang'ich ma'lumotlar: "IT Live academy" markazi (prod namunasidagidek) —
 * 2 filial, admin, kurslar, ustozlar, xonalar, 5 guruh, 26 talaba, to'lovlar.
 * Baza bo'sh bo'lmasa hech narsa qilmaydi (`npm run db:reset` — tozalab qayta yaratadi).
 */
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';

import { env } from '#src/config/env.js';
import { lessonDates } from '#src/modules/billing/billing.js';
import { todayIso } from '#src/utils/request.js';

import { pool, transaction } from './pool.js';
import { seedDavomat } from './seedDavomat.js';
import { seedMarketing } from './seedMarketing.js';

const SAYXUN = 'c7d2e9a1-5b4f-4e6d-8a1c-3f9b2e7d4a60';
const XALQLAR = 'b1f6a0d2-4c3e-4f5a-9b8c-2d7e6f1a3c90';

/** Asosiy varonka bosqichlari: [nom, rang, tur] */
const LEAD_STAGES = [
  ['Yangi lid', '#9ca3af', 'open'],
  ["Bog'lanildi", '#3b82f6', 'open'],
  ['Sinov darsida', '#f59e0b', 'open'],
  ["To'lov qildi", '#22c55e', 'won'],
  ["Yo'qotildi", '#ef4444', 'lost'],
];

/** Ikkinchi varonka: qayta aloqa (sovigan lidlar bilan ishlash) */
const RECALL_STAGES = [
  ["Qayta qo'ng'iroq", '#8b5cf6', 'open'],
  ['Qiziqdi', '#0ea5e9', 'open'],
  ['Qaytdi', '#22c55e', 'won'],
  ['Rad etdi', '#ef4444', 'lost'],
];

const SALES_TAGS = [
  ['Issiq', '#ef4444'],
  ['Sovuq', '#3b82f6'],
  ['VIP', '#f59e0b'],
  ["Ota-ona qo'ng'iroq qildi", '#8b5cf6'],
];

const COURSES = [
  ['Frontend dasturlash', 600000],
  ['Foundation dasturlash (12-18 yosh)', 500000],
  ['Kompyuter savodxonligi', 400000],
  ['Python Backend', 700000],
];
const TEACHERS = ['Rustamov Jasur', 'Abdullayeva Madina', 'Karimova Dilnoza', 'Tursunov Bekzod'];
const ROOMS = [
  ['Kompyuter xonasi', 12],
  ['101-xona', 16],
  ['102-xona', 14],
];

/** [kalit, nom, kurs, ustoz, kunlar, boshlanish, tugash, xona, boshlangan sana] */
const GROUPS = [
  ['frontend-02', 'Frontend-02', 0, 0, [2, 4, 6], '18:00', '20:00', 0, '2026-11-02'],
  ['foundation-01', 'Foundation-01', 1, 1, [2, 4, 6], '09:00', '10:30', 1, '2026-10-06'],
  ['savod-01', 'Savodxonlik-01', 2, 2, [1, 3, 5], '10:00', '11:30', 2, '2026-10-05'],
  ['python-01', 'Python-01', 3, 3, [2, 4, 6], '16:00', '18:00', 0, '2026-09-15'],
  ['frontend-01', 'Frontend-01', 0, 0, [1, 3, 5], '14:00', '16:00', 1, '2026-09-01'],
];

/** [ism, telefon, guruh, balans, holat] — prod ro'yxati tartibida (eng yangisi birinchi) */
const STUDENTS = [
  ['Sharipova Kamola', '913005617', 'frontend-02', 0, 'trial'],
  ['Mamatqulova Laylo', '913003288', 'frontend-02', 0, 'trial'],
  ['Olimov Temur', '913005480', 'frontend-02', 0],
  ['Baxtiyorov Firdavs', '913003151', 'frontend-02', 0, 'trial'],
  ['Ahmedova Dilfuza', '913003014', 'frontend-02', 0],
  ['Valiyev Sanjar', '913002877', 'frontend-02', -300000],
  ['Rahimov Abbos', '913002740', 'foundation-01', -500000],
  ['Qosimova Mohinur', '913002603', 'foundation-01', -250000],
  ['Normatov Asadbek', '913002466', 'foundation-01', 0],
  ['Abdurahmonova Shahzoda', '913002329', 'foundation-01', 0],
  ['Hamidov Islom', '913002192', 'foundation-01', 0],
  ['Usmonova Feruza', '913002055', 'savod-01', 34000],
  ['Sobirov Akmal', '913001918', 'savod-01', -166000],
  ["Jo'rayeva Zarina", '913001781', 'savod-01', 34000],
  ["Xolmatov Ulug'bek", '913001644', 'savod-01', 34000],
  ['Tojiboyeva Gulnoza', '913001507', 'savod-01', 34000],
  ['Mirzayev Behruz', '913001370', 'python-01', -700000],
  ['Ismoilov Shoxrux', '913001233', 'python-01', -350000],
  ['Saidova Nilufar', '913001096', 'python-01', 0],
  ['Qodirov Azizbek', '913000959', 'python-01', 0],
  ['Nazarov Otabek', '913000822', 'frontend-01', -550000],
  ['Raximova Sevara', '913000685', 'frontend-01', -250000],
  ['Ergashev Doniyor', '913000548', 'frontend-01', 50000],
  ['Yusupova Malika', '913000411', 'frontend-01', 50000],
  ['Karimov Javohir', '913000274', 'frontend-01', 50000],
  ['Aliyev Sardor', '901234501', 'python-01', 0],
];

const PAYMENT_METHODS = ['Naqd pul', 'Plastik karta', 'Click', 'Payme', "Bank o'tkazmasi"];
const REASONS = {
  archive: ["Boshqa markazga o'tdi", 'Narxi qimmatlik qildi', "Vaqti to'g'ri kelmadi", 'Boshqa'],
  leave: ["O'qishni tugatdi", "Boshqa markazga o'tdi", "Vaqti to'g'ri kelmadi", 'Boshqa'],
  freeze: ['Kasallik', 'Safar', 'Imtihonlar', 'Boshqa'],
  refund: ["O'qishni to'xtatdi", "Ortiqcha to'lov", 'Boshqa'],
  deduction: ['Darslik uchun', 'Jarima', 'Boshqa'],
};
const TAGS = [
  ['VIP', '#f59e0b'],
  ['Chegirma', '#22c55e'],
  ['Onlayn', '#3b82f6'],
];
const SMS_TEMPLATES = [
  ["To'lov eslatmasi", "Hurmatli {student}, {month} oyi uchun to'lov muddati yaqinlashdi."],
  ['Dars bekor', 'Hurmatli {student}, bugungi dars bekor qilindi. Noqulaylik uchun uzr.'],
];

const pad = (n) => String(n).padStart(2, '0');
const isFemale = (name) => /(ova|eva|yeva)$/i.test(name.split(' ')[0]);

async function insert(client, table, row) {
  const keys = Object.keys(row);
  const { rows } = await client.query(
    `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')})
     RETURNING id`,
    Object.values(row),
  );
  return rows[0]?.id;
}

export async function seed() {
  const { rows } = await pool.query('SELECT count(*)::int AS n FROM organizations');
  if (rows[0].n > 0) {
    console.log("Baza bo'sh emas — seed o'tkazib yuborildi (npm run db:reset)");
    return;
  }
  if (!env.seedAdmin.phone || !env.seedAdmin.password) {
    throw new Error('SEED_ADMIN_PHONE va SEED_ADMIN_PASSWORD .env da berilishi kerak');
  }

  await transaction(async (client) => {
    const org = await insert(client, 'organizations', {
      name: 'IT Live academy',
      subdomain: 'it-live-academy',
      trial_ends_at: new Date(Date.now() + 13 * 86400000).toISOString().slice(0, 10),
    });
    await insert(client, 'branches', {
      id: SAYXUN,
      organization_id: org,
      name: 'IT Live sayxun filial',
      sort: 1,
    });
    await insert(client, 'branches', {
      id: XALQLAR,
      organization_id: org,
      name: "Xalqlar do'stligi filiali",
      sort: 2,
    });

    const admin = await insert(client, 'users', {
      organization_id: org,
      phone_number: env.seedAdmin.phone,
      password_hash: await bcrypt.hash(env.seedAdmin.password, 10),
      first_name: 'Sahab',
      last_name: 'Admin',
      role: 'founder',
      current_branch: XALQLAR,
    });

    const courses = [];
    for (const [name, price] of COURSES) {
      courses.push({
        id: await insert(client, 'courses', { organization_id: org, name, price }),
        price,
      });
    }
    const teachers = [];
    for (const fullName of TEACHERS) {
      teachers.push(
        await insert(client, 'teachers', {
          organization_id: org,
          branch_id: SAYXUN,
          full_name: fullName,
        }),
      );
    }
    const rooms = [];
    for (const [name, capacity] of ROOMS) {
      rooms.push(await insert(client, 'rooms', { branch_id: SAYXUN, name, capacity }));
    }

    const groups = {};
    for (const [
      index,
      [key, name, course, teacher, days, start, end, room, startDate],
    ] of GROUPS.entries()) {
      groups[key] = {
        id: await insert(client, 'groups', {
          organization_id: org,
          branch_id: SAYXUN,
          name,
          course_id: courses[course].id,
          teacher_id: teachers[teacher],
          room_id: rooms[room],
          days,
          start_time: start,
          end_time: end,
          start_date: startDate,
          price: courses[course].price,
          sort: index + 1,
        }),
        price: courses[course].price,
        startDate,
        days,
      };
    }

    const methods = [];
    for (const [i, name] of PAYMENT_METHODS.entries()) {
      methods.push(
        await insert(client, 'payment_methods', { organization_id: org, name, sort: i + 1 }),
      );
    }
    for (const [kind, names] of Object.entries(REASONS)) {
      for (const [i, name] of names.entries()) {
        await insert(client, 'reasons', { organization_id: org, kind, name, sort: i + 1 });
      }
    }
    for (const [name, color] of TAGS) {
      await insert(client, 'tags', { organization_id: org, branch_id: SAYXUN, name, color });
    }
    // Sotuv varonkalari va bosqichlari (lidlar doskasi ustunlari)
    for (const [p, [pipelineName, color, stages]] of [
      ['Asosiy varonka', '#0068ff', LEAD_STAGES],
      ['Qayta aloqa', '#8b5cf6', RECALL_STAGES],
    ].entries()) {
      const pipeline = await insert(client, 'pipelines', {
        organization_id: org,
        name: pipelineName,
        color,
        sort: p,
        created_by: admin,
      });
      for (const [i, [name, stageColor, kind]] of stages.entries()) {
        await insert(client, 'lead_stages', {
          organization_id: org,
          pipeline_id: pipeline,
          name,
          color: stageColor,
          kind,
          sort: p * 100 + i,
        });
      }
    }
    for (const [name, color] of SALES_TAGS) {
      await insert(client, 'sales_tags', { organization_id: org, name, color });
    }
    for (const [name, text] of SMS_TEMPLATES) {
      await insert(client, 'sms_templates', { organization_id: org, name, text });
    }

    const studentIds = [];
    for (const [
      i,
      [fullName, phone, groupKey, balance, status = 'studying'],
    ] of STUDENTS.entries()) {
      const group = groups[groupKey];
      const created = `2026-${i < 6 ? '12' : '11'}-${pad(i < 6 ? 6 - i : 30 - (i - 6))}`;
      const student = await insert(client, 'students', {
        organization_id: org,
        branch_id: SAYXUN,
        full_name: fullName,
        phone_number: `+998${phone}`,
        gender: isFemale(fullName) ? 'female' : 'male',
        birth_date: `${2000 + (i % 12)}-${pad((i % 12) + 1)}-${pad((i % 27) + 1)}`,
        joined_date: created,
        created_by: admin,
        created_at: `${created}T10:00:00+05:00`,
        updated_at: `${created}T10:00:00+05:00`,
      });
      studentIds.push(student);
      const enrolled = created < group.startDate ? group.startDate : created;
      const membership = await insert(client, 'group_students', {
        group_id: group.id,
        student_id: student,
        status,
        enrolled_date: enrolled,
        trial_date: enrolled,
        activated_date: status === 'studying' ? enrolled : null,
      });
      const log = (action, payload, at) =>
        insert(client, 'student_activities', {
          organization_id: org,
          student_id: student,
          actor_id: admin,
          action,
          payload,
          created_at: at,
        });
      await log('created', {}, `${created}T10:00:00+05:00`);
      await log(
        'group_added',
        { group: group.id, status: 'trial', date: enrolled },
        `${created}T10:00:05+05:00`,
      );
      if (status !== 'studying') continue;
      await log(
        'group_activated',
        { group: group.id, date: enrolled },
        `${enrolled}T12:00:00+05:00`,
      );

      // Yechuv — oy darslariga mutanosib (oy o'rtasida qo'shilsa qisman), balans = to'lov − yechuv
      const schedule = { days: group.days, group_start_date: group.startDate };
      const chargeFrom = enrolled > '2026-12-01' ? enrolled : '2026-12-01';
      const monthLessons = lessonDates(schedule, '2026-12-01', '2026-12-31').length;
      const chargedLessons = lessonDates(schedule, chargeFrom, '2026-12-31').length;
      const charge = monthLessons
        ? Math.round((group.price * chargedLessons) / monthLessons)
        : group.price;
      const paid = Math.max(charge + balance, 0);
      await insert(client, 'transactions', {
        organization_id: org,
        branch_id: SAYXUN,
        student_id: student,
        group_id: group.id,
        membership_id: membership,
        kind: 'charge',
        amount: charge,
        period: '2026-12',
        lessons: lessonDates(schedule, chargeFrom, '2026-12-31').length,
        date: chargeFrom,
        comment: 'Dekabr oyi uchun',
      });

      // Davomat: o'tgan darslar (asosan "keldi", ba'zan kechikkan / kelmagan / sababli)
      const yesterday = todayIso(new Date(Date.now() - 86400000));
      for (const [n, date] of lessonDates(schedule, enrolled, yesterday).entries()) {
        const roll = (i * 7 + n * 3) % 10;
        await insert(client, 'attendance', {
          organization_id: org,
          group_id: group.id,
          student_id: student,
          date,
          status: roll === 0 ? '-' : roll === 1 ? '1' : roll === 2 && n % 2 ? '0' : '+',
          marked_by: admin,
          marked_at: `${date}T18:00:00+05:00`,
        });
      }
      if (paid > 0) {
        await insert(client, 'transactions', {
          organization_id: org,
          branch_id: SAYXUN,
          student_id: student,
          group_id: group.id,
          kind: 'payment',
          amount: paid,
          payment_method_id: methods[i % 3],
          date: `2026-12-${pad((i % 6) + 1)}`,
          created_by: admin,
        });
      }
    }
    // Guruhdan chiqib ketganlar (Sotuv → Chiqib ketganlar sahifasi uchun)
    const { rows: leaveReasons } = await client.query(
      "SELECT id FROM reasons WHERE organization_id = $1 AND kind = 'leave' ORDER BY sort",
      [org],
    );
    const daysAgoIso = (n) => {
      const date = new Date();
      date.setDate(date.getDate() - n);
      return date.toISOString().slice(0, 10);
    };
    const groupList = Object.values(groups);
    for (const [i, [fullName, phone, from, leftDays, note]] of [
      ['Ergashev Doniyor', '901112201', 'trial', 3, 'Sinov darsidan keyin qaytmadi'],
      ['Yusupova Malika', '901112202', 'active', 9, "Ish vaqti o'zgardi"],
      ['Qodirov Bekzod', '901112203', 'active', 16, 'Boshqa markazga ketdi'],
      ['Rahimova Sevinch', '901112204', 'frozen', 24, 'Muzlatishdan qaytmadi'],
      ['Toshmatov Islom', '901112205', 'active', 37, ''],
    ].entries()) {
      const group = groupList[i % groupList.length];
      const student = await insert(client, 'students', {
        organization_id: org,
        branch_id: SAYXUN,
        full_name: fullName,
        phone_number: `+998${phone}`,
        gender: isFemale(fullName) ? 'female' : 'male',
        joined_date: daysAgoIso(leftDays + 45),
        created_by: admin,
      });
      const enrolled = daysAgoIso(leftDays + 40);
      await insert(client, 'group_students', {
        group_id: group.id,
        student_id: student,
        status: 'left',
        enrolled_date: enrolled,
        trial_date: enrolled,
        activated_date: from === 'trial' ? null : daysAgoIso(leftDays + 35),
        frozen_date: from === 'frozen' ? daysAgoIso(leftDays + 10) : null,
        left_date: daysAgoIso(leftDays),
        exit_reason_id: leaveReasons[i % Math.max(leaveReasons.length, 1)]?.id ?? null,
        exit_reason_key: from === 'frozen' ? 'frozen' : null,
        exit_note: note,
      });
    }

    await seedMarketing(client, { org, admin, insert, courses, students: studentIds });
  });
  await seedDavomat();
  console.log("✓ seed: IT Live academy (2 filial, 5 guruh, 26 o'quvchi)");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seed()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
