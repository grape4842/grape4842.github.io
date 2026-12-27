-- 정보 수정 요청을 승인할 때, 바꾸기 전 값을 요청 기록에 함께 남깁니다.
-- 감사 로그에는 지금처럼 항목 이름만 적습니다(개인정보 원문 제외). 식구를 완전히 지우면 이 기록도 함께 지워집니다.
ALTER TABLE visitor_change_requests ADD COLUMN before_json TEXT;
