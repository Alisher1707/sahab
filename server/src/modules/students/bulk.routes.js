/**
 * Talabalar ro'yxatidagi ommaviy amallar (prod): bulk-update, merge, Excel eksport,
 * import shabloni va Exceldan import.
 */
import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { applyTree, parseTree } from '#src/utils/filterTree.js';
import { badRequest } from '#src/utils/httpError.js';
import { message, toUzAlphabet } from '#src/utils/i18n.js';
import { branchParam, isUuid, todayIso } from '#src/utils/request.js';
import { singleFile } from '#src/utils/upload.js';

import { matchesSearch, studentAccessors } from './accessors.js';
import { logActivity } from './activity.js';
import { archiveStudents } from './membership.service.js';
import { loadStudents } from './students.repo.js';

export const bulkRouter = Router();

const uuid = z.string().uuid();

/* -------------------------------- bulk-update -------------------------------- */

/** POST /management/students/bulk-update/ — { ids, tag_ids_add?, tag_ids_remove?, password? } */
bulkRouter.post('/bulk-update/', async (req, res) => {
  const body = z
    .object({
      ids: z.array(uuid).min(1),
      tag_ids_add: z.array(z.coerce.string().pipe(uuid)).default([]),
      tag_ids_remove: z.array(z.coerce.string().pipe(uuid)).default([]),
      password: z.string().trim().min(1).nullish(),
    })
    .parse(req.body);
  const orgId = req.user.organizationId;
  const updated = await transaction(async (client) => {
    const { rows } = await client.query(
      'SELECT id FROM students WHERE organization_id = $1 AND id = ANY($2)',
      [orgId, body.ids],
    );
    const ids = rows.map((r) => r.id);
    if (body.tag_ids_add.length) {
      await client.query(
        `INSERT INTO student_tags (student_id, tag_id)
         SELECT s, t.id FROM unnest($1::uuid[]) s, tags t
          WHERE t.organization_id = $2 AND t.id = ANY($3)
         ON CONFLICT DO NOTHING`,
        [ids, orgId, body.tag_ids_add],
      );
    }
    if (body.tag_ids_remove.length) {
      await client.query(
        'DELETE FROM student_tags WHERE student_id = ANY($1) AND tag_id = ANY($2)',
        [ids, body.tag_ids_remove],
      );
    }
    if (body.password) {
      await client.query(
        'UPDATE students SET password_hash = $2, updated_at = now() WHERE id = ANY($1)',
        [ids, await bcrypt.hash(body.password, 10)],
      );
    }
    for (const studentId of ids) {
      await logActivity(client, {
        organizationId: orgId,
        studentId,
        actorId: req.user.id,
        action: 'bulk_updated',
        payload: {
          tags_added: body.tag_ids_add.length || undefined,
          tags_removed: body.tag_ids_remove.length || undefined,
          password: body.password ? true : undefined,
        },
      });
    }
    return ids.length;
  });
  res.json({ message: message(req.lang, 'updated_many', { count: updated }), updated });
});

/* ----------------------------------- merge ----------------------------------- */

const mergeSchema = z.object({
  student_ids: z.array(uuid).min(2),
  primary_student_id: uuid,
  selected_fields: z
    .object({
      full_name: uuid.optional(),
      phone_number: uuid.optional(),
      gender: uuid.optional(),
      photo: uuid.optional(),
    })
    .default({}),
  groups_mode: z.enum(['all', 'selected']).default('all'),
  group_ids: z.array(uuid).default([]),
});

/**
 * POST /management/students/merge/ — asosiy o'quvchi qoladi; ikkilamchilarning to'lovlari,
 * izohlari, eslatmalari, chegirmalari, davomati va tanlangan guruhlari unga ko'chadi,
 * ikkilamchilar arxivlanadi.
 */
