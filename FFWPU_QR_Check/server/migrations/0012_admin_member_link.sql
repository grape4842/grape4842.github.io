-- 관리자 계정과 식구 정보 연결. 관리자가 로그인하면 자동으로 채워집니다(src/db.ts ensure_admin_visitor).
ALTER TABLE admin_users ADD COLUMN visitor_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_visitor_idx ON admin_users (visitor_id) WHERE visitor_id IS NOT NULL;
