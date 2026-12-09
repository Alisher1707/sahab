import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';

import { query, queryOne, transaction } from '#src/db/pool.js';
import { requireAuth } from '#src/middleware/auth.js';
import { isImageUrl } from '#src/modules/media/media.routes.js';
import { attachStudentLead, branchPipelineStages } from '#src/modules/sales/studentLead.js';
import { applyTree, parseTree } from '#src/utils/filterTree.js';
import { badRequest, conflict } from '#src/utils/httpError.js';
import { message } from '#src/utils/i18n.js';
import { branchParam, isUuid, pagination, todayIso } from '#src/utils/request.js';

import { matchesSearch, studentAccessors } from './accessors.js';
import { logActivity } from './activity.js';
import { bulkRouter } from './bulk.routes.js';
import { archiveStudents } from './membership.service.js';
import { loadStudents } from './students.repo.js';

export const studentsRouter = Router();
studentsRouter.use(requireAuth);
studentsRouter.use(bulkRouter);

/** Ichki hisob maydonlarisiz (prod javobidagi maydonlar) */
export const serializeStudent = ({ paid_months: _paid, has_discount: _discount, ...s }) => s;

/** GET /management/students/ — qidiruv, universal filtr (f), sahifalash */
studentsRouter.get('/', async (req, res) => {
  const { page, size, offset } = pagination(req.query);
  const rows = (
    await loadStudents(req.user.organizationId, {
      branchId: branchParam(req.query.branch),
      archived: req.query.is_archived === 'true',
    })
  ).filter((s) => matchesSearch(s, req.query.search));
  const tree = parseTree(req.query.f);
  const filtered = applyTree(rows, tree, studentAccessors);
  // Prod: jami qarz faqat qarzdorlar filtri tanlanganda hisoblanadi
  const debtorFilter = JSON.stringify(tree).includes('"debtor"');
  const sum = (pickAmount) => filtered.reduce((total, s) => total + pickAmount(s), 0);

  res.json({
    count: filtered.length,
    page,
    page_size: size,
    total_debt: debtorFilter ? sum((s) => (s.balance < 0 ? -s.balance : 0)) : 0,
    total_old_debt: sum((s) => s.old_debt ?? 0),
    results: { data: filtered.slice(offset, offset + size).map(serializeStudent) },
  });
});

const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((v) => v || null);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const createSchema = z.object({
  full_name: z.string().trim().min(1),
  phone: z.string().trim().min(5),
  gender: z.enum(['male', 'female']),
  joined_date: isoDate.nullish(),
  birth_date: isoDate.nullish(),
  extra_contact_name: optionalText,
  extra_contact_phone: optionalText,
  telegram_username: optionalText,
  address: optionalText,
  education: optionalText,
  passport_number: optionalText,
  location: z.object({ lat: z.number(), lng: z.number() }).nullish(),
  tags: z.array(z.string().uuid()).default([]),
  groups: z
    .array(
      z.object({
        group: z.string().uuid(),
        enrolled_date: isoDate,
        custom_days: z.array(z.number().int().min(1).max(7)).default([]),
      }),
    )
    .default([]),
  password: optionalText,
  branch: z.string().nullish(),
  photo: z.string().trim().max(500).refine(isImageUrl).nullish(),
});

/** Aloqa turlari: forma maydoni → contact_type (prod nomlari) */
const CONTACT_FIELDS = {
  extra_contact_name: 'extra_contact_name',
  extra_contact_phone: 'parent_phone_number',
  telegram_username: 'telegram_username',
  address: 'address',
  education: 'education',
  passport_number: 'passport_number',
};

export async function saveContacts(client, studentId, values) {
  for (const [field, type] of Object.entries(CONTACT_FIELDS)) {
    if (!(field in values)) continue;
    const value = values[field];
    if (value) {
      await client.query(
        `INSERT INTO student_contacts (student_id, contact_type, contact_value) VALUES ($1, $2, $3)
         ON CONFLICT (student_id, contact_type) DO UPDATE SET contact_value = EXCLUDED.contact_value`,
        [studentId, type, value],
      );
    } else {
      await client.query(
        'DELETE FROM student_contacts WHERE student_id = $1 AND contact_type = $2',
        [studentId, type],
      );
    }
  }
}

