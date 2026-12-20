-- 장소 QR 포스터 문구: 맨 위 행사·용도 제목과 QR 아래 안내 문구
ALTER TABLE places ADD COLUMN qr_title TEXT NOT NULL DEFAULT '';
ALTER TABLE places ADD COLUMN qr_notice TEXT NOT NULL DEFAULT '';
