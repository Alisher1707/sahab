-- Marketing qoidalari: lid narxi o'sishi, e'lon sotuvsiz pul sarflashi, lidlar keskin kamayishi ...
-- Har soatda tekshiriladi; ishlagan holat jurnalga yoziladi (cooldown — bir xil xabar takrorlanmasin)
CREATE TABLE marketing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  kind text NOT NULL,
  name text NOT NULL,
  params jsonb NOT NULL DEFAULT '{}',
  action text NOT NULL DEFAULT 'notify' CHECK (action IN ('notify', 'pause_campaign', 'suggest_post')),
  recipients uuid[] NOT NULL DEFAULT '{}',
  cooldown_hours integer NOT NULL DEFAULT 24 CHECK (cooldown_hours BETWEEN 1 AND 720),
  text text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  is_preset boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX marketing_rules_org_idx ON marketing_rules (organization_id);

CREATE TABLE marketing_rule_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_id uuid NOT NULL REFERENCES marketing_rules (id) ON DELETE CASCADE,
  -- Takrorlanmaslik kaliti: shu holat (masalan kampaniya + kun) uchun bir marta
  subject text NOT NULL DEFAULT '',
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX marketing_rule_runs_rule_idx ON marketing_rule_runs (rule_id, created_at DESC);
