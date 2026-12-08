-- Guruh imtihonlari (prod /management/exams/) va natijalari
CREATE TABLE exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  name text NOT NULL,
  date date NOT NULL,
  max_score numeric(8, 2) NOT NULL DEFAULT 100,
  passing_score numeric(8, 2) NOT NULL DEFAULT 60,
  description text,
  -- completed / canceled qo'lda belgilanadi; qolganlari sanadan kelib chiqadi
  status text CHECK (status IN ('completed', 'canceled')),
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exams_group_idx ON exams (group_id, date);

CREATE TABLE exam_results (
  exam_id uuid NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  score numeric(8, 2),
  attended boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (exam_id, student_id)
);
