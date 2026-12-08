-- To'lov yozuvlari tarixi (prod paymentsTab.history): har tahrir / qayta hisoblashdan keyingi holat.
-- Birinchi o'zgarishda asl holat ('original') ham saqlanadi.
CREATE TABLE transaction_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid NOT NULL REFERENCES transactions (id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('original', 'edit', 'transfer', 'split', 'recalc')),
  kind text NOT NULL,
  amount bigint NOT NULL,
  group_id uuid REFERENCES groups (id) ON DELETE SET NULL,
  date date NOT NULL,
  payment_method_id uuid REFERENCES payment_methods (id) ON DELETE SET NULL,
  comment text,
  actor_id uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX transaction_versions_tx_idx ON transaction_versions (transaction_id, created_at);

ALTER TABLE transactions
  ADD COLUMN updated_by uuid REFERENCES users (id) ON DELETE SET NULL,
  ADD COLUMN updated_at timestamptz;

-- Kvitansiya sozlamalari (prod /management/receipt-settings/), tashkilot bo'yicha
CREATE TABLE receipt_settings (
  organization_id uuid PRIMARY KEY REFERENCES organizations (id) ON DELETE CASCADE,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
