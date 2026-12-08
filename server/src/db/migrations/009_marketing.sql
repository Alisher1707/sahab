-- Marketing: lid manbalari va atributsiya, reklama kabinetlari/kampaniyalar, qo'lda xarajat,
-- havola va QR (bosishlar), marketing sozlamalari (tavsiya bonusi, 5 daqiqa qoidasi ...)

-- Lid manbalari (prod sales/lead-sources): kanal bo'yicha guruhlanadi
CREATE TABLE lead_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  channel text NOT NULL DEFAULT 'other',
  is_active boolean NOT NULL DEFAULT true,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lead_sources_org_idx ON lead_sources (organization_id);

-- Meta reklama kabinetlari (sinxronlashdan keladi, `is_active` — Ulash sahifasida yoqiladi)
CREATE TABLE ad_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  platform text NOT NULL DEFAULT 'meta',
  external_id text NOT NULL,
  name text NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  timezone text,
  account_status integer,
  is_active boolean NOT NULL DEFAULT false,
  last_synced_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, platform, external_id)
);

CREATE TABLE ad_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  ad_account_id uuid REFERENCES ad_accounts (id) ON DELETE CASCADE,
  external_id text,
  name text NOT NULL,
  objective text,
  status text NOT NULL DEFAULT 'ACTIVE',
  daily_budget numeric(14, 2),
  started_at timestamptz,
  stopped_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ad_campaigns_org_idx ON ad_campaigns (organization_id);

CREATE TABLE ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES ad_campaigns (id) ON DELETE CASCADE,
  external_id text,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE',
  thumbnail_url text,
  body text,
  title text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ads_campaign_idx ON ads (campaign_id);

-- Kunlik ko'rsatkichlar (Meta insights): kampaniya yoki e'lon darajasida
CREATE TABLE ad_insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES ad_campaigns (id) ON DELETE CASCADE,
  ad_id uuid REFERENCES ads (id) ON DELETE CASCADE,
  date date NOT NULL,
  spend numeric(14, 2) NOT NULL DEFAULT 0,
  impressions integer NOT NULL DEFAULT 0,
  clicks integer NOT NULL DEFAULT 0,
  reach integer NOT NULL DEFAULT 0,
  leads_meta integer NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX ad_insights_uniq ON ad_insights (campaign_id, COALESCE(ad_id, campaign_id), date);

-- Havola va QR (prod marketing/links): qisqa havola `/l/:code`
CREATE TABLE tracked_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  placement text NOT NULL DEFAULT 'banner',
  placement_note text NOT NULL DEFAULT '',
  target_kind text NOT NULL DEFAULT 'url'
    CHECK (target_kind IN ('telegram_bot', 'website_form', 'landing', 'instagram', 'url')),
  target_url text NOT NULL DEFAULT '',
  source_id uuid REFERENCES lead_sources (id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branches (id) ON DELETE SET NULL,
  campaign_id uuid REFERENCES ad_campaigns (id) ON DELETE SET NULL,
  ad_id uuid REFERENCES ads (id) ON DELETE SET NULL,
  -- O'quvchining tavsiya havolasi (referral)
  referrer_student_id uuid REFERENCES students (id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX tracked_links_org_idx ON tracked_links (organization_id) WHERE deleted_at IS NULL;

CREATE TABLE link_clicks (
  id bigserial PRIMARY KEY,
  link_id uuid NOT NULL REFERENCES tracked_links (id) ON DELETE CASCADE,
  visitor text,
  user_agent text,
  referer text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX link_clicks_link_idx ON link_clicks (link_id, created_at);

-- Lidlar (prod sales/leads): Marketing uchun atributsiya maydonlari bilan.
-- Sotuv bo'limi (doska, bosqichlar) shu jadvalga quriladi.
CREATE TABLE leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branches (id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone_number text,
  stage_id uuid REFERENCES lead_stages (id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'won', 'lost')),
  course_id uuid REFERENCES courses (id) ON DELETE SET NULL,
  source_id uuid REFERENCES lead_sources (id) ON DELETE SET NULL,
  -- Atributsiya: qayerdan kelgan
  channel text,
  attribution_kind text,
  attribution_confidence integer,
  campaign_id uuid REFERENCES ad_campaigns (id) ON DELETE SET NULL,
  ad_id uuid REFERENCES ads (id) ON DELETE SET NULL,
  link_id uuid REFERENCES tracked_links (id) ON DELETE SET NULL,
  referrer_student_id uuid REFERENCES students (id) ON DELETE SET NULL,
  utm jsonb NOT NULL DEFAULT '{}',
  region text,
  city text,
  -- Voronka natijalari: sinov darsi va birinchi to'lov
  student_id uuid REFERENCES students (id) ON DELETE SET NULL,
  trial_at timestamptz,
  paid_at timestamptz,
  paid_amount bigint,
  lost_reason text,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX leads_org_created_idx ON leads (organization_id, created_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX leads_campaign_idx ON leads (campaign_id) WHERE campaign_id IS NOT NULL;
CREATE INDEX leads_link_idx ON leads (link_id) WHERE link_id IS NOT NULL;

-- Qo'lda kiritilgan xarajat (Meta o'qiy olmaydigan kanallar)
CREATE TABLE manual_spend (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  channel text NOT NULL,
  date_from date NOT NULL,
  date_to date NOT NULL,
  amount bigint NOT NULL CHECK (amount > 0),
  note text NOT NULL DEFAULT '',
  campaign_id uuid REFERENCES ad_campaigns (id) ON DELETE SET NULL,
  link_id uuid REFERENCES tracked_links (id) ON DELETE SET NULL,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (date_to >= date_from)
);
CREATE INDEX manual_spend_org_idx ON manual_spend (organization_id, date_from);

-- Marketing sozlamalari (markaz bo'yicha bitta qator)
CREATE TABLE marketing_settings (
  organization_id uuid PRIMARY KEY REFERENCES organizations (id) ON DELETE CASCADE,
  settings jsonb NOT NULL DEFAULT '{}',
  updated_by uuid REFERENCES users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Tashqi ulanishlar holati (Meta, Telegram kanal, YouTube): tokenlar faqat serverda
CREATE TABLE marketing_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('meta', 'telegram_channel', 'youtube')),
  external_id text,
  name text,
  username text,
  picture_url text,
  data jsonb NOT NULL DEFAULT '{}',
  secret text,
  connected_by uuid REFERENCES users (id) ON DELETE SET NULL,
  connected_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, provider, external_id)
);
