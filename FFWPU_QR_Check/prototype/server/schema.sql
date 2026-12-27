-- FFWPU QR attendance: Cloudflare D1 (SQLite) schema, version 2.
-- Apply once to a NEW database:
--   npx wrangler d1 execute ffwpu-qr-check --remote --file=schema.sql
-- An existing version-1 prototype database must instead run
-- migrations/0002_events_approval.sql once (this file will NOT add the
-- new columns to tables that already exist).
-- This file contains no personal data and no secrets.
-- All timestamps are ISO 8601 UTC text, e.g. 2026-12-18T09:00:00.000Z.
-- Personal-data minimisation: no free-text notes column is provided on purpose.

PRAGMA foreign_keys = ON;

-- Staff who may sign in through Cloudflare Access.
-- Access proves identity (email); this table decides authorisation (role).
-- An email that passes Access but is not listed here gets no API access.
-- Rows are deactivated (is_active = 0), never hard-deleted, so audit-log
-- and check-in references stay intact.
CREATE TABLE IF NOT EXISTS staff_users (
  id TEXT PRIMARY KEY,
  email_lower TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'scanner')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Venues (장소). Address is a public venue address, not personal data.
CREATE TABLE IF NOT EXISTS venues (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  created_by_staff_id TEXT REFERENCES staff_users (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

-- Events (행사). capacity NULL means unlimited. When approved visitors
-- reach capacity, further approvals become 'waitlisted' (대기) and are
-- promoted in registration order when a slot frees up.
-- check_in_open / registration_open are per-event switches; flip them
-- through the API instead of redeploying the Worker.
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  venue_id TEXT REFERENCES venues (id),
  name TEXT NOT NULL,
  starts_at TEXT,
  ends_at TEXT,
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  check_in_open INTEGER NOT NULL DEFAULT 0 CHECK (check_in_open IN (0, 1)),
  registration_open INTEGER NOT NULL DEFAULT 0 CHECK (registration_open IN (0, 1)),
  created_by_staff_id TEXT REFERENCES staff_users (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_events_starts_at
  ON events (starts_at);
CREATE INDEX IF NOT EXISTS idx_events_venue_id
  ON events (venue_id);

-- Visitors / attendees. birth_date and phone are optional and nullable:
-- collect them only when the stated purpose really needs them.
-- Prefer birth year / age band over a full birth date where possible
-- (see README.md, "개인정보 최소 수집").
--
-- status flow: pending (승인 대기, self-registration)
--            -> approved (승인, claim code / QR pass may be issued)
--            -> waitlisted (정원 초과 대기, auto-promoted in order)
--            -> rejected (반려)
-- Manager-created visitors start approved (or waitlisted if full).
--
-- Deletion is two-stage:
--   1. DELETE  = soft delete (deleted_at set, passes/codes revoked).
--                The row can be restored by the owner (복구).
--   2. anonymise = personal fields erased permanently (익명화/파기).
--                Attendance rows remain for counts. Not reversible.
-- Keep the gap between 1 and 2 within your stated retention period.
CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,
  event_id TEXT REFERENCES events (id),
  display_name TEXT NOT NULL,
  birth_date TEXT,
  phone TEXT,
  -- HMAC-SHA256 of the normalised phone number, for duplicate checks only.
  -- NULL when the IP_HASH_PEPPER secret is not configured.
  phone_hash TEXT,
  status TEXT NOT NULL DEFAULT 'approved'
    CHECK (status IN ('pending', 'approved', 'waitlisted', 'rejected')),
  approved_at TEXT,
  approved_by_staff_id TEXT REFERENCES staff_users (id),
  waitlisted_at TEXT,
  consent_privacy_at TEXT NOT NULL,
  privacy_notice_version TEXT NOT NULL,
  created_by_staff_id TEXT REFERENCES staff_users (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  anonymised_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_visitors_display_name
  ON visitors (display_name);
CREATE INDEX IF NOT EXISTS idx_visitors_phone_hash
  ON visitors (phone_hash);
CREATE INDEX IF NOT EXISTS idx_visitors_deleted_at
  ON visitors (deleted_at);
CREATE INDEX IF NOT EXISTS idx_visitors_event_status_created
  ON visitors (event_id, status, created_at);

-- One-time codes a manager hands to an approved visitor so the visitor can
-- claim a QR pass. Only the SHA-256 hash of the code is stored.
CREATE TABLE IF NOT EXISTS claim_codes (
  id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL REFERENCES visitors (id),
  event_id TEXT NOT NULL,
  code_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  revoked_at TEXT,
  created_by_staff_id TEXT REFERENCES staff_users (id),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_claim_codes_visitor_id
  ON claim_codes (visitor_id);
CREATE INDEX IF NOT EXISTS idx_claim_codes_expires_at
  ON claim_codes (expires_at);

-- QR passes. Only the SHA-256 hash of the opaque QR token is stored,
-- so a database leak does not leak usable QR codes.
CREATE TABLE IF NOT EXISTS passes (
  id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL REFERENCES visitors (id),
  event_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  issued_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  last_used_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_passes_visitor_event
  ON passes (visitor_id, event_id);
CREATE INDEX IF NOT EXISTS idx_passes_expires_at
  ON passes (expires_at);

-- One check-in per visitor per event. idempotency_key lets a scanner
-- safely retry the same scan after a network failure.
CREATE TABLE IF NOT EXISTS check_ins (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL,
  visitor_id TEXT NOT NULL REFERENCES visitors (id),
  pass_id TEXT REFERENCES passes (id),
  scanner_staff_id TEXT NOT NULL REFERENCES staff_users (id),
  idempotency_key TEXT NOT NULL UNIQUE,
  checked_in_at TEXT NOT NULL,
  UNIQUE (event_id, visitor_id)
);

CREATE INDEX IF NOT EXISTS idx_check_ins_event_checked_in_at
  ON check_ins (event_id, checked_in_at);

-- Append-only at the application level (the Worker never updates or
-- deletes these rows). D1 itself cannot guarantee immutability, so
-- export this table periodically if tamper evidence matters.
-- details_json holds field NAMES only, never personal values.
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_type TEXT NOT NULL CHECK (actor_type IN ('staff', 'visitor', 'system')),
  actor_id TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details_json TEXT,
  -- HMAC-SHA256 of the client IP (never the raw IP). NULL without pepper.
  ip_hash TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON audit_logs (created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor
  ON audit_logs (actor_type, actor_id, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target
  ON audit_logs (target_type, target_id, created_at);

-- Fixed-window rate-limit counters. bucket_key is a hash, never a raw IP.
-- Rows are short-lived; delete expired rows on a schedule (see DEPLOY.md).
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  window_start TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_expires_at
  ON rate_limit_buckets (expires_at);
