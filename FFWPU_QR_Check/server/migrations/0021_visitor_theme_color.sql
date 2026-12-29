-- 본인이 고른 앱 테마 색(#RRGGBB). 비어 있으면 교회가 정한 색을 따릅니다. 로그인한 기기마다 같은 색이 보이도록 계정에 둡니다.
ALTER TABLE visitors ADD COLUMN theme_hex TEXT;
