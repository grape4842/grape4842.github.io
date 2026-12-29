-- 관리자가 올린 본인 프로필 사진. owner_visitor_id가 있는 그림은 그분만 쓰고, 식구님이 고르는 목록에는 나오지 않습니다.
ALTER TABLE profile_icons ADD COLUMN owner_visitor_id TEXT;
CREATE INDEX profile_icons_owner_idx ON profile_icons (owner_visitor_id);
-- 식구 정보를 완전히 지우면 사진도 함께 지웁니다.
CREATE TRIGGER profile_icons_owner_deleted AFTER DELETE ON visitors
BEGIN
  DELETE FROM profile_icons WHERE owner_visitor_id = OLD.id;
END;
