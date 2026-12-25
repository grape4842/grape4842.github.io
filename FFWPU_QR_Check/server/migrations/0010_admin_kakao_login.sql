-- 관리자 카카오 로그인. 회원번호만 저장하고, 본인이 로그인한 뒤 직접 연결한 계정만 들어올 수 있습니다.
ALTER TABLE admin_users ADD COLUMN kakao_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS admin_users_kakao_id_idx ON admin_users (kakao_id) WHERE kakao_id IS NOT NULL;

-- 로그인 방식을 따로 줄이지 않은 교회는 카카오도 켭니다(서버에 카카오 키가 있어야 실제로 보입니다).
UPDATE organizations SET login_methods_json = '["password","passkey","google","kakao"]'
WHERE login_methods_json = '["password","passkey","google"]';
