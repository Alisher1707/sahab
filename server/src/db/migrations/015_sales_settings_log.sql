-- Sotuv sozlamalaridagi har o'zgarish (varonka, ustun, bo'lim, manba, teg, sayt formasi):
-- kim, qachon, nima edi / nima bo'ldi; bitta amal (so'rov) bitta `batch` — birga qaytariladi
CREATE TABLE sales_settings_log (
  id bigserial PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  batch uuid NOT NULL,
  entity text NOT NULL,
  entity_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  label text NOT NULL DEFAULT '',
  before jsonb,
  after jsonb,
  pipeline_id uuid,
  user_id uuid REFERENCES users (id) ON DELETE SET NULL,
  via text NOT NULL DEFAULT 'erp' CHECK (via IN ('erp', 'firdavs', 'revert')),
  reverted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sales_settings_log_org_idx ON sales_settings_log (organization_id, created_at DESC);
CREATE INDEX sales_settings_log_batch_idx ON sales_settings_log (batch);
