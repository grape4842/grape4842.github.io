-- 관리자 계정별 자동 로그아웃 시간(분): 30분 단위, 30분~5시간. 기본 1시간.
ALTER TABLE admin_users ADD COLUMN session_minutes INTEGER NOT NULL DEFAULT 60
  CHECK (session_minutes BETWEEN 30 AND 300 AND session_minutes % 30 = 0);
