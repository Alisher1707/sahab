-- HR → Davomat (prod /hr/davomat): xodimlar va ustozlarning kelish-ketishi.
-- Odam kaliti (person_key): ustoz — 't.<teachers.id>', xodim — 'u.<users.id>'.

CREATE TABLE dv_settings (
  organization_id uuid PRIMARY KEY REFERENCES organizations (id) ON DELETE CASCADE,
  teacher_before integer NOT NULL DEFAULT 10,
  teacher_gap integer NOT NULL DEFAULT 90,
  teacher_out_required boolean NOT NULL DEFAULT false,
  teacher_empty_groups boolean NOT NULL DEFAULT false,
  late_grace integer NOT NULL DEFAULT 5,
  -- Markaz jadvali: o'z jadvali berilmagan xodimlar shu bo'yicha kutiladi (1 — dushanba ... 7 — yakshanba)
  center_days smallint[] NOT NULL DEFAULT '{1,2,3,4,5,6}',
  center_start time,
  center_end time,
  bot_token text,
  bot_username text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Odamning ish vaqti: usul va (ixtiyoriy) o'z jadvali
CREATE TABLE dv_work (
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  person_key text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('lessons', 'schedule', 'free', 'hours')),
  own_schedule boolean NOT NULL DEFAULT false,
  days smallint[] NOT NULL DEFAULT '{}',
  start_time time,
  end_time time,
  hours_norm numeric(4, 1),
  updated_by uuid REFERENCES users (id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, person_key)
);

-- Kelish / ketish belgilari (bot, kiosk yoki qo'lda)
CREATE TABLE dv_punches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  person_key text NOT NULL,
  branch_id uuid REFERENCES branches (id) ON DELETE SET NULL,
  date date NOT NULL,
  kind text NOT NULL CHECK (kind IN ('in', 'out')),
  at timestamptz NOT NULL,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('bot', 'kiosk', 'manual')),
  trust text NOT NULL DEFAULT 'trusted' CHECK (trust IN ('trusted', 'suspicious')),
  review text NOT NULL DEFAULT 'none' CHECK (review IN ('none', 'approved', 'rejected')),
  note text NOT NULL DEFAULT '',
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX dv_punches_day_idx ON dv_punches (organization_id, date, person_key);

-- Dam kunlari (kunlik beriladi)
CREATE TABLE dv_day_offs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  person_key text NOT NULL,
  date date NOT NULL,
  swap_date date,
  note text NOT NULL DEFAULT '',
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, person_key, date)
);

-- Bir kunga ish vaqti o'zgarishi (uzrli kechikish): eski → yangi vaqt
CREATE TABLE dv_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  person_key text NOT NULL,
  date date NOT NULL,
  old_start time,
  new_start time NOT NULL,
  new_end time,
  reason text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  granted_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, person_key, date)
);

-- Ish joylari (filial nuqtasi va radius) — bot joylashuvni shu bilan tekshiradi
CREATE TABLE dv_places (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  branch_id uuid REFERENCES branches (id) ON DELETE CASCADE,
  name text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  radius integer NOT NULL DEFAULT 150,
  created_at timestamptz NOT NULL DEFAULT now()
);
