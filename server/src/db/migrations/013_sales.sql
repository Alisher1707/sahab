-- Sotuv bo'limi: varonkalar (pipeline) → bosqichlar (ustunlar) → bo'limlar (ustun ichidagi guruhlar),
-- lidlar doskasi, lid teglari, izohlar, vazifalar va lid tarixi.
CREATE TABLE pipelines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#0068ff',
  description text NOT NULL DEFAULT '',
  sort integer NOT NULL DEFAULT 0,
  is_archived boolean NOT NULL DEFAULT false,
  -- Tizim varonkasi (o'chirib bo'lmaydi)
  is_locked boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pipelines_org_idx ON pipelines (organization_id, sort);

ALTER TABLE lead_stages
  ADD COLUMN pipeline_id uuid REFERENCES pipelines (id) ON DELETE CASCADE,
  ADD COLUMN kind text NOT NULL DEFAULT 'open' CHECK (kind IN ('open', 'won', 'lost'));
CREATE INDEX lead_stages_pipeline_idx ON lead_stages (pipeline_id, sort);

CREATE TABLE stage_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id uuid NOT NULL REFERENCES lead_stages (id) ON DELETE CASCADE,
  name text NOT NULL,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stage_sections_stage_idx ON stage_sections (stage_id, sort);

ALTER TABLE leads
  ADD COLUMN pipeline_id uuid REFERENCES pipelines (id) ON DELETE SET NULL,
  ADD COLUMN section_id uuid REFERENCES stage_sections (id) ON DELETE SET NULL,
  ADD COLUMN responsible_id uuid REFERENCES users (id) ON DELETE SET NULL,
  ADD COLUMN budget bigint,
  ADD COLUMN comment text NOT NULL DEFAULT '',
  -- Ustun ichidagi tartib: oxirgi ko'chirilgan yuqorida
  ADD COLUMN moved_at timestamptz NOT NULL DEFAULT now();
CREATE INDEX leads_board_idx ON leads (pipeline_id, stage_id, moved_at DESC) WHERE deleted_at IS NULL;

CREATE TABLE sales_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  color text NOT NULL DEFAULT '#64748b',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lead_tag_links (
  lead_id uuid NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES sales_tags (id) ON DELETE CASCADE,
  PRIMARY KEY (lead_id, tag_id)
);

CREATE TABLE lead_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  text text NOT NULL,
  author_id uuid REFERENCES users (id) ON DELETE SET NULL,
  edited_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lead_notes_lead_idx ON lead_notes (lead_id, created_at DESC);

CREATE TABLE lead_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  text text NOT NULL,
  due_at timestamptz,
  responsible_id uuid REFERENCES users (id) ON DELETE SET NULL,
  done_at timestamptz,
  result text,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lead_tasks_lead_idx ON lead_tasks (lead_id) WHERE done_at IS NULL;

-- Lid tarixi: yaratildi, bosqich o'zgardi, mas'ul almashdi, maydon tahrirlandi ...
CREATE TABLE lead_events (
  id bigserial PRIMARY KEY,
  lead_id uuid NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  kind text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}',
  user_id uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lead_events_lead_idx ON lead_events (lead_id, created_at DESC);
