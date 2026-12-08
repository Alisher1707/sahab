-- Marketing → Postlar: Sahabdan tayyorlanadigan va tarmoqlarga (Telegram kanal, Instagram,
-- Facebook sahifa, YouTube) joylanadigan postlar, ularning mediasi va har tarmoqdagi natijasi.
CREATE TABLE marketing_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  -- Odam o'qiydigan raqam: "Post 12"
  number integer NOT NULL,
  kind text NOT NULL DEFAULT 'post' CHECK (kind IN ('post', 'carousel', 'reel', 'story')),
  text text NOT NULL DEFAULT '',
  -- { "telegram": "...", "instagram": "..." } — tarmoqqa alohida matn
  network_texts jsonb NOT NULL DEFAULT '{}',
  networks text[] NOT NULL DEFAULT '{}',
  goal text,
  course_id uuid REFERENCES courses (id) ON DELETE SET NULL,
  branch_id uuid REFERENCES branches (id) ON DELETE SET NULL,
  template_id uuid,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'publishing', 'processing', 'published', 'partial', 'failed')),
  scheduled_at timestamptz,
  published_at timestamptz,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (organization_id, number)
);
CREATE INDEX marketing_posts_org_idx ON marketing_posts (organization_id, deleted_at);
CREATE INDEX marketing_posts_due_idx ON marketing_posts (scheduled_at) WHERE status = 'scheduled';

CREATE TABLE marketing_post_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES marketing_posts (id) ON DELETE CASCADE,
  file_path text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('image', 'video')),
  mime text NOT NULL,
  size bigint NOT NULL,
  original_name text,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX marketing_post_media_post_idx ON marketing_post_media (post_id, sort);

-- Har tarmoqqa joylash natijasi
CREATE TABLE marketing_post_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES marketing_posts (id) ON DELETE CASCADE,
  network text NOT NULL CHECK (network IN ('telegram', 'instagram', 'facebook', 'youtube')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'published', 'failed')),
  external_id text,
  external_url text,
  error text,
  metrics jsonb NOT NULL DEFAULT '{}',
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (post_id, network)
);

-- Post matni shablonlari (hodisa turi bo'yicha — Sahab takliflari shulardan tuziladi)
CREATE TABLE marketing_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name text NOT NULL,
  event_kind text NOT NULL DEFAULT 'manual',
  text_template text NOT NULL,
  -- { layout: announce | result | holiday | offer | plain }
  image_style jsonb NOT NULL DEFAULT '{}',
  networks text[] NOT NULL DEFAULT '{instagram,telegram}',
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX marketing_templates_org_idx ON marketing_templates (organization_id);

-- Brend to'plami: AI rasm va matn uslubi
CREATE TABLE marketing_brand (
  organization_id uuid PRIMARY KEY REFERENCES organizations (id) ON DELETE CASCADE,
  logo_path text,
  primary_color text NOT NULL DEFAULT '#0068ff',
  secondary_color text NOT NULL DEFAULT '#f59e0b',
  font text NOT NULL DEFAULT 'Inter',
  tone text NOT NULL DEFAULT '',
  updated_by uuid REFERENCES users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Sahab takliflari (yangi guruh, bayram) — rad etilganlari qayta chiqmaydi
CREATE TABLE marketing_suggestion_dismissals (
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  key text NOT NULL,
  dismissed_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, key)
);
