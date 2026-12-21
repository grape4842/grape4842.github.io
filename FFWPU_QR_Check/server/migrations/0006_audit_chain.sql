-- 감사 로그 해시 체인: 앞 기록 id·해시와 이 기록의 해시를 남겨 중간 수정·삭제가 드러나게 합니다.
-- 이 마이그레이션 전 기록은 해시가 없어 검사에서 건너뜁니다(체인 이전 기록).
ALTER TABLE audit_logs ADD COLUMN prev_id INTEGER;
ALTER TABLE audit_logs ADD COLUMN prev_hash TEXT;
ALTER TABLE audit_logs ADD COLUMN row_hash TEXT;
