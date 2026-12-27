-- 중요한 동작 앞의 본인 재확인: 마지막으로 본인임을 확인한 때.
-- 비어 있으면 로그인한 때(admin_sessions.created_at, visitor_devices.bound_at)를 씁니다.
ALTER TABLE admin_sessions ADD COLUMN verified_at TEXT;
ALTER TABLE visitor_devices ADD COLUMN verified_at TEXT;
