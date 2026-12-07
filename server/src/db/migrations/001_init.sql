-- Sahab: asosiy sxema (tashkilot, filiallar, foydalanuvchilar, guruhlar, talabalar, moliya)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  subdomain text NOT NULL UNIQUE,
  type text,
  logo text,
  work_start time NOT NULL DEFAULT '08:00',
  work_end time NOT NULL DEFAULT '20:00',
  trial_ends_at date,
  settings jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  phone_number text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'admin',
  photo text,
  -- uuid yoki 'all' (barcha filiallar)
  current_branch text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  price bigint NOT NULL DEFAULT 0,
  lessons_per_month integer NOT NULL DEFAULT 12,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branches (id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  name text NOT NULL,
  capacity integer NOT NULL DEFAULT 0
);

CREATE TABLE groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES branches (id) ON DELETE CASCADE,
  name text NOT NULL,
  course_id uuid REFERENCES courses (id) ON DELETE SET NULL,
  teacher_id uuid REFERENCES teachers (id) ON DELETE SET NULL,
  room_id uuid REFERENCES rooms (id) ON DELETE SET NULL,
  -- 1 — dushanba ... 7 — yakshanba
  days smallint[] NOT NULL DEFAULT '{}',
  start_time time,
  end_time time,
  start_date date,
  end_date date,
  price bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX groups_branch_idx ON groups (branch_id);

CREATE TABLE tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branches (id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#9ca3af',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Tayyor sabablar: arxivlash, muzlatish, qaytarish, ushlab qolish, guruhdan chiqish
CREATE TABLE reasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('archive', 'freeze', 'refund', 'deduction', 'leave')),
  name text NOT NULL,
  sort integer NOT NULL DEFAULT 0
);

CREATE TABLE payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0
);

CREATE TABLE lead_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#9ca3af',
  sort integer NOT NULL DEFAULT 0
);

CREATE TABLE students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES branches (id),
  full_name text NOT NULL,
  phone_number text NOT NULL,
  gender text CHECK (gender IN ('male', 'female')),
  birth_date date,
  joined_date date,
  photo text,
  old_debt bigint NOT NULL DEFAULT 0,
  has_contract boolean NOT NULL DEFAULT false,
  location jsonb,
  password_hash text,
  is_archived boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  archive_reason_id uuid REFERENCES reasons (id) ON DELETE SET NULL,
  archive_note text,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX students_org_branch_idx ON students (organization_id, branch_id);
CREATE INDEX students_phone_idx ON students (phone_number);

-- Aloqa ma'lumotlari (prod: contacts[{ contact_type, contact_value }])
CREATE TABLE student_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  contact_type text NOT NULL,
  contact_value text NOT NULL,
  UNIQUE (student_id, contact_type)
);

CREATE TABLE student_tags (
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (student_id, tag_id)
);

-- Talabaning guruhdagi a'zoligi
CREATE TABLE group_students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'trial'
    CHECK (status IN ('trial', 'studying', 'frozen', 'left', 'transferred', 'completed')),
  enrolled_date date NOT NULL DEFAULT CURRENT_DATE,
  trial_date date,
  activated_date date,
  frozen_date date,
  frozen_until date,
  left_date date,
  exit_reason_id uuid REFERENCES reasons (id) ON DELETE SET NULL,
  exit_reason_key text,
  exit_note text,
  custom_days smallint[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, student_id)
);
CREATE INDEX group_students_student_idx ON group_students (student_id);

-- Moliyaviy daftar: balans = kirimlar − chiqimlar (kind bo'yicha belgi)
CREATE TABLE transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branches (id),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  group_id uuid REFERENCES groups (id) ON DELETE SET NULL,
  kind text NOT NULL
    CHECK (kind IN ('payment', 'refund', 'debt', 'deduction', 'charge', 'transfer_in', 'transfer_out')),
  amount bigint NOT NULL CHECK (amount >= 0),
  payment_method_id uuid REFERENCES payment_methods (id) ON DELETE SET NULL,
  reason_id uuid REFERENCES reasons (id) ON DELETE SET NULL,
  related_id uuid,
  date date NOT NULL DEFAULT CURRENT_DATE,
  comment text,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX transactions_student_idx ON transactions (student_id) WHERE deleted_at IS NULL;

CREATE TABLE discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  group_id uuid REFERENCES groups (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('percent', 'amount')),
  value bigint NOT NULL CHECK (value >= 0),
  start_date date,
  end_date date,
  comment text,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE student_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  author_id uuid REFERENCES users (id) ON DELETE SET NULL,
  note text NOT NULL,
  reminder_at timestamptz,
  is_completed boolean NOT NULL DEFAULT false,
  hide_preview boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX student_notes_student_idx ON student_notes (student_id);

-- Talaba tarixi (kim, qachon, nima qildi)
CREATE TABLE student_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  actor_id uuid REFERENCES users (id) ON DELETE SET NULL,
  action text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX student_activities_student_idx ON student_activities (student_id, created_at DESC);

CREATE TABLE sms_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sms_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  recipient_type text NOT NULL,
  recipient_id uuid NOT NULL,
  phone_number text NOT NULL,
  text text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  template_id uuid REFERENCES sms_templates (id) ON DELETE SET NULL,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sms_messages_recipient_idx ON sms_messages (recipient_type, recipient_id);
