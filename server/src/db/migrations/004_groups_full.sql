-- Guruhlar bo'limi (prod /management/groups/): qo'shimcha sozlamalar, teglar, kunlik jadval,
-- guruh izohlari va guruh tarixi.

ALTER TABLE courses
  ADD COLUMN lesson_duration integer NOT NULL DEFAULT 120, -- daqiqa
  ADD COLUMN course_duration integer NOT NULL DEFAULT 6;   -- oy

ALTER TABLE groups
  ADD COLUMN second_teacher_id uuid REFERENCES teachers (id) ON DELETE SET NULL,
  ADD COLUMN custom_price bigint,
  ADD COLUMN custom_capacity integer,
  ADD COLUMN custom_course_duration integer,
  ADD COLUMN custom_lesson_duration integer,
  ADD COLUMN finished_at timestamptz,
  ADD COLUMN archived_at timestamptz,
  ADD COLUMN created_by uuid REFERENCES users (id) ON DELETE SET NULL;

CREATE TABLE group_tags (
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, tag_id)
);

-- Har kun uchun alohida vaqt va xona (prod day_schedules)
CREATE TABLE group_day_schedules (
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  day smallint NOT NULL CHECK (day BETWEEN 1 AND 7),
  start_time time NOT NULL,
  room_id uuid REFERENCES rooms (id) ON DELETE SET NULL,
  PRIMARY KEY (group_id, day)
);

CREATE TABLE group_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  author_id uuid REFERENCES users (id) ON DELETE SET NULL,
  note text NOT NULL,
  hide_preview boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX group_notes_group_idx ON group_notes (group_id, created_at DESC);

CREATE TABLE group_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  actor_id uuid REFERENCES users (id) ON DELETE SET NULL,
  action text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX group_activities_group_idx ON group_activities (group_id, created_at DESC);

-- Teglar bo'limlar bo'yicha (prod module_type: students | groups | leads ...)
ALTER TABLE tags ADD COLUMN module_type text NOT NULL DEFAULT 'students';

-- Prod guruh holatlari: active | inactive | finished | frozen | transferred | archived
ALTER TABLE groups DROP CONSTRAINT groups_status_check;
UPDATE groups SET status = 'finished' WHERE status = 'completed';
ALTER TABLE groups ADD CONSTRAINT groups_status_check
  CHECK (status IN ('active', 'inactive', 'finished', 'frozen', 'transferred', 'archived'));
