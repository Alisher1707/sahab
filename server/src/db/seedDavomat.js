/**
 * Seed: HR → Davomat namunasi — ikki xodim (sotuv, administrator) va joriy oy boshidan bugungacha
 * ustozlar (darslari bo'yicha) hamda xodimlar (markaz jadvali) kelish-ketish belgilari.
 * Alohida ishga tushirish: `node --env-file=.env src/db/seedDavomat.js`
 */
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';

import {
  datesBetween,
  expectationFor,
  loadContext,
  loadPeople,
  todayIso,
} from '#src/modules/hr/davomat.engine.js';

import { pool, query, queryOne } from './pool.js';

const STAFF = [
  { first_name: 'Nilufar', last_name: 'Ergasheva', phone_number: '+998901110001', role: 'sales' },
  {
    first_name: 'Aziz',
    last_name: 'Karimov',
    phone_number: '+998901110002',
    role: 'administrator',
  },
];

/** Takrorlanadigan tasodifiy sonlar (har safar bir xil namuna) */
function random(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

export async function seedDavomat(organizationId) {
  const org =
    organizationId ??
    (await queryOne(`SELECT id FROM organizations ORDER BY created_at LIMIT 1`))?.id;
  if (!org) return;
  const branch = await queryOne(
    `SELECT id FROM branches WHERE organization_id = $1 ORDER BY sort, created_at LIMIT 1`,
    [org],
  );
  const admin = await queryOne(
    `SELECT id FROM users WHERE organization_id = $1 ORDER BY created_at LIMIT 1`,
    [org],
  );
  const hash = await bcrypt.hash(`staff-${Date.now()}`, 10);
  for (const staff of STAFF) {
    await query(
      `INSERT INTO users (organization_id, phone_number, password_hash, first_name, last_name, role, current_branch)
       VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (phone_number) DO NOTHING`,
      [
        org,
        staff.phone_number,
        hash,
        staff.first_name,
        staff.last_name,
        staff.role,
        branch?.id ?? null,
      ],
    );
  }
  await query(`DELETE FROM dv_punches WHERE organization_id = $1`, [org]);
  const today = todayIso();
  const from = `${today.slice(0, 8)}01`;
  const { people } = await loadPeople(org);
  const ctx = await loadContext(org, people, from, today);
  const rand = random(20261209);
  const now = new Date();
  for (const person of people) {
    if (person.role === 'founder') continue;
    for (const date of datesBetween(from, today)) {
      const exp = expectationFor(person, date, ctx);
      if (!exp.expected || exp.start === null) continue;
      const roll = rand();
      if (roll < 0.06) continue; // kelmagan
      // Ko'pchilik vaqtida, ba'zilar 7–35 daqiqa kechikadi
      const late = roll > 0.82 ? 7 + Math.floor(rand() * 28) : -Math.floor(rand() * 9);
      const [y, m, d] = date.split('-').map(Number);
      const arrive = new Date(y, m - 1, d, 0, exp.start + late);
      if (arrive > now) continue;
      const suspicious = rand() < 0.05;
      await query(
        `INSERT INTO dv_punches (organization_id, person_key, branch_id, date, kind, at, source, trust, created_by)
         VALUES ($1, $2, $3, $4, 'in', $5, 'bot', $6, $7)`,
        [
          org,
          person.user_id,
          person.branch_id,
          date,
          arrive,
          suspicious ? 'suspicious' : 'trusted',
          admin?.id,
        ],
      );
      const early = rand() < 0.1 ? 10 + Math.floor(rand() * 25) : -Math.floor(rand() * 15);
      const leave = new Date(y, m - 1, d, 0, (exp.end ?? exp.start + 480) - early);
      if (leave > now || (person.kind === 'teacher' && rand() < 0.3)) continue;
      await query(
        `INSERT INTO dv_punches (organization_id, person_key, branch_id, date, kind, at, source, created_by)
         VALUES ($1, $2, $3, $4, 'out', $5, 'bot', $6)`,
        [org, person.user_id, person.branch_id, date, leave, admin?.id],
      );
    }
  }
  console.log('✓ seed: davomat (xodimlar va kelish-ketish belgilari)');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedDavomat()
    .then(() => pool.end())
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
