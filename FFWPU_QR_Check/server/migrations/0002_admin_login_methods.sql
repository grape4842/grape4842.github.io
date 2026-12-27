-- =====================================================================
-- 관리자 로그인 3종(이메일·비밀번호 / 패스키 / Google)과 계정 인수인계
-- - 교회마다 쓸 로그인 방식을 고릅니다(organizations.login_methods_json).
-- - 패스키는 공개키만 저장합니다(비밀키는 기기 밖으로 나오지 않음).
-- - Google 계정은 고유번호(sub)만 저장합니다.
-- - 비밀번호 없는 계정은 password_salt·password_hash를 빈 문자열로 둡니다.
-- =====================================================================

ALTER TABLE organizations ADD COLUMN login_methods_json TEXT NOT NULL DEFAULT '["password","passkey","google"]';

ALTER TABLE admin_users ADD COLUMN google_sub TEXT;
ALTER TABLE admin_users ADD COLUMN disabled_at TEXT;
ALTER TABLE admin_users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_google_sub_idx ON admin_users (google_sub) WHERE google_sub IS NOT NULL;

CREATE TABLE IF NOT EXISTS admin_passkeys (
  id            TEXT PRIMARY KEY,              -- credential id (base64url)
  admin_id      TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  public_key    TEXT NOT NULL,                 -- COSE 공개키 (base64url)
  counter       INTEGER NOT NULL DEFAULT 0,
  transports_json TEXT NOT NULL DEFAULT '[]',
  label         TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL,
  last_used_at  TEXT
);
CREATE INDEX IF NOT EXISTS admin_passkeys_admin_idx ON admin_passkeys (admin_id);

CREATE TABLE IF NOT EXISTS webauthn_challenges (
  challenge   TEXT PRIMARY KEY,
  purpose     TEXT NOT NULL CHECK (purpose IN ('register', 'login')),
  admin_id    TEXT,
  expires_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS webauthn_challenges_exp_idx ON webauthn_challenges (expires_at);

-- 인수인계용 일회용 코드: 새 계정이나 로그인 초기화 뒤 처음 들어올 때 한 번만 씁니다.
CREATE TABLE IF NOT EXISTS admin_invites (
  code_hash   TEXT PRIMARY KEY,
  admin_id    TEXT NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  org_id      TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_by  TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  expires_at  TEXT NOT NULL,
  used_at     TEXT
);
CREATE INDEX IF NOT EXISTS admin_invites_admin_idx ON admin_invites (admin_id);
