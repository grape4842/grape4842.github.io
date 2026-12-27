-- 마지막으로 전체 백업 파일을 내려받은 시각(관리자 첫 화면의 한 달 알림에 씁니다). 기존 자료는 바꾸지 않습니다.
ALTER TABLE organizations ADD COLUMN last_backup_at TEXT;
