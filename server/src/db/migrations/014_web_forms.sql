-- Sotuv → Lid manbalari → Veb-sayt formasi: saytga qo'yiladigan ariza formalari va kelgan arizalar
CREATE TABLE web_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  -- Ochiq havola va skript uchun taxmin qilib bo'lmaydigan kalit
  token text NOT NULL UNIQUE,
  name text NOT NULL,
  pipeline_id uuid REFERENCES pipelines (id) ON DELETE SET NULL,
  stage_id uuid REFERENCES lead_stages (id) ON DELETE SET NULL,
  source_id uuid REFERENCES lead_sources (id) ON DELETE SET NULL,
  responsible_id uuid REFERENCES users (id) ON DELETE SET NULL,
  -- [{ key, label, type, required, options, target }]
  fields jsonb NOT NULL DEFAULT '[]',
  -- { title, subtitle, button_text, success_text, color }
  appearance jsonb NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX web_forms_org_idx ON web_forms (organization_id);

CREATE TABLE web_form_events (
  id bigserial PRIMARY KEY,
  form_id uuid NOT NULL REFERENCES web_forms (id) ON DELETE CASCADE,
  lead_id uuid REFERENCES leads (id) ON DELETE SET NULL,
  status text NOT NULL CHECK (status IN ('created', 'error')),
  payload jsonb NOT NULL DEFAULT '{}',
  page_url text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX web_form_events_form_idx ON web_form_events (form_id, created_at DESC);
