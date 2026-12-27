-- 새 휴대폰 연결을 세 가지(Google·카카오, 옮기기 코드, 담당자 확인)로만 하게 합니다.
-- 이름·생년월일만으로 바로 연결하던 방식은 없앴습니다.

-- 식구 본인이 연결한 Google·카카오 계정의 고유번호. 이메일·이름은 저장하지 않습니다.
ALTER TABLE visitors ADD COLUMN google_sub TEXT;
ALTER TABLE visitors ADD COLUMN kakao_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS visitors_google_sub_idx ON visitors (org_id, google_sub) WHERE google_sub IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS visitors_kakao_id_idx ON visitors (org_id, kakao_id) WHERE kakao_id IS NOT NULL;

-- 담당자 확인 요청. 하루가 지나면 정리합니다.
-- visitor_id 가 비어 있으면 맞는 식구가 없거나 여러 명입니다(요청한 사람에게는 알리지 않음).
CREATE TABLE IF NOT EXISTS link_requests (
  id            TEXT PRIMARY KEY,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  secret_hash   TEXT NOT NULL UNIQUE,
  confirm_code  TEXT NOT NULL,
  typed_name    TEXT NOT NULL,
  match_kind    TEXT NOT NULL CHECK (match_kind IN ('one', 'none', 'many')),
  visitor_id    TEXT REFERENCES visitors(id) ON DELETE CASCADE,
  device_json   TEXT NOT NULL DEFAULT '{}',
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'used')),
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS link_requests_status_idx ON link_requests (org_id, status, created_at);
