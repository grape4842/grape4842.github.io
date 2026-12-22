-- 식구님 본인 정보 수정 요청: 관리자가 승인해야 실제 정보에 반영됩니다.
-- 한 식구에 대기 중 요청은 하나만 둡니다(새로 보내면 앞의 대기 요청은 취소).
CREATE TABLE IF NOT EXISTS visitor_change_requests (
  id               TEXT PRIMARY KEY,
  org_id           TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  visitor_id       TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  changes_json     TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'canceled')),
  decided_by       TEXT,
  decided_by_name  TEXT,
  decided_at       TEXT,
  reject_reason    TEXT,
  created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS visitor_change_requests_status_idx ON visitor_change_requests (org_id, status, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS visitor_change_requests_one_pending ON visitor_change_requests (visitor_id) WHERE status = 'pending';
