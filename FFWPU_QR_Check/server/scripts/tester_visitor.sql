-- 예시 QR(prototype/js/store.js의 demo-token-0001)을 「테스터」로 등록합니다. 여러 번 실행해도 한 명만 생깁니다.
-- 공개된 QR이므로 생년월일·전화번호를 넣지 않습니다(이 정보로 휴대폰을 연결할 수 없게 함).
-- 실행: npx wrangler d1 execute ffwpu-qr-check-db --remote --file scripts/tester_visitor.sql
INSERT OR IGNORE INTO visitors (id, org_id, qr_token, qr_token_issued_at, profile_data_json, contact_note, approval_status, approved_at, created_at, updated_at)
SELECT 'tester_sample_qr', id, 'demo-token-0001', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), '{"f_name":"테스터"}', '예시 화면 QR로 출석을 시험하는 계정입니다. 실제 식구가 아닙니다.', 'approved',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
FROM organizations ORDER BY created_at LIMIT 1;
