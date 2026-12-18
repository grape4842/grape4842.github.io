-- =====================================================================
-- QR 출석 플랫폼 Cloudflare D1 (SQLite) 스키마
-- 보안 원칙:
-- 1. 관리자 비밀번호는 PBKDF2-SHA256(솔트 포함)으로만 저장
-- 2. 세션·기기·스캐너·1회용 코드는 SHA-256 해시만 저장 (원문 미보관)
-- 3. 감사 로그에는 개인정보 원문을 남기지 않음
-- =====================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS organizations (
  id                     TEXT PRIMARY KEY,
  name                   TEXT NOT NULL,
  logo_url               TEXT,
  theme_hex              TEXT NOT NULL DEFAULT '#b03a9d',
  accessible_bg_hex      TEXT NOT NULL DEFAULT '#8e277e',
  accessible_fg_hex      TEXT NOT NULL DEFAULT '#ffffff',
  app_icon_preset        TEXT NOT NULL DEFAULT 'rounded',
  welcome_template_json  TEXT NOT NULL DEFAULT '{}',
  field_schemas_json     TEXT NOT NULL DEFAULT '[]',
  terminology_json       TEXT NOT NULL DEFAULT '{"member_noun":"식구","org_noun":"교회"}',
  seasonal_themes_json   TEXT NOT NULL DEFAULT '[]',
  stamp_designs_json     TEXT NOT NULL DEFAULT '[]',
  max_passes_per_device  INTEGER NOT NULL DEFAULT 4 CHECK (max_passes_per_device BETWEEN 1 AND 10),
  duplicate_scan_minutes INTEGER NOT NULL DEFAULT 30 CHECK (duplicate_scan_minutes BETWEEN 0 AND 1440),
  privacy_policy_version TEXT NOT NULL DEFAULT '2026-12-01',
  created_at             TEXT NOT NULL,
  updated_at             TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_users (
  id              TEXT PRIMARY KEY,
  org_id          TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  display_name    TEXT NOT NULL,
  role            TEXT NOT NULL DEFAULT 'scanner' CHECK (role IN ('owner', 'manager', 'scanner')),
  password_salt   TEXT NOT NULL,
  password_hash   TEXT NOT NULL,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  UNIQUE (org_id, email)
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash    TEXT PRIMARY KEY,
  admin_id      TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role          TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'scanner')),
  expires_at    TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  last_seen_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS admin_sessions_exp_idx ON admin_sessions (expires_at);

CREATE TABLE IF NOT EXISTS scanner_devices (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  token_hash    TEXT NOT NULL UNIQUE,
  paired_by     TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  paired_at     TEXT NOT NULL,
  last_seen_at  TEXT,
  revoked_at    TEXT
);
CREATE INDEX IF NOT EXISTS scanner_devices_org_idx ON scanner_devices (org_id, revoked_at);

CREATE TABLE IF NOT EXISTS device_pair_codes (
  code_hash     TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  device_name   TEXT NOT NULL,
  created_by    TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  expires_at    TEXT NOT NULL,
  used_at       TEXT
);
CREATE INDEX IF NOT EXISTS device_pair_codes_exp_idx ON device_pair_codes (expires_at);

