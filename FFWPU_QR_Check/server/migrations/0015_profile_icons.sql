-- 프로필 아이콘: 식구님이 고르는 그림 목록과, 고른 그림·배경색(안 고르면 이름 첫 글자).
-- image_data가 비어 있으면 화면에 들어 있는 기본 그림입니다(prototype/js/profile_icon.js 의 같은 id).
ALTER TABLE visitors ADD COLUMN avatar_icon TEXT;
ALTER TABLE visitors ADD COLUMN avatar_color TEXT;

CREATE TABLE profile_icons (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  image_data TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

-- 기본 그림 12개. 새로 설치하는 서버는 초기 설정 때 넣습니다(src/profile_icons.ts).
WITH basic(id, name, sort_order) AS (VALUES
  ('star','별',1),('heart','하트',2),('sun','해',3),('moon','달',4),('cloud','구름',5),('tree','나무',6),
  ('drop','물방울',7),('music','음악',8),('book','책',9),('umbrella','우산',10),('airplane','비행기',11),('paw','발바닥',12))
INSERT INTO profile_icons (id, org_id, name, sort_order, created_at)
SELECT basic.id, org.id, basic.name, basic.sort_order, strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM basic, (SELECT id FROM organizations ORDER BY created_at ASC LIMIT 1) AS org;