bulkRouter.post('/merge/', async (req, res) => {
  const body = mergeSchema.parse(req.body);
  const orgId = req.user.organizationId;
  const ids = [...new Set(body.student_ids)];
  if (ids.length < 2 || !ids.includes(body.primary_student_id)) throw badRequest('merge_invalid');
  const students = await query(
    'SELECT * FROM students WHERE organization_id = $1 AND id = ANY($2)',
    [orgId, ids],
  );
  if (students.length !== ids.length) throw badRequest('merge_invalid');
  const byId = new Map(students.map((s) => [s.id, s]));
  for (const source of Object.values(body.selected_fields)) {
    if (!byId.has(source)) throw badRequest('merge_invalid');
  }
  const primary = byId.get(body.primary_student_id);
  const secondaries = ids.filter((id) => id !== primary.id);

  await transaction(async (client) => {
    const pick = (field) => byId.get(body.selected_fields[field] ?? primary.id)[field];
    await client.query(
      `UPDATE students SET full_name = $2, phone_number = $3, gender = $4, photo = $5,
              old_debt = old_debt + $6, updated_at = now() WHERE id = $1`,
      [
        primary.id,
        pick('full_name'),
        pick('phone_number'),
        pick('gender'),
        pick('photo'),
        secondaries.reduce((sum, id) => sum + Number(byId.get(id).old_debt || 0), 0),
      ],
    );

    // Guruhlar: asosiy o'quvchi allaqachon a'zo bo'lgan guruhlar ko'chirilmaydi
    const { rows: memberships } = await client.query(
      `SELECT id, group_id FROM group_students WHERE student_id = ANY($1)
         AND group_id NOT IN (SELECT group_id FROM group_students WHERE student_id = $2)
       ORDER BY (status IN ('trial', 'studying', 'frozen')) DESC, enrolled_date DESC`,
      [secondaries, primary.id],
    );
    const moved = new Set();
    for (const m of memberships) {
      if (moved.has(m.group_id)) continue;
      if (body.groups_mode === 'selected' && !body.group_ids.includes(m.group_id)) continue;
      await client.query('UPDATE group_students SET student_id = $2 WHERE id = $1', [
        m.id,
        primary.id,
      ]);
      moved.add(m.group_id);
    }

    // Ma'lumotlar (ikkilamchi guruhlar ham arxivlash paytida qayta hisoblanadi)
    for (const table of ['transactions', 'student_notes', 'student_tasks', 'discounts']) {
      await client.query(`UPDATE ${table} SET student_id = $2 WHERE student_id = ANY($1)`, [
        secondaries,
        primary.id,
      ]);
    }
    await client.query(
      `UPDATE attendance a SET student_id = $2 WHERE a.student_id = ANY($1)
         AND NOT EXISTS (SELECT 1 FROM attendance b WHERE b.student_id = $2
                           AND b.group_id = a.group_id AND b.date = a.date)`,
      [secondaries, primary.id],
    );
    await client.query(
      `INSERT INTO student_tags (student_id, tag_id)
       SELECT $2, tag_id FROM student_tags WHERE student_id = ANY($1) ON CONFLICT DO NOTHING`,
      [secondaries, primary.id],
    );
    await client.query(
      `INSERT INTO student_contacts (student_id, contact_type, contact_value)
       SELECT DISTINCT ON (contact_type) $2, contact_type, contact_value
         FROM student_contacts WHERE student_id = ANY($1)
       ON CONFLICT (student_id, contact_type) DO NOTHING`,
      [secondaries, primary.id],
    );

    await archiveStudents(
      client,
      { organizationId: orgId, ids: secondaries, note: `→ ${pick('full_name')}` },
      req.user.id,
    );
    await logActivity(client, {
      organizationId: orgId,
      studentId: primary.id,
      actorId: req.user.id,
      action: 'merged',
      payload: { students: secondaries.map((id) => byId.get(id).full_name) },
    });
  });
  res.json({ message: message(req.lang, 'merged'), data: { student_id: primary.id } });
});

/* -------------------------------- Excel eksport -------------------------------- */

