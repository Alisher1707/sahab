-- Sifat nazoratchi (prod /reports/quality): xodimlar ishidagi xatolarni qoidalar bo'yicha topadi.
-- Topilma holati: queued (tasdiq navbatida) → open (xodimga ko'rinadi) → fixed (tuzatildi) |
-- unfixable (tuzatib bo'lmaydi: ogohlantirildi yoki "Tushundim") | dismissed (xato emas).

CREATE TABLE quality_findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branches (id) ON DELETE SET NULL,
  rule_key text NOT NULL,
  category text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('danger', 'warning', 'info')),
  -- Kimning xatosi: 't.<teacher>' | 'u.<user>' | NULL (aniqlanmagan); rol — 'teacher' | foydalanuvchi roli
  subject_key text,
  subject_name text,
  subject_role text,
  -- Nimada: obyekt kaliti (masalan, 'group:<id>:2026-12-08'), ko'rinadigan nomi va havola
  entity_key text NOT NULL,
  entity_label text NOT NULL,
  entity_link text,
  -- Voqea vaqti ("Xato nima?" qatoridagi sana-vaqt) va matn parametrlari
  occurred_at timestamptz,
  evidence jsonb NOT NULL DEFAULT '{}',
  fixable boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'open', 'fixed', 'unfixable', 'dismissed')),
  warned boolean NOT NULL DEFAULT false,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_kind text CHECK (resolved_kind IN ('self', 'admin', 'system')),
  resolved_by uuid REFERENCES users (id) ON DELETE SET NULL,
  approved_by uuid REFERENCES users (id) ON DELETE SET NULL,
  note text NOT NULL DEFAULT ''
);
CREATE INDEX quality_findings_org_idx ON quality_findings (organization_id, status, last_seen DESC);
-- Bitta qoida va obyekt uchun bir vaqtda bitta faol (navbatdagi yoki ochiq) topilma
CREATE UNIQUE INDEX quality_findings_active_idx ON quality_findings (organization_id, rule_key, entity_key)
  WHERE status IN ('queued', 'open');

CREATE TABLE quality_settings (
  organization_id uuid PRIMARY KEY REFERENCES organizations (id) ON DELETE CASCADE,
  -- "Xatolarni o'zimiz tasdiqlaymiz" (o'chiq — navbatni Sahab jamoasi ham tasdiqlaydi)
  self_approve boolean NOT NULL DEFAULT false,
  notify_important boolean NOT NULL DEFAULT true,
  -- Qoidalar: { "<rule_key>": { "enabled", "severity", "mode": manual|semi|auto, "params": {...} } }
  rules jsonb NOT NULL DEFAULT '{}',
  last_run_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
