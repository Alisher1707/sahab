-- Davomat jurnali amallari (prod): dars mavzusi, darsni bekor qilish / boshqa kunga ko'chirish,
-- vaqtinchalik (o'rinbosar) ustoz.

CREATE TABLE lesson_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  date date NOT NULL,
  title text NOT NULL,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, date)
);

-- kind: canceled — dars bo'lmaydi; rescheduled — `date` dagi dars `to_date` ga ko'chdi
CREATE TABLE lesson_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  date date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('canceled', 'rescheduled')),
  to_date date,
  reason text,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, date)
);

-- overlap_decision: ustoz shu vaqtda boshqa guruhda ham darsda bo'lsa — here | other | both
CREATE TABLE substitutions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES teachers (id) ON DELETE CASCADE,
  date date NOT NULL,
  reason text,
  overlap_decision text CHECK (overlap_decision IN ('here', 'other', 'both')),
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (group_id, date)
);
