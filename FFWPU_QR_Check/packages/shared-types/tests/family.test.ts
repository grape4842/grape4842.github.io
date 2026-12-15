import { describe, expect, it } from "vitest";
import { find_family_companions } from "../src/family";

const make = (id: string, family_id: string | null, group: string, deleted_at: string | null = null) => ({
  id,
  family_id,
  deleted_at,
  profile_data: { f_group: group },
});

const VISITORS = [
  make("dad", "fam1", "1구역"),
  make("mom", "fam1", "1구역"),
  make("baby", "fam1", "영아부"),
  make("baby_gone", "fam1", "영아부", "2026-12-01T00:00:00Z"),
  make("kid", "fam1", "유치부"),
  make("other_baby", "fam2", "영아부"),
  make("single", null, "2구역"),
];

describe("find_family_companions", () => {
  it("같은 가족의 영아부만 고른다 (삭제·다른 가족 제외)", () => {
    expect(find_family_companions(VISITORS, "mom", "영아부").map((v) => v.id)).toEqual(["baby"]);
  });

  it("가족이 없거나 소속을 정하지 않으면 빈 배열", () => {
    expect(find_family_companions(VISITORS, "single", "영아부")).toEqual([]);
    expect(find_family_companions(VISITORS, "mom", null)).toEqual([]);
    expect(find_family_companions(VISITORS, "mom", "  ")).toEqual([]);
    expect(find_family_companions(VISITORS, "nobody", "영아부")).toEqual([]);
  });

  it("본인은 넣지 않는다", () => {
    expect(find_family_companions(VISITORS, "baby", "영아부")).toEqual([]);
  });
});
