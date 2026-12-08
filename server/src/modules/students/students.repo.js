import { query } from '#src/db/pool.js';

/** Balans: kirimlar (+) va chiqimlar (−) yig'indisi */
export const BALANCE_SQL = `COALESCE(SUM(CASE WHEN tx.kind IN ('payment', 'transfer_in') THEN tx.amount
  ELSE -tx.amount END), 0)`;

/**
 * Talabalar to'liq ma'lumoti bilan: filial, balans, aloqalar, teglar, guruh a'zoliklari,
 * oxirgi izoh. Filtrlash va facet'lar shu qatorlar ustida bajariladi.
 */
export async function loadStudents(
  organizationId,
  { branchId = null, ids = null, archived = false } = {},
) {
  return query(
    `SELECT s.id, s.full_name, s.photo, s.phone_number, s.gender, s.birth_date, s.joined_date,
            s.branch_id AS branch, b.name AS branch_name, s.old_debt, s.has_contract, s.location,
            s.is_archived, s.archived_at, s.created_at, s.updated_at,
            COALESCE(bal.balance, 0) AS balance,
            COALESCE(bal.paid_months, '{}') AS paid_months,
            COALESCE(ct.contacts, '[]') AS contacts,
            COALESCE(tg.tags, '[]') AS tags,
            COALESCE(gs.groups, '[]') AS groups_data,
            COALESCE(dc.has_discount, false) AS has_discount,
            ln.last_note
       FROM students s
       JOIN branches b ON b.id = s.branch_id
       LEFT JOIN LATERAL (
         SELECT ${BALANCE_SQL} AS balance,
                array_agg(DISTINCT to_char(tx.date, 'YYYY-MM'))
                  FILTER (WHERE tx.kind = 'payment') AS paid_months
           FROM transactions tx WHERE tx.student_id = s.id AND tx.deleted_at IS NULL
       ) bal ON true
       LEFT JOIN LATERAL (
         SELECT json_agg(json_build_object('contact_type', c.contact_type,
                                           'contact_value', c.contact_value)) AS contacts
           FROM student_contacts c WHERE c.student_id = s.id
       ) ct ON true
       LEFT JOIN LATERAL (
         SELECT json_agg(json_build_object('id', t.id, 'name', t.name, 'color', t.color)
                         ORDER BY t.name) AS tags
           FROM student_tags st JOIN tags t ON t.id = st.tag_id WHERE st.student_id = s.id
       ) tg ON true
       LEFT JOIN LATERAL (
         SELECT json_agg(json_build_object(
                  'id', m.id, 'group', g.id, 'group_name', g.name, 'status', m.status,
                  'is_active', m.status IN ('trial', 'studying'),
                  'enrolled_date', m.enrolled_date, 'trial_date', m.trial_date,
                  'activated_date', m.activated_date, 'frozen_date', m.frozen_date,
                  'frozen_until', m.frozen_until, 'left_date', m.left_date,
                  'exit_reason_key', m.exit_reason_key, 'exit_note', m.exit_note,
                  'exit_reason', r.name, 'custom_days', m.custom_days,
                  'come_back_date', m.come_back_date,
                  'scheduled_exit', (SELECT json_build_object(
                                       'id', e.id, 'kind', e.kind, 'date', e.date,
                                       'reason', er.name, 'note', e.note,
                                       'come_back_date', e.come_back_date,
                                       'created_at', e.created_at,
                                       'author_name', concat_ws(' ', eu.first_name, eu.last_name))
                                       FROM scheduled_exits e
                                       LEFT JOIN reasons er ON er.id = e.reason_id
                                       LEFT JOIN users eu ON eu.id = e.created_by
                                      WHERE e.membership_id = m.id AND e.applied_at IS NULL
                                        AND e.cancelled_at IS NULL LIMIT 1),
                  'course', CASE WHEN c.id IS NULL THEN NULL
                            ELSE json_build_object('id', c.id, 'name', c.name, 'price', g.price) END,
                  'discount', (SELECT json_build_object(
                                 'id', d.id, 'discount_type',
                                 CASE d.kind WHEN 'percent' THEN 'percentage' ELSE 'fixed' END,
                                 'value', d.value, 'start_date', d.start_date,
                                 'end_date', d.end_date, 'comment', d.comment,
                                 'is_current', d.start_date IS NULL OR d.start_date <= CURRENT_DATE,
                                 'discount_amount', CASE d.kind WHEN 'percent'
                                   THEN round(g.price * d.value / 100.0)::bigint
                                   ELSE GREATEST(0, g.price - d.value) END,
                                 -- "fixed" — belgilangan oylik narx (prod: Belgilangan narx)
                                 'discounted_price', CASE d.kind WHEN 'percent'
                                   THEN g.price - round(g.price * d.value / 100.0)::bigint
                                   ELSE d.value END)
                                 FROM discounts d
                                WHERE d.student_id = s.id AND d.group_id = g.id
                                  AND d.deleted_at IS NULL AND d.is_active
                                  AND (d.end_date IS NULL OR d.end_date >= CURRENT_DATE)
                                ORDER BY d.created_at DESC LIMIT 1),
                  'teacher', CASE WHEN te.id IS NULL THEN NULL
                             ELSE json_build_object('id', te.id, 'name', te.full_name) END,
                  'room', ro.name, 'days', g.days,
                  'start_time', to_char(g.start_time, 'HH24:MI'),
                  'end_time', to_char(g.end_time, 'HH24:MI'),
                  'start_date', g.start_date, 'price', g.price, 'group_status', g.status,
                  'branch', g.branch_id,
                  'attendance_base', (SELECT count(*) FROM attendance a WHERE a.group_id = g.id
                                        AND a.student_id = s.id),
                  'attendance_present', (SELECT count(*) FROM attendance a WHERE a.group_id = g.id
                                           AND a.student_id = s.id AND a.status = '+'),
                  'attendance_late', (SELECT count(*) FROM attendance a WHERE a.group_id = g.id
                                        AND a.student_id = s.id AND a.status = '1'),
                  'attendance_absent', (SELECT count(*) FROM attendance a WHERE a.group_id = g.id
                                          AND a.student_id = s.id AND a.status = '-'),
                  'attendance_excused', (SELECT count(*) FROM attendance a WHERE a.group_id = g.id
                                           AND a.student_id = s.id AND a.status = '0'),
                  'balance', (SELECT ${BALANCE_SQL} FROM transactions tx
                               WHERE tx.student_id = s.id AND tx.group_id = g.id
                                 AND tx.deleted_at IS NULL)
                ) ORDER BY (m.status IN ('trial', 'studying', 'frozen')) DESC, m.enrolled_date DESC)
                  AS groups
           FROM group_students m
           JOIN groups g ON g.id = m.group_id
           LEFT JOIN courses c ON c.id = g.course_id
           LEFT JOIN teachers te ON te.id = g.teacher_id
           LEFT JOIN rooms ro ON ro.id = g.room_id
           LEFT JOIN reasons r ON r.id = m.exit_reason_id
          WHERE m.student_id = s.id
       ) gs ON true
       LEFT JOIN LATERAL (
         SELECT true AS has_discount FROM discounts d
          WHERE d.student_id = s.id AND d.deleted_at IS NULL AND d.is_active
            AND (d.end_date IS NULL OR d.end_date >= CURRENT_DATE) LIMIT 1
       ) dc ON true
       LEFT JOIN LATERAL (
         SELECT json_build_object('id', n.id, 'note', n.note, 'created_at', n.created_at,
                                  'reminder_at', n.reminder_at, 'is_completed', n.is_completed,
                                  'author_name', concat_ws(' ', u.first_name, u.last_name))
                  AS last_note
           FROM student_notes n LEFT JOIN users u ON u.id = n.author_id
          WHERE n.student_id = s.id AND NOT n.hide_preview
          ORDER BY n.created_at DESC LIMIT 1
       ) ln ON true
      WHERE s.organization_id = $1
        AND ($2::uuid IS NULL OR s.branch_id = $2)
        AND ($3::uuid[] IS NULL OR s.id = ANY($3))
        AND ($4::boolean IS NULL OR s.is_archived = $4)
      ORDER BY s.created_at DESC, s.full_name`,
    [organizationId, branchId, ids, archived],
  );
}
