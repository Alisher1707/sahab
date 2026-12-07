-- Talabalar bo'limining qolgan qismlari: oylik yechuvlar, davomat, eslatmalar,
-- to'lov cheklari, rejalashtirilgan chiqishlar, import natijalari.

-- Oylik yechuv qaysi oy va nechta dars uchun ekanligi (bir a'zolik + oy uchun bitta yechuv)
ALTER TABLE transactions ADD COLUMN period text;
ALTER TABLE transactions ADD COLUMN lessons integer;
ALTER TABLE transactions ADD COLUMN membership_id uuid REFERENCES group_students (id) ON DELETE SET NULL;
CREATE UNIQUE INDEX transactions_charge_period_idx
  ON transactions (membership_id, period)
  WHERE kind = 'charge' AND deleted_at IS NULL AND membership_id IS NOT NULL;

-- Muzlatilgandan qaytish sanasi (prod come_back_date)
ALTER TABLE group_students ADD COLUMN come_back_date date;
-- Kelajak sanadan faollashtirilganda yechuv o'sha kuni bajariladi (kunlik tekshiruv)
ALTER TABLE group_students ADD COLUMN charge_from date;

-- Davomat: "+" keldi, "1" kechikdi, "-" kelmadi, "0" sababli
CREATE TABLE attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  date date NOT NULL,
  status text NOT NULL CHECK (status IN ('+', '1', '-', '0')),
  note text,
  marked_by uuid REFERENCES users (id) ON DELETE SET NULL,
  marked_at timestamptz NOT NULL DEFAULT now(),
  edited_by uuid REFERENCES users (id) ON DELETE SET NULL,
  edited_at timestamptz,
  UNIQUE (group_id, student_id, date)
);
CREATE INDEX attendance_student_idx ON attendance (student_id, date);

-- Talaba bo'yicha eslatmalar (prod students/tasks)
CREATE TABLE student_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'other'
    CHECK (kind IN ('call', 'meeting', 'message', 'other', 'payment')),
  text text,
  due_at timestamptz NOT NULL,
  responsible_id uuid REFERENCES users (id) ON DELETE SET NULL,
  is_done boolean NOT NULL DEFAULT false,
  result text,
  completed_by uuid REFERENCES users (id) ON DELETE SET NULL,
  completed_at timestamptz,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX student_tasks_student_idx ON student_tasks (student_id) WHERE deleted_at IS NULL;

-- To'lov cheklari (rasm yoki PDF)
CREATE TABLE payment_proofs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES transactions (id) ON DELETE CASCADE,
  file_path text NOT NULL,
  file_name text NOT NULL,
  mime_type text NOT NULL,
  size integer NOT NULL,
  uploaded_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX payment_proofs_tx_idx ON payment_proofs (transaction_id) WHERE deleted_at IS NULL;

-- Kelajak sanaga rejalashtirilgan muzlatish / guruhdan chiqish
CREATE TABLE scheduled_exits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL REFERENCES group_students (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('freeze', 'leave')),
  date date NOT NULL,
  reason_id uuid REFERENCES reasons (id) ON DELETE SET NULL,
  note text,
  come_back_date date,
  recalculate boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  applied_at timestamptz,
  cancelled_at timestamptz
);
CREATE UNIQUE INDEX scheduled_exits_active_idx
  ON scheduled_exits (membership_id) WHERE applied_at IS NULL AND cancelled_at IS NULL;