CREATE TABLE IF NOT EXISTS visitors (
  id                     TEXT PRIMARY KEY,
  org_id                 TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  qr_token               TEXT NOT NULL UNIQUE,
  qr_token_issued_at     TEXT NOT NULL,
  profile_data_json      TEXT NOT NULL DEFAULT '{}',
  preferred_locale       TEXT NOT NULL DEFAULT 'ko' CHECK (preferred_locale IN ('ko', 'en', 'ja', 'zh-TW', 'zh-CN', 'fil')),
  attendance_count       INTEGER NOT NULL DEFAULT 0,
  last_checked_in_at     TEXT,
  contact_phone          TEXT,
  contact_phone_alt      TEXT,
  contact_note           TEXT,
  birth_date             TEXT,
  family_id              TEXT,
  family_relation        TEXT,
  stamp_id               TEXT,
  approval_status        TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('approved', 'pending')),
  approval_reason        TEXT CHECK (approval_reason IS NULL OR approval_reason IN ('self', 'minor')),
  approved_by            TEXT,
  approved_at            TEXT,
  deletion_requested_at  TEXT,
  created_at             TEXT NOT NULL,
  updated_at             TEXT NOT NULL,
  deleted_at             TEXT
);
CREATE INDEX IF NOT EXISTS visitors_org_active_idx ON visitors (org_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS visitors_trash_idx ON visitors (org_id, deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS visitors_family_idx ON visitors (org_id, family_id) WHERE family_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS visitor_devices (
  id                 TEXT PRIMARY KEY,
  visitor_id         TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  org_id             TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  device_id          TEXT NOT NULL,
  device_token_hash  TEXT NOT NULL UNIQUE,
  platform           TEXT NOT NULL CHECK (platform IN ('android', 'ios', 'web')),
  device_model       TEXT,
  device_name        TEXT,
  os_version         TEXT,
  app_version        TEXT,
  push_token         TEXT,
  last_seen_at       TEXT,
  bound_at           TEXT NOT NULL,
  revoked_at         TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS visitor_devices_active_uq ON visitor_devices (visitor_id, device_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS visitor_devices_device_idx ON visitor_devices (device_id) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS pass_claims (
  code_hash     TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  visitor_id    TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  created_by    TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  expires_at    TEXT NOT NULL,
  used_at       TEXT
);
CREATE INDEX IF NOT EXISTS pass_claims_visitor_idx ON pass_claims (visitor_id) WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS places (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  place_token   TEXT NOT NULL UNIQUE,
  rotating_qr   INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS places_org_idx ON places (org_id);

CREATE TABLE IF NOT EXISTS event_schedules (
  id               TEXT PRIMARY KEY,
  org_id           TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  weekday          INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time       TEXT NOT NULL,
  end_time         TEXT NOT NULL,
  grace_before_min INTEGER NOT NULL DEFAULT 60,
  grace_after_min  INTEGER NOT NULL DEFAULT 30,
  place_id         TEXT REFERENCES places(id) ON DELETE SET NULL,
  stamp_id         TEXT,
  companion_group  TEXT,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS event_schedules_org_idx ON event_schedules (org_id);

CREATE TABLE IF NOT EXISTS attendance_events (
  id           TEXT PRIMARY KEY,
  org_id       TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  starts_at    TEXT NOT NULL,
  ends_at      TEXT,
  place_id     TEXT REFERENCES places(id) ON DELETE SET NULL,
  schedule_id  TEXT REFERENCES event_schedules(id) ON DELETE SET NULL,
  stamp_id     TEXT
);
CREATE INDEX IF NOT EXISTS attendance_events_org_time_idx ON attendance_events (org_id, starts_at DESC);

CREATE TABLE IF NOT EXISTS attendance_logs (
  id                  TEXT PRIMARY KEY,
  org_id              TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  visitor_id          TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  event_id            TEXT REFERENCES attendance_events(id) ON DELETE SET NULL,
  scanned_by          TEXT,
  checked_in_at       TEXT NOT NULL,
  method              TEXT NOT NULL DEFAULT 'scanner' CHECK (method IN ('scanner', 'place_qr')),
  stamp_id            TEXT,
  snapshot_data_json  TEXT NOT NULL DEFAULT '{}'
);
CREATE INDEX IF NOT EXISTS attendance_logs_visitor_idx ON attendance_logs (visitor_id, checked_in_at DESC);
CREATE INDEX IF NOT EXISTS attendance_logs_org_time_idx ON attendance_logs (org_id, checked_in_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS attendance_logs_event_once_uq ON attendance_logs (event_id, visitor_id) WHERE event_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS consents (
  id              TEXT PRIMARY KEY,
  visitor_id      TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  consent_type    TEXT NOT NULL CHECK (consent_type IN ('personal_info', 'sensitive_info', 'guardian')),
  policy_version  TEXT NOT NULL,
  agreed_at       TEXT NOT NULL,
  collected_by    TEXT,
  withdrawn_at    TEXT
);
CREATE INDEX IF NOT EXISTS consents_visitor_idx ON consents (visitor_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_id      TEXT,
  actor_name    TEXT NOT NULL,
  action        TEXT NOT NULL,
  target_label  TEXT NOT NULL,
  target_id     TEXT,
  detail        TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_logs_org_time_idx ON audit_logs (org_id, created_at DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  limit_key         TEXT PRIMARY KEY,
  count             INTEGER NOT NULL DEFAULT 0,
  window_started_at INTEGER NOT NULL,
  locked_until      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS rate_limits_window_idx ON rate_limits (window_started_at);
