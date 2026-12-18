-- Upgrade an EXISTING version-1 prototype database to version 2.
-- Run ONCE, only if schema.sql (v1) was already applied:
--   npx wrangler d1 execute ffwpu-qr-check --remote \
--     --file=migrations/0002_events_approval.sql
-- A brand-new database should use schema.sql instead; do not run both.
-- Back up first: npx wrangler d1 export ffwpu-qr-check --remote --output=backup.sql

PRAGMA foreign_keys = ON;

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

CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events (starts_at);
CREATE INDEX IF NOT EXISTS idx_events_venue_id ON events (venue_id);

-- Existing visitors were manager-created and immediately usable,
-- so the 'approved' default preserves their behaviour.
ALTER TABLE visitors ADD COLUMN event_id TEXT REFERENCES events (id);
ALTER TABLE visitors ADD COLUMN status TEXT NOT NULL DEFAULT 'approved'
  CHECK (status IN ('pending', 'approved', 'waitlisted', 'rejected'));
ALTER TABLE visitors ADD COLUMN approved_at TEXT;
ALTER TABLE visitors ADD COLUMN approved_by_staff_id TEXT REFERENCES staff_users (id);
ALTER TABLE visitors ADD COLUMN waitlisted_at TEXT;
ALTER TABLE visitors ADD COLUMN anonymised_at TEXT;

CREATE INDEX IF NOT EXISTS idx_visitors_event_status_created
  ON visitors (event_id, status, created_at);
