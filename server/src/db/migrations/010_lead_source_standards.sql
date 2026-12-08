-- Lid manbasi rangi (doska va hisobotlarda nuqta) va "manba nomlari":
-- har kanal (Facebook Lead Ads, mijozlar boti, sayt formasi ...) lidi qaysi manba bilan tushadi
ALTER TABLE lead_sources ADD COLUMN color text;

CREATE TABLE lead_source_standards (
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (
    provider IN ('facebook', 'telegram', 'website', 'sheets', 'telephony', 'platform')
  ),
  source_id uuid NOT NULL REFERENCES lead_sources (id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, provider)
);
