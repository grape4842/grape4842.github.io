import { describe, expect, it } from "vitest";
import { build_csv, build_csv_filename, build_profile_csv, escape_csv_cell, UTF8_BOM } from "../src/csv";
import { DEFAULT_FIELD_SCHEMAS, type field_schema } from "../src/field_schema";

describe("escape_csv_cell", () => {
  it("따옴표 이스케이프", () => {
    expect(escape_csv_cell('사랑 "봉사"단')).toBe('"사랑 ""봉사""단"');
  });

  it("수식 주입 방지", () => {
    expect(escape_csv_cell("=HYPERLINK(\"x\")")).toBe('"\'=HYPERLINK(""x"")"');
    expect(escape_csv_cell("+82-10")).toBe('"\'+82-10"');
    expect(escape_csv_cell("@SUM")).toBe('"\'@SUM"');
  });

  it("숫자·한 글자 '-'는 그대로", () => {
    expect(escape_csv_cell(-5)).toBe('"-5"');
    expect(escape_csv_cell("-")).toBe('"-"');
    expect(escape_csv_cell(null)).toBe('""');
  });
});

describe("build_csv", () => {
  it("BOM + CRLF", () => {
    const csv = build_csv([["a", "b"], [1, 2]]);
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv).toBe(`${UTF8_BOM}"a","b"\r\n"1","2"\r\n`);
  });

  it("셀 안 줄바꿈은 따옴표 안에 보존", () => {
    expect(build_csv([["1행\n2행"]], { include_bom: false })).toBe('"1행\n2행"\r\n');
  });
});

describe("build_profile_csv", () => {
  const rows = [
    { profile_data: { f_name: "김민수", f_event: "주일모임", f_district: "1지구", f_facility: "본관", f_old: "삭제된 항목 값" }, count: 12 },
  ];

  it("활성 항목만 order 순서로 열 구성", () => {
    const schemas: field_schema[] = DEFAULT_FIELD_SCHEMAS.map((f) =>
      f.key === "f_org" ? { ...f, active: false } : f.key === "f_facility" ? { ...f, order: 0 } : f,
    );
    const csv = build_profile_csv(schemas, rows, { after: [{ header: "누적 출석", get_value: (r) => r.count }] });
    const [header, first] = csv.replace(UTF8_BOM, "").split("\r\n");
    expect(header).toBe('"시설명","성함","참석 행사명","지구","구역","누적 출석"');
    expect(first).toBe('"본관","김민수","주일모임","1지구","","12"');
  });

  it("항목 이름을 바꿔도 key로 값을 찾는다", () => {
    const schemas = DEFAULT_FIELD_SCHEMAS.map((f) => (f.key === "f_name" ? { ...f, label: "이름" } : f));
    const csv = build_profile_csv(schemas, rows);
    expect(csv).toContain('"이름"');
    expect(csv).toContain('"김민수"');
  });
});

describe("build_csv_filename", () => {
  it("금지 문자 제거 + 날짜", () => {
    expect(build_csv_filename("방문자/명단", new Date(2026, 11, 13))).toBe("방문자명단_2026-12-13.csv");
  });
});
