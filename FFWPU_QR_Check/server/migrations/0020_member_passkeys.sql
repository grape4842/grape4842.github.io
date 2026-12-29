-- 식구님 패스키(Face ID·지문·화면 잠금) 로그인. 관리자 표(admin_passkeys)와 모양이 같고, 처리는 src/passkeys.ts 한 곳에서 합니다.
CREATE TABLE IF NOT EXISTS visitor_passkeys (
  id            TEXT PRIMARY KEY,              -- credential id (base64url)
  visitor_id    TEXT NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  org_id        TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  public_key    TEXT NOT NULL,                 -- COSE 공개키 (base64url)
  counter       INTEGER NOT NULL DEFAULT 0,
  transports_json TEXT NOT NULL DEFAULT '[]',
  label         TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL,
  last_used_at  TEXT
);
CREATE INDEX IF NOT EXISTS visitor_passkeys_visitor_idx ON visitor_passkeys (visitor_id);
