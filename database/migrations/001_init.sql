CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username varchar(80) UNIQUE,
  password_hash text,
  role varchar(30) NOT NULL CHECK (role IN ('SUPER_ADMIN','ADMIN','OPERATOR','VIEWER','CAPTAIN','DRIVER','MOBILE')),
  active boolean NOT NULL DEFAULT true,
  must_change_password boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS drivers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  driver_code varchar(8) UNIQUE NOT NULL,
  name varchar(120) NOT NULL,
  phone_hash text NOT NULL,
  phone_last4 varchar(4),
  driver_type varchar(20) NOT NULL CHECK (driver_type IN ('FORMAL','CAPTAIN','MOBILE')),
  note text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region varchar(40) NOT NULL,
  district varchar(40) NOT NULL,
  name varchar(160) NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(region, district, name)
);

CREATE TABLE IF NOT EXISTS store_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  code varchar(30) NOT NULL,
  label varchar(80) NOT NULL,
  arrival_time time,
  required_drivers integer NOT NULL DEFAULT 0 CHECK (required_drivers >= 0),
  captain_driver_id uuid REFERENCES drivers(id) ON DELETE SET NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(store_id, code)
);

CREATE TABLE IF NOT EXISTS driver_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  shift_id uuid NOT NULL REFERENCES store_shifts(id) ON DELETE RESTRICT,
  starts_on date NOT NULL DEFAULT CURRENT_DATE,
  ends_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on IS NULL OR ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS idx_driver_bindings_current ON driver_bindings(driver_id, starts_on DESC, ends_on);

CREATE TABLE IF NOT EXISTS schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  shift_id uuid REFERENCES store_shifts(id) ON DELETE RESTRICT,
  work_date date NOT NULL,
  status varchar(20) NOT NULL CHECK (status IN ('WORK','REST','SUPPORT')),
  source varchar(30) NOT NULL CHECK (source IN ('DRIVER_APP','MOBILE_APP','MANUAL','IMPORT')),
  version integer NOT NULL DEFAULT 1,
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(driver_id, work_date)
);
CREATE INDEX IF NOT EXISTS idx_schedules_date_shift ON schedules(work_date, shift_id);
CREATE INDEX IF NOT EXISTS idx_schedules_driver_date ON schedules(driver_id, work_date);

CREATE TABLE IF NOT EXISTS mobile_quotas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id uuid NOT NULL REFERENCES store_shifts(id) ON DELETE CASCADE,
  work_date date NOT NULL,
  slots integer NOT NULL CHECK (slots >= 0),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(shift_id, work_date)
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  work_date date NOT NULL,
  actual_shift_id uuid REFERENCES store_shifts(id) ON DELETE SET NULL,
  raw_store_name varchar(200),
  source varchar(40) NOT NULL DEFAULT 'MANUAL_IMPORT',
  arrived_at timestamptz,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(driver_id, work_date, source)
);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records(work_date);

CREATE TABLE IF NOT EXISTS system_settings (
  key varchar(80) PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action varchar(80) NOT NULL,
  entity_type varchar(80) NOT NULL,
  entity_id varchar(120),
  before_data jsonb,
  after_data jsonb,
  request_id varchar(80),
  ip varchar(80),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash char(64) PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id, expires_at);

INSERT INTO system_settings(key, value)
VALUES
 ('driver_scheduling_open', 'true'::jsonb),
 ('mobile_reservation_open', 'true'::jsonb),
 ('driver_lock_days', '7'::jsonb),
 ('next_month_open_day', '20'::jsonb)
ON CONFLICT (key) DO NOTHING;
