-- Ijtimoiy tarmoqlar doskasi (prod /sales/social): Instagram Direct, Messenger va Mijozlar boti
-- yozishmalari tushadigan tizim varonkasi, AI suhbatdosh sozlamalari, AI javoblari va izoh avtomati.

-- Tizim varonkasi / ustunlari (system_key: 'social', 'social_new' ...); is_locked ustun — o'chirilmaydi
ALTER TABLE pipelines ADD COLUMN system_key text;
CREATE UNIQUE INDEX pipelines_system_key_idx ON pipelines (organization_id, system_key)
  WHERE system_key IS NOT NULL;

ALTER TABLE lead_stages ADD COLUMN system_key text;
ALTER TABLE lead_stages ADD COLUMN is_locked boolean NOT NULL DEFAULT false;

-- Lidning yozishmasi: kanal, o'qilmagan xabarlar, mijoz javob kutayotgani, AI to'xtatilgani
ALTER TABLE leads ADD COLUMN chat_channel text;
ALTER TABLE leads ADD COLUMN chat_unread integer NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN chat_awaiting_since timestamptz;
ALTER TABLE leads ADD COLUMN ai_stopped boolean NOT NULL DEFAULT false;

CREATE TABLE social_settings (
  organization_id uuid PRIMARY KEY REFERENCES organizations (id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  channels jsonb NOT NULL DEFAULT '{"instagram": true, "messenger": true, "telegram_bot": false}',
  telegram_bot_to_social boolean NOT NULL DEFAULT false,
  mode text NOT NULL DEFAULT 'confirm' CHECK (mode IN ('confirm', 'auto')),
  auto_threshold integer NOT NULL DEFAULT 85,
  tells_price boolean NOT NULL DEFAULT true,
  discusses_discount boolean NOT NULL DEFAULT false,
  tone text NOT NULL DEFAULT 'friendly' CHECK (tone IN ('friendly', 'formal')),
  reply_in_customer_language boolean NOT NULL DEFAULT true,
  off_hours_mode text NOT NULL DEFAULT 'reply' CHECK (off_hours_mode IN ('reply', 'note', 'silent')),
  operator_quiet_minutes integer NOT NULL DEFAULT 30,
  nudge_hours integer NOT NULL DEFAULT 24,
  followup_sms_enabled boolean NOT NULL DEFAULT false,
  followup_sms_template uuid,
  silent_days integer NOT NULL DEFAULT 7,
  extra_instructions text NOT NULL DEFAULT '',
  backfill jsonb,
  changed_by uuid REFERENCES users (id) ON DELETE SET NULL,
  changed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- AI tayyorlagan javoblar: tasdiq kutadi (proposed) → yuborildi / tahrirlab yuborildi / rad etildi
CREATE TABLE social_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  channel text NOT NULL,
  incoming text NOT NULL DEFAULT '',
  text text NOT NULL,
  confidence integer,
  status text NOT NULL DEFAULT 'proposed'
    CHECK (status IN ('proposed', 'sent', 'edited', 'rejected', 'failed')),
  auto boolean NOT NULL DEFAULT false,
  verdict boolean,
  verdict_reason text NOT NULL DEFAULT '',
  decided_by uuid REFERENCES users (id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX social_replies_org_idx ON social_replies (organization_id, status, created_at DESC);

-- Izoh avtomati: post ostidagi izohda kalit so'z bo'lsa — izohga javob, Direct'ga xabar va lid
CREATE TABLE comment_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  posts jsonb NOT NULL DEFAULT '[]',
  keywords jsonb NOT NULL DEFAULT '[]',
  reply_mode text NOT NULL DEFAULT 'template' CHECK (reply_mode IN ('template', 'ai')),
  reply_text text NOT NULL DEFAULT '',
  dm_text text NOT NULL DEFAULT '',
  open_lead boolean NOT NULL DEFAULT true,
  telegram_link boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comment_rules_org_idx ON comment_rules (organization_id, created_at);