/** POST /management/students/ — talaba qo'shish (guruhlarga sinov darsi holatida) */
studentsRouter.post('/', async (req, res) => {
  const body = createSchema.parse(req.body);
  const orgId = req.user.organizationId;

  // Prod: shu raqamli faqat arxivdagi o'quvchi bo'lsa — yangi yozuv o'rniga tiklash taklif qilinadi
  const archived = await queryOne(
    `SELECT s.id, s.full_name, s.archived_at, s.archive_note, r.name AS reason_name
       FROM students s LEFT JOIN reasons r ON r.id = s.archive_reason_id
      WHERE s.organization_id = $1 AND s.phone_number = $2 AND s.is_archived
        AND NOT EXISTS (SELECT 1 FROM students a WHERE a.organization_id = $1
                          AND a.phone_number = $2 AND NOT a.is_archived)
      ORDER BY s.archived_at DESC LIMIT 1`,
    [orgId, body.phone],
  );
  if (archived) {
    throw conflict('archived_student', {
      data: {
        archived_student: {
          student_id: archived.id,
          full_name: archived.full_name,
          archived_at: archived.archived_at,
          archive_reason_name: archived.reason_name,
          comment: archived.archive_note,
        },
      },
    });
  }

  const groups = body.groups.length
    ? await query('SELECT id, branch_id FROM groups WHERE organization_id = $1 AND id = ANY($2)', [
        orgId,
        body.groups.map((g) => g.group),
      ])
    : [];
  if (groups.length !== body.groups.length) throw badRequest();

  let branchId = isUuid(body.branch) ? body.branch : (groups[0]?.branch_id ?? null);
  if (!branchId) {
    branchId = (
      await queryOne(
        'SELECT id FROM branches WHERE organization_id = $1 ORDER BY sort, created_at LIMIT 1',
        [orgId],
      )
    )?.id;
  }
  const branch = await queryOne('SELECT id FROM branches WHERE id = $1 AND organization_id = $2', [
    branchId,
    orgId,
  ]);
  if (!branch) throw badRequest();

  const id = await transaction(async (client) => {
    const passwordHash = body.password ? await bcrypt.hash(body.password, 10) : null;
    const {
      rows: [student],
    } = await client.query(
      `INSERT INTO students (organization_id, branch_id, full_name, phone_number, gender,
                             birth_date, joined_date, location, password_hash, created_by, photo)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [
        orgId,
        branchId,
        body.full_name,
        body.phone,
        body.gender,
        body.birth_date ?? null,
        body.joined_date ?? todayIso(),
        body.location ?? null,
        passwordHash,
        req.user.id,
        body.photo ?? null,
      ],
    );
    await saveContacts(client, student.id, body);
    if (body.tags.length) {
      await client.query(
        `INSERT INTO student_tags (student_id, tag_id)
         SELECT $1, t.id FROM tags t WHERE t.organization_id = $2 AND t.id = ANY($3)`,
        [student.id, orgId, body.tags],
      );
    }
    for (const g of body.groups) {
      await client.query(
        `INSERT INTO group_students (group_id, student_id, status, enrolled_date, trial_date,
                                     custom_days)
         VALUES ($1, $2, 'trial', $3, $3, $4)`,
        [g.group, student.id, g.enrolled_date, g.custom_days.length ? g.custom_days : null],
      );
    }
    // Sotuv: "Lidlar bo'limi" sozlamasi bo'yicha lid kartasi (yoki guruhga qo'shilganda — sinov ustunida)
    const org = await client.query('SELECT settings FROM organizations WHERE id = $1', [orgId]);
    await attachStudentLead(client, {
      orgId,
      userId: req.user.id,
      settingStage: org.rows[0]?.settings?.student_lead_stage ?? null,
      student: {
        id: student.id,
        full_name: body.full_name,
        phone: body.phone,
        branch_id: branchId,
      },
      hasGroups: body.groups.length > 0,
    });
    const log = { organizationId: orgId, studentId: student.id, actorId: req.user.id };
    await logActivity(client, { ...log, action: 'created' });
    for (const g of body.groups) {
      await logActivity(client, {
        ...log,
        action: 'group_added',
        payload: { group: g.group, status: 'trial', date: g.enrolled_date },
      });
    }
    return student.id;
  });

  const [created] = await loadStudents(orgId, { ids: [id], archived: null });
  res.status(201).json({ data: serializeStudent(created) });
});

/**
 * POST /management/students/bulk-delete/ (prod) va /bulk-archive/ — { ids, archive_reason_id?, comment? }
 * Prod'da "o'chirish" talabani arxivga o'tkazadi.
 */
async function bulkArchive(req, res) {
  const body = z
    .object({
      ids: z.array(z.string().uuid()).min(1),
      archive_reason_id: z.string().uuid().nullish(),
      reason: z.string().uuid().nullish(),
      comment: z.string().trim().nullish(),
      note: z.string().trim().nullish(),
    })
    .parse(req.body);
  const archived = await transaction((client) =>
    archiveStudents(
      client,
      {
        organizationId: req.user.organizationId,
        ids: body.ids,
        reason: body.archive_reason_id ?? body.reason,
        note: body.comment ?? body.note,
      },
      req.user.id,
    ),
  );
  res.json({
    message: message(req.lang, 'archived_many', { count: archived.length }),
    archived: archived.length,
  });
}
studentsRouter.post('/bulk-delete/', bulkArchive);
studentsRouter.post('/bulk-archive/', bulkArchive);

/** GET/PUT /management/students/lead-entry/ — yangi talaba qaysi lid ustunida yaratiladi */
studentsRouter.get('/lead-entry/', async (req, res) => {
  const org = await queryOne('SELECT settings FROM organizations WHERE id = $1', [
    req.user.organizationId,
  ]);
  res.json({ stage: org.settings.student_lead_stage ?? null });
});

studentsRouter.put('/lead-entry/', async (req, res) => {
  const { stage } = z.object({ stage: z.string().uuid().nullable() }).parse(req.body);
  if (stage) {
    // Faqat "Filial varonkasi"ning oddiy ustunlari
    const allowed = await branchPipelineStages(req.user.organizationId);
    if (!allowed.some((row) => row.id === stage)) throw badRequest();
  }
  await query(
    `UPDATE organizations SET settings = jsonb_set(settings, '{student_lead_stage}', $2::jsonb)
      WHERE id = $1`,
    [req.user.organizationId, JSON.stringify(stage)],
  );
  res.json({ stage });
});
