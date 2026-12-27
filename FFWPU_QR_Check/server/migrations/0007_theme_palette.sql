-- 관리자가 고르는 테마 색 목록(최대 12개). 빈 배열이면 화면이 기본 색 7개를 씁니다.
-- 계절 테마(seasonal_themes_json)는 기능을 없앴지만, 예전 기록 보존을 위해 열은 지우지 않습니다.
ALTER TABLE organizations ADD COLUMN theme_palette_json TEXT NOT NULL DEFAULT '[]';
