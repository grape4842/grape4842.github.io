-- 기본 프로필 그림 7개 추가(꽃 4개, 마크 3개). 그림은 prototype/img/profile/ 에 있습니다. 새로 설치하는 서버는 초기 설정 때 넣습니다.
WITH basic(id, name, step) AS (VALUES
  ('rose','장미',1),('narcissus','수선화',2),('lily','백합',3),('azalea','어젤리아',4),
  ('family-mark','가정연합 마크',5),('cheonilguk-mark','천일국 마크',6),('tongil-mark','통일 마크',7))
INSERT INTO profile_icons (id, org_id, name, sort_order, created_at)
SELECT basic.id, org.id, basic.name,
  (SELECT COALESCE(MAX(sort_order), 0) FROM profile_icons WHERE org_id = org.id AND owner_visitor_id IS NULL) + basic.step,
  strftime('%Y-%m-%dT%H:%M:%fZ','now')
FROM basic, (SELECT id FROM organizations ORDER BY created_at ASC LIMIT 1) AS org;
