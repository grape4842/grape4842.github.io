import { describe, expect, it } from "vitest";
import {
  create_field_key,
  DEFAULT_FIELD_SCHEMAS,
  find_unmatched_values,
  get_active_fields,
  get_field_label,
  normalize_input_value,
  reorder_fields,
  validate_field_schemas,
  validate_profile,
} from "../src/field_schema";
import { render_welcome_message, resolve_font_scale, should_reflow_single_column } from "../src/locale";
import { get_days_until_purge } from "../src/models";

describe("field_schema", () => {
  it("활성 항목을 order 순으로", () => {
    const schemas = [
      { ...DEFAULT_FIELD_SCHEMAS[0]!, order: 3 },
      { ...DEFAULT_FIELD_SCHEMAS[1]!, order: 1 },
      { ...DEFAULT_FIELD_SCHEMAS[2]!, active: false },
    ];
    expect(get_active_fields(schemas).map((f) => f.key)).toEqual(["f_event", "f_name"]);
  });

  it("재정렬 시 order를 1부터", () => {
    const reordered = reorder_fields([DEFAULT_FIELD_SCHEMAS[2]!, DEFAULT_FIELD_SCHEMAS[0]!]);
    expect(reordered.map((f) => [f.key, f.order])).toEqual([["f_org", 1], ["f_name", 2]]);
  });

  it("기본 스키마는 유효", () => {
    expect(validate_field_schemas(DEFAULT_FIELD_SCHEMAS)).toEqual([]);
  });

  it("중복 키·빈 이름·옵션 없는 선택형을 잡는다", () => {
    const errors = validate_field_schemas([
      { key: "f_a", label: "", type: "text", required: false, order: 1, active: true },
      { key: "f_a", label: "B", type: "select", options: [" "], required: false, order: 2, active: true },
      { key: "Bad", label: "C", type: "text", required: false, order: 3, active: true },
    ]);
    expect(errors.map((e) => e.message)).toEqual([
      "항목 이름을 입력해 주세요.",
      "항목 키가 중복되었습니다.",
      "선택 버튼을 1개 이상 추가해 주세요.",
      "항목 키 형식이 올바르지 않습니다.",
    ]);
  });

  it("새 key는 기존과 겹치지 않는다", () => {
    const first = create_field_key([], 1000);
    expect(create_field_key([first], 1000)).not.toBe(first);
  });

  it("직접 쓰기 값 정규화", () => {
    expect(normalize_input_value("  1   지구 ")).toBe("1 지구");
  });

  it("선택형으로 바꿀 때 목록 밖 값을 알려준다", () => {
    const facility = DEFAULT_FIELD_SCHEMAS.find((f) => f.key === "f_facility")!;
    expect(find_unmatched_values(facility, [{ f_facility: "본관" }, { f_facility: "별관" }])).toEqual(["별관"]);
  });

  it("프로필 필수값 검증", () => {
    const errors = validate_profile(DEFAULT_FIELD_SCHEMAS, { f_name: " " });
    expect(errors[0]).toEqual({ key: "f_name", message: "성함 항목은 필수입니다." });
  });

  it("언어별 항목명, 없으면 한국어", () => {
    const field = { ...DEFAULT_FIELD_SCHEMAS[3]!, label_i18n: { en: "District" } };
    expect(get_field_label(field, "en")).toBe("District");
    expect(get_field_label(field, "ja")).toBe("지구");
  });
});

describe("locale", () => {
  it("환영 문구 치환과 언어 대체", () => {
    expect(render_welcome_message({}, "ko", { name: "김민수" })).toBe("김민수님, 반갑습니다!");
    expect(render_welcome_message({ ja: "" }, "ja", { name: "金" })).toBe("金様、ようこそ！");
    expect(render_welcome_message({ ko: "{name} 식구님 환영합니다" }, "ko", { name: "김민수" })).toBe("김민수 식구님 환영합니다");
  });

  it("글자 크기와 1열 전환", () => {
    expect(resolve_font_scale("1.15")).toBe(1.15);
    expect(resolve_font_scale("system", 1.4)).toBe(1.4);
    expect(should_reflow_single_column(1.15)).toBe(false);
    expect(should_reflow_single_column(1.3)).toBe(true);
  });
});

describe("휴지통", () => {
  it("30일 남은 일수", () => {
    expect(get_days_until_purge("2026-12-01T00:00:00Z", new Date("2026-12-13T00:00:00Z"))).toBe(18);
  });
});
