-- 화면용 장소 QR(1분마다 바뀜)의 비밀값. 켠 장소에만 있고, 인쇄용으로 되돌리면 지웁니다(src/place_screen.ts).
ALTER TABLE places ADD COLUMN screen_key TEXT;
