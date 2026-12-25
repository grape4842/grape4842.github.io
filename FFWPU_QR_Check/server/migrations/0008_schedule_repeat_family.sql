-- 매월 반복·반복 기간, 장소 상세 정보, 식구가 직접 하는 가족 연결을 더합니다.
-- 모두 새 열·새 표라서 예전 서버 코드와도 함께 동작합니다.
ALTER TABLE event_schedules ADD COLUMN repeat_kind TEXT NOT NULL DEFAULT 'weekly' CHECK (repeat_kind IN ('weekly', 'monthly'));
-- 매월 반복일 때의 날짜(1~31). 그 날짜가 없는 달은 건너뜁니다.
ALTER TABLE event_schedules ADD COLUMN month_day INTEGER CHECK (month_day IS NULL OR month_day BETWEEN 1 AND 31);
-- 반복 기간(YYYY-MM-DD, 한국 날짜). 비어 있으면 제한 없음.
ALTER TABLE event_schedules ADD COLUMN starts_on TEXT;
ALTER TABLE event_schedules ADD COLUMN ends_on TEXT;

ALTER TABLE places ADD COLUMN address TEXT NOT NULL DEFAULT '';
ALTER TABLE places ADD COLUMN note TEXT NOT NULL DEFAULT '';
-- 1이면 예배 시간이 아니어도 그날 가장 가까운 예배로 장소 QR 출석을 받습니다(예외용).
ALTER TABLE places ADD COLUMN allow_any_time INTEGER NOT NULL DEFAULT 0;

-- 내 QR을 스캔할 때 함께 출석 처리할 가족(같은 family_id인 사람만 실제로 처리)
ALTER TABLE visitors ADD COLUMN companion_ids_json TEXT NOT NULL DEFAULT '[]';

-- 가족 연결 코드: 한 사람이 만들고 상대가 자기 휴대폰에 입력해야 연결됩니다(10분, 한 번).
CREATE TABLE IF NOT EXISTS family_codes (
  code_hash   TEXT PRIMARY KEY,
  org_id      TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  visitor_id  TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  expires_at  TEXT NOT NULL,
  used_at     TEXT
);
CREATE INDEX IF NOT EXISTS family_codes_visitor_idx ON family_codes (visitor_id);