const HEADERS = {
  uz: {
    index: '№',
    full_name: 'Ism-familya',
    phone: 'Telefon raqami',
    parent_phone: "Qo'shimcha telefon",
    gender: 'Jinsi',
    birth_date: "Tug'ilgan sana",
    branch: 'Filial',
    groups: 'Guruhlar',
    balance: 'Balans',
    old_debt: 'Eski qarz',
    tags: 'Teglar',
    joined_date: "Qo'shilgan sana",
    address: 'Manzil',
    group: 'Guruh',
    male: 'Erkak',
    female: 'Ayol',
    status: 'Holati',
    enrolled_date: "Qo'shilgan sana",
    activated_date: 'Faollashgan sana',
    group_balance: 'Guruh balansi',
    st_trial: 'Sinov',
    st_studying: 'Faol',
    st_frozen: 'Muzlatilgan',
    st_left: 'Ketgan',
    st_transferred: "O'tkazilgan",
    st_completed: 'Tugatgan',
  },
  ru: {
    index: '№',
    full_name: 'ФИО',
    phone: 'Телефон',
    parent_phone: 'Доп. телефон',
    gender: 'Пол',
    birth_date: 'Дата рождения',
    branch: 'Филиал',
    groups: 'Группы',
    balance: 'Баланс',
    old_debt: 'Старый долг',
    tags: 'Теги',
    joined_date: 'Дата добавления',
    address: 'Адрес',
    group: 'Группа',
    male: 'Мужской',
    female: 'Женский',
    status: 'Статус',
    enrolled_date: 'Дата добавления',
    activated_date: 'Дата активации',
    group_balance: 'Баланс в группе',
    st_trial: 'Пробный',
    st_studying: 'Активный',
    st_frozen: 'Заморожен',
    st_left: 'Ушёл',
    st_transferred: 'Переведён',
    st_completed: 'Окончил',
  },
  en: {
    index: '#',
    full_name: 'Full name',
    phone: 'Phone number',
    parent_phone: 'Additional phone',
    gender: 'Gender',
    birth_date: 'Birth date',
    branch: 'Branch',
    groups: 'Groups',
    balance: 'Balance',
    old_debt: 'Old debt',
    tags: 'Tags',
    joined_date: 'Joined date',
    address: 'Address',
    group: 'Group',
    male: 'Male',
    female: 'Female',
    status: 'Status',
    enrolled_date: 'Joined',
    activated_date: 'Activated',
    group_balance: 'Group balance',
    st_trial: 'Trial',
    st_studying: 'Active',
    st_frozen: 'Frozen',
    st_left: 'Left',
    st_transferred: 'Transferred',
    st_completed: 'Completed',
  },
};
/** O'zbekcha sarlavhalar prod kabi yangi alifboda (Qo'shimcha → Qöşimça) */
const UZ_PROD = Object.fromEntries(
  Object.entries(HEADERS.uz).map(([key, value]) => [key, toUzAlphabet(value)]),
);
export const headersOf = (lang) => (lang === 'uz' ? UZ_PROD : (HEADERS[lang] ?? UZ_PROD));

export const dmy = (iso) =>
  iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '';
const contactOf = (s, type) => s.contacts.find((c) => c.contact_type === type)?.contact_value ?? '';

export function styleHeader(sheet) {
  const row = sheet.getRow(1);
  row.font = { bold: true };
  row.alignment = { vertical: 'middle' };
  row.height = 22;
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
}

export async function sendWorkbook(res, workbook, fileName) {
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  // Lotin bo'lmagan nomlar (kirill) uchun RFC 5987 filename*
  const ascii = fileName.replace(/[^\w.-]+/g, '_');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  );
  await workbook.xlsx.write(res);
  res.end();
}

/** GET /management/students/export-excel/ — ro'yxat filtrlari bilan (search, f, branch, ids) */
bulkRouter.get('/export-excel/', async (req, res) => {
  const ids = String(req.query.ids ?? '')
    .split(',')
    .filter(isUuid);
  const rows = (
    await loadStudents(req.user.organizationId, {
      branchId: branchParam(req.query.branch),
      archived: req.query.is_archived === 'true',
      ids: ids.length ? ids : null,
    })
  ).filter((s) => matchesSearch(s, req.query.search));
  const students = applyTree(rows, parseTree(req.query.f), studentAccessors);
  const h = headersOf(req.lang);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Students');
  sheet.columns = [
    { header: h.index, key: 'index', width: 6 },
    { header: h.full_name, key: 'full_name', width: 32 },
    { header: h.phone, key: 'phone', width: 18 },
    { header: h.parent_phone, key: 'parent_phone', width: 18 },
    { header: h.gender, key: 'gender', width: 10 },
    { header: h.birth_date, key: 'birth_date', width: 14 },
    { header: h.branch, key: 'branch', width: 18 },
    { header: h.groups, key: 'groups', width: 36 },
    { header: h.balance, key: 'balance', width: 14, style: { numFmt: '#,##0' } },
    { header: h.old_debt, key: 'old_debt', width: 14, style: { numFmt: '#,##0' } },
    { header: h.tags, key: 'tags', width: 24 },
    { header: h.joined_date, key: 'joined_date', width: 14 },
  ];
  students.forEach((s, index) =>
    sheet.addRow({
      index: index + 1,
      full_name: s.full_name,
      phone: s.phone_number,
      parent_phone: contactOf(s, 'parent_phone_number'),
      gender: s.gender ? h[s.gender] : '',
      birth_date: dmy(s.birth_date),
      branch: s.branch_name,
      groups: s.groups_data
        .filter((m) => ['trial', 'studying', 'frozen'].includes(m.status))
        .map((m) => m.group_name)
        .join(', '),
      balance: s.balance,
      old_debt: s.old_debt,
      tags: s.tags.map((t) => t.name).join(', '),
      joined_date: dmy(s.joined_date),
    }),
  );
  styleHeader(sheet);
  await sendWorkbook(res, workbook, `students-${todayIso()}.xlsx`);
});

