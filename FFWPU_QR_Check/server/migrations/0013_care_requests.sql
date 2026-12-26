-- 이 기기에만 남던 관리자 기능을 서버에 저장합니다. 기존 자료는 그대로 두고 더하기만 합니다.

-- 심방 신청
CREATE TABLE IF NOT EXISTS visit_requests (
  id               TEXT PRIMARY KEY,
  org_id           TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  visitor_id       TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  visit_date       TEXT NOT NULL,
  memo             TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done')),
  created_by_name  TEXT NOT NULL,
  created_at       TEXT NOT NULL,
  done_at          TEXT
);
CREATE INDEX IF NOT EXISTS visit_requests_org_idx ON visit_requests (org_id, created_at DESC);

-- 출석 취소 신청. 승인하면 그날(한국 시각) 출석 기록을 지우고 횟수를 뺍니다.
CREATE TABLE IF NOT EXISTS attendance_cancel_requests (
  id                 TEXT PRIMARY KEY,
  org_id             TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  visitor_id         TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  cancel_date        TEXT NOT NULL,
  reason             TEXT NOT NULL,
  status             TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  removed_logs_json  TEXT NOT NULL DEFAULT '[]',
  requested_by_name  TEXT NOT NULL,
  decided_by_name    TEXT,
  decided_at         TEXT,
  created_at         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS attendance_cancel_requests_org_idx ON attendance_cancel_requests (org_id, created_at DESC);

-- 어린이 보호자 확인. 전화번호는 끝 4자리만 남깁니다.
CREATE TABLE IF NOT EXISTS guardian_checks (
  id               TEXT PRIMARY KEY,
  org_id           TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  visitor_id       TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  guardian_name    TEXT NOT NULL,
  phone_last4      TEXT NOT NULL,
  checked_by_name  TEXT NOT NULL,
  created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS guardian_checks_org_idx ON guardian_checks (org_id, created_at DESC);

-- 새 식구 정착 단계(비어 있으면 아직 정하지 않음), 전화번호 표시 수준
ALTER TABLE visitors ADD COLUMN care_stage TEXT;
ALTER TABLE organizations ADD COLUMN phone_masking TEXT NOT NULL DEFAULT 'partial';
