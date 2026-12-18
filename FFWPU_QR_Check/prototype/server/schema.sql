-- FFWPU QR attendance prototype: Cloudflare D1 (SQLite) schema
-- Apply once to a NEW database. This file contains no personal data and no secrets.
-- All timestamps are ISO 8601 UTC text, e.g. 2026-12-18T09:00:00.000Z.
-- Personal-data minimisation: no free-text notes column is provided on purpose.

PRAGMA foreign_keys = ON;

-- Staff who may sign in through Cloudflare Access.
-- Access proves identity (email); this table decides authorisation (role).
-- An email that passes Access but is not listed here gets no API access.
CREATE TABLE IF NOT EXISTS staff_users (
  id TEXT PRIMARY KEY,
  email_lower TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'scanner')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Visitors / attendees. birth_date and phone are optional and nullable:
-- collect them only when the stated purpose really needs them.
-- Prefer birth year / age band over a full birth date where possible
-- (see README.md, "개인정보 최소 수집").
CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  birth_date TEXT,
  phone TEXT,
  -- HMAC-SHA256 of the normalised phone number, for duplicate checks only.
  -- NULL when the IP_HASH_PEPPER secret is not configured.
  phone_hash TEXT,
  consent_privacy_at TEXT NOT NULL,
  privacy_notice_version TEXT NOT NULL,
  created_by_staff_id TEXT REFERENCES staff_users (id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  -- Set on DELETE: the row is anonymised, not hard-deleted, so that
  -- attendance counts stay intact while personal data is erased.
  deleted_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_visitors_display_name
  ON visitors (display_name);
CREATE INDEX IF NOT EXISTS idx_visitors_phone_hash
  ON visitors (phone_hash);
CREATE INDEX IF NOT EXISTS idx_visitors_deleted_at
  ON visitors (deleted_at);

-- One-time codes a manager hands to a visitor so the visitor can claim
-- a QR pass. Only the SHA-256 hash of the code is stored.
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
-- Rows are short-lived; delete expired rows on a schedule (see README.md).
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  window_start TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_buckets_expires_at
  ON rate_limit_buckets (expires_at);