/* ------------------------------ Import shabloni ------------------------------ */

const TEMPLATE_KEYS = [
  'full_name',
  'phone',
  'gender',
  'birth_date',
  'parent_phone',
  'address',
  'group',
];

/** GET /management/students/import-template/ */
/** Import shabloni; guruh sahifasi uchun "Guruh" ustunisiz */
export async function sendImportTemplate(req, res, { withGroup = true } = {}) {
  const h = headersOf(req.lang);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Students');
  const keys = withGroup ? TEMPLATE_KEYS : TEMPLATE_KEYS.filter((key) => key !== 'group');
  sheet.columns = keys.map((key) => ({
    header: ['full_name', 'phone'].includes(key) ? `${h[key]} *` : h[key],
    key,
    width: key === 'full_name' || key === 'address' ? 30 : 18,
  }));
  sheet.addRow({
    full_name: 'Aliyev Vali',
    phone: '+998901234567',
    gender: h.male,
    birth_date: '01.09.2010',
    parent_phone: '+998931234567',
    address: '',
    ...(withGroup ? { group: '' } : {}),
  });
  sheet.getColumn('birth_date').numFmt = '@';
  styleHeader(sheet);
  await sendWorkbook(res, workbook, 'students_import_template.xlsx');
}

bulkRouter.get('/import-template/', (req, res) => sendImportTemplate(req, res));

/* --------------------------------- Import --------------------------------- */

function cellText(cell) {
  const value = cell?.value;
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value;
  if (typeof value === 'object') {
    if ('text' in value) return String(value.text).trim();
    if ('result' in value) return String(value.result ?? '').trim();
    if ('richText' in value)
      return value.richText
        .map((r) => r.text)
        .join('')
        .trim();
  }
  return String(value).trim();
}

export function normalizePhone(raw) {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length === 9) return `+998${digits}`;
  if (digits.length === 12 && digits.startsWith('998')) return `+${digits}`;
  return null;
}

function parseGender(raw) {
  const value = String(raw).toLowerCase();
  if (!value) return null;
  if (/^(e|m|м|erkak|male|муж)/.test(value)) return 'male';
  if (/^(a|f|ж|ayol|female|жен|qiz)/.test(value)) return 'female';
  return undefined;
}

function parseDate(raw) {
  if (!raw) return null;
  if (raw instanceof Date)
    return todayIso(new Date(raw.getTime() + raw.getTimezoneOffset() * 60000));
  const dmyMatch = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(raw);
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  const [y, m, d] = dmyMatch
    ? [dmyMatch[3], dmyMatch[2], dmyMatch[1]]
    : ymdMatch
      ? [ymdMatch[1], ymdMatch[2], ymdMatch[3]]
      : [];
  if (!y) return undefined;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  if (date.getMonth() !== Number(m) - 1) return undefined;
  return todayIso(date);
}

/** Sarlavha bo'yicha ustunlarni aniqlash (tartib o'zgargan bo'lsa ham) */
function columnMap(headerRow) {
  const all = [...Object.values(HEADERS), UZ_PROD];
  const map = {};
  headerRow.eachCell((cell, col) => {
    const text = String(cellText(cell)).replace('*', '').trim().toLowerCase();
    for (const key of TEMPLATE_KEYS) {
      if (all.some((h) => h[key].toLowerCase() === text)) map[key] = col;
    }
  });
  TEMPLATE_KEYS.forEach((key, index) => {
    map[key] ??= index + 1;
  });
  return map;
}

/**
 * Excel'dan o'quvchilar importi. `forceGroup` berilsa (guruh sahifasidan) — hamma qatorlar shu
 * guruhga sinov holatida qo'shiladi, bazada bor o'quvchi (ism + telefon) ham guruhga qo'shiladi.
 * Natija: { created, enrolled, skipped, errors }
 */
