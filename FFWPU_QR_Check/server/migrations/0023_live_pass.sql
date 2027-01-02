-- 30초마다 바뀌는 내 QR의 비밀값. 본인 기기에만 보내고 관리자·스캐너 화면에는 보내지 않습니다(src/live_pass.ts).
-- qr_token은 인쇄한 이름표에만 씁니다.
ALTER TABLE visitors ADD COLUMN pass_key TEXT;
UPDATE visitors SET pass_key = lower(hex(randomblob(32)));
CREATE TRIGGER visitors_pass_key AFTER INSERT ON visitors WHEN NEW.pass_key IS NULL
BEGIN
  UPDATE visitors SET pass_key = lower(hex(randomblob(32))) WHERE id = NEW.id;
END;
