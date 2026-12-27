import { describe, expect, it } from "vitest";
import {
  compact_hex,
  format_ratio,
  get_accessible_contrast_color,
  get_contrast_ratio,
  get_wcag_level,
  normalize_hex,
} from "../src/contrast";

describe("hex 유틸", () => {
  it("정규화와 세 자리 축약", () => {
    expect(normalize_hex("#ABC")).toBe("#aabbcc");
    expect(normalize_hex("1d4ed8")).toBe("#1d4ed8");
    expect(compact_hex("#ffffff")).toBe("#fff");
    expect(compact_hex("#1d4ed8")).toBe("#1d4ed8");
    expect(() => normalize_hex("#12")).toThrow();
  });
});

describe("get_contrast_ratio", () => {
  it("흑백 21:1, 같은 색 1:1", () => {
    expect(get_contrast_ratio("#000", "#fff")).toBeCloseTo(21, 5);
    expect(get_contrast_ratio("#777", "#777")).toBeCloseTo(1, 5);
  });

  it("레퍼런스 기본 파랑은 7:1 미달임을 확인", () => {
    expect(get_contrast_ratio("#1d4ed8", "#fff")).toBeLessThan(7);
  });
});

describe("get_wcag_level / format_ratio", () => {
  it("4.5 미만은 fail (AA로 표기하지 않음)", () => {
    expect(get_wcag_level(3.2)).toBe("fail");
    expect(get_wcag_level(5)).toBe("AA");
    expect(get_wcag_level(7)).toBe("AAA");
    expect(get_wcag_level(4.6, true)).toBe("AAA");
  });

  it("반올림으로 7:1처럼 보이지 않게 내림 표기", () => {
    expect(format_ratio(6.996)).toBe("6.99:1");
  });
});

describe("get_accessible_contrast_color", () => {
  const samples = [
    "#1d4ed8", "#047857", "#facc15", "#f00", "#0f0", "#00f", "#808080",
    "#e11d48", "#7c3aed", "#f97316", "#14b8a6", "#B03A9D", "#fff", "#000", "#a7f",
  ];

  it.each(samples)("%s: 어떤 색이든 7:1 이상 보장", (hex) => {
    const result = get_accessible_contrast_color(hex);
    expect(result.ratio).toBeGreaterThanOrEqual(7);
    expect(get_contrast_ratio(result.background_hex, result.foreground_hex)).toBeGreaterThanOrEqual(7);
    expect(result.level).toBe("AAA");
  });

  it("이미 충족하면 배경을 바꾸지 않는다", () => {
    const result = get_accessible_contrast_color("#facc15");
    expect(result.adjusted).toBe(false);
    expect(result.background_hex).toBe("#facc15");
    expect(result.foreground_hex).toBe("#000000");
  });

  it("미달이면 배경 명도만 최소 조정", () => {
    const result = get_accessible_contrast_color("#1d4ed8");
    expect(result.adjusted).toBe(true);
    expect(result.foreground_hex).toBe("#ffffff");
    expect(result.background_hex).not.toBe("#1d4ed8");
    // 최소 조정: 7:1을 크게 넘지 않는다
    expect(result.ratio).toBeLessThan(7.3);
  });

  it("목표 대비와 글자색을 바꿀 수 있다", () => {
    const result = get_accessible_contrast_color("#047857", { target_ratio: 4.5, dark_foreground: "#0f172a" });
    expect(result.ratio).toBeGreaterThanOrEqual(4.5);
    expect(result.adjusted).toBe(false);
  });
});