export async function importStudentsFile(req, { forceGroup = null } = {}) {
  const orgId = req.user.organizationId;
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(req.file.buffer);
  } catch {
    throw badRequest('file_invalid');
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) throw badRequest('import_empty');
  const columns = columnMap(sheet.getRow(1));

  const branchId =
    branchParam(req.query.branch ?? req.body?.branch) ??
    (isUuid(req.user.currentBranch) ? req.user.currentBranch : null) ??
    (
      await queryOne(
        'SELECT id FROM branches WHERE organization_id = $1 ORDER BY sort, created_at LIMIT 1',
        [orgId],
      )
    )?.id;
  const groups = await query(
    `SELECT id, branch_id, lower(name) AS name FROM groups
      WHERE organization_id = $1 AND status = 'active'
      ORDER BY (branch_id = $2) DESC NULLS LAST`,
    [orgId, branchId],
  );
  const existing = await query(
    `SELECT s.id, lower(s.full_name) AS name, s.phone_number,
            EXISTS (SELECT 1 FROM group_students m WHERE m.student_id = s.id AND m.group_id = $2
                     AND m.status IN ('trial', 'studying', 'frozen')) AS in_group
       FROM students s WHERE s.organization_id = $1 AND NOT s.is_archived`,
    [orgId, forceGroup?.id ?? null],
  );
  const known = new Map(existing.map((s) => [`${s.name}|${s.phone_number}`, s]));
  const toEnroll = [];

  const parsed = [];
  const errors = [];
  let skipped = 0;
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const get = (key) => cellText(row.getCell(columns[key]));
    const fullName = String(get('full_name')).replace(/\s+/g, ' ').trim();
    const rawPhone = String(get('phone'));
    if (!fullName && !rawPhone) return;
    const error = (code) => errors.push({ row: rowNumber, error: message(req.lang, code) });
    if (!fullName) return error('import_row_name');
    const phone = normalizePhone(rawPhone);
    if (!phone) return error('import_row_phone');
    const birthDate = parseDate(get('birth_date'));
    if (birthDate === undefined) return error('import_row_date');
    const groupName = forceGroup ? '' : String(get('group')).trim().toLowerCase();
    const group = forceGroup ?? (groupName ? groups.find((g) => g.name === groupName) : null);
    if (groupName && !group) return error('import_row_group');
    const key = `${fullName.toLowerCase()}|${phone}`;
    const found = known.get(key);
    if (found) {
      if (forceGroup && found.id && !found.in_group) {
        toEnroll.push(found.id);
        found.in_group = true;
      } else skipped += 1;
      return undefined;
    }
    known.set(key, { in_group: Boolean(forceGroup) });
    const parentPhone = get('parent_phone') ? normalizePhone(get('parent_phone')) : null;
    parsed.push({
      fullName,
      phone,
      gender: parseGender(get('gender')) ?? null,
      birthDate,
      parentPhone,
      address: String(get('address')) || null,
      groupId: group?.id ?? null,
      branchId: group?.branch_id ?? branchId,
    });
    return undefined;
  });
  if (!parsed.length && !errors.length && !skipped && !toEnroll.length) {
    throw badRequest('import_empty');
  }

  const today = todayIso();
  await transaction(async (client) => {
    for (const s of parsed) {
      const {
        rows: [student],
      } = await client.query(
        `INSERT INTO students (organization_id, branch_id, full_name, phone_number, gender,
                               birth_date, joined_date, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [orgId, s.branchId, s.fullName, s.phone, s.gender, s.birthDate, today, req.user.id],
      );
      const contacts = [
        ['parent_phone_number', s.parentPhone],
        ['address', s.address],
      ].filter(([, value]) => value);
      for (const [type, value] of contacts) {
        await client.query(
          'INSERT INTO student_contacts (student_id, contact_type, contact_value) VALUES ($1, $2, $3)',
          [student.id, type, value],
        );
      }
      const log = { organizationId: orgId, studentId: student.id, actorId: req.user.id };
      await logActivity(client, { ...log, action: 'created', payload: { source: 'import' } });
      if (s.groupId) {
        await client.query(
          `INSERT INTO group_students (group_id, student_id, status, enrolled_date, trial_date)
           VALUES ($1, $2, 'trial', $3, $3)`,
          [s.groupId, student.id, today],
        );
        await logActivity(client, {
          ...log,
          action: 'group_added',
          payload: { group: s.groupId, status: 'trial', date: today },
        });
      }
    }
    for (const studentId of toEnroll) {
      await client.query(
        `INSERT INTO group_students (group_id, student_id, status, enrolled_date, trial_date)
         VALUES ($1, $2, 'trial', $3, $3)`,
        [forceGroup.id, studentId, today],
      );
      await logActivity(client, {
        organizationId: orgId,
        studentId,
        actorId: req.user.id,
        action: 'group_added',
        payload: { group: forceGroup.id, status: 'trial', date: today },
      });
    }
  });

  return {
    message: message(req.lang, 'import_done', {
      created: parsed.length + toEnroll.length,
      skipped,
    }),
    data: { created: parsed.length, enrolled: toEnroll.length, skipped, errors },
  };
}

/** POST /management/students/import/ — multipart `file` (.xlsx) */
bulkRouter.post('/import/', singleFile(5 * 1024 * 1024), async (req, res) => {
  res.json(await importStudentsFile(req));
});
