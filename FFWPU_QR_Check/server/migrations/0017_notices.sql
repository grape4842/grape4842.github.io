-- 승인 알림(웹 푸시): 켠 기기의 받을 주소와, 서버가 보낸 알림임을 증명하는 열쇠. 더하기만 합니다.
CREATE TABLE IF NOT EXISTS push_keys (
  org_id       TEXT PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  public_key   TEXT NOT NULL,
  private_jwk  TEXT NOT NULL,
  created_at   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id             TEXT PRIMARY KEY,
  org_id         TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  audience       TEXT NOT NULL CHECK (audience IN ('member', 'admin')),
  device_row_id  TEXT REFERENCES visitor_devices(id) ON DELETE CASCADE,
  admin_id       TEXT REFERENCES admin_users(id) ON DELETE CASCADE,
  endpoint       TEXT NOT NULL,
  p256dh         TEXT NOT NULL,
  auth           TEXT NOT NULL,
  locale         TEXT NOT NULL DEFAULT 'ko',
  created_at     TEXT NOT NULL,
  UNIQUE (endpoint, audience)
);
CREATE INDEX IF NOT EXISTS push_subscriptions_device_idx ON push_subscriptions (device_row_id);
CREATE INDEX IF NOT EXISTS push_subscriptions_org_idx ON push_subscriptions (org_id, audience);
