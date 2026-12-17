import { describe, expect, it } from "vitest";
import {
  INITIAL_PASS_LOOKUP_GUARD,
  PASS_LOOKUP_LOCK_MS,
  get_attempts_left,
  get_lock_seconds_left,
  lookup_pass,
  lookup_pass_by_birth,
  normalize_birth_date,
  normalize_last_four,
  record_pass_lookup,
} from "../src/pass_lookup";
import { get_age } from "../src/models";

const people = [
  { id: "a", deleted_at: null, contact_phone: "+821012345678", birth_date: "1960-03-05", profile_data: { f_name: "정황전" } },
  { id: "b", deleted_at: null, contact_phone: "+821099998888", birth_date: "1950-01-02", profile_data: { f_name: "김영숙" } },
  { id: "c", deleted_at: null, contact_phone: "+821011118888", birth_date: "1950-01-02", profile_data: { f_name: "김영숙" } },
  { id: "e", deleted_at: null, contact_phone: null, birth_date: "1940-05-05", profile_data: { f_name: "최순례" } },
  { id: "d", deleted_at: "2026-12-01T00:00:00Z", contact_phone: "+821000001111", profile_data: { f_name: "박삭제" } },
];

describe("lookup_pass", () => {
  it("이름(띄어쓰기 무시)과 끝 4자리가 맞으면 한 명을 찾는다", () => {
    expect(lookup_pass(people, " 정 황전 ", "5678")).toEqual({ status: "found", match: people[0] });
  });
  it("이름만 맞고 번호가 다르면 이름이 없는 경우와 똑같이 none (명단에 있는지 드러내지 않음)", () => {
    expect(lookup_pass(people, "정황전", "5687")).toEqual(lookup_pass(people, "없는사람", "5687"));
  });
  it("이름이 없거나 삭제된 분이면 none", () => {
    expect(lookup_pass(people, "없는사람", "1234").status).toBe("none");
    expect(lookup_pass(people, "박삭제", "1111").status).toBe("none");
  });
  it("같은 이름·끝자리가 여럿이면 many", () => {
    expect(lookup_pass(people, "김영숙", "8888").status).toBe("many");
  });
  it("휴대폰이 없는 분은 번호로 찾을 수 없다", () => {
    expect(lookup_pass(people, "최순례", "0000").status).toBe("none");
    expect(lookup_pass_by_birth(people, "최순례", "1940-05-05").match?.id).toBe("e");
  });
  it("끝자리가 4자리 숫자가 아니면 invalid", () => {
    expect(lookup_pass(people, "정황전", "567").status).toBe("invalid");
    expect(normalize_last_four("5 6-7 8")).toBe("5678");
  });
});

describe("lookup_pass_by_birth", () => {
  it("이름과 생년월일이 맞으면 찾는다 (한 자리 월·일도 받음)", () => {
    expect(lookup_pass_by_birth(people, "정황전", "1960-3-5")).toEqual({ status: "found", match: people[0] });
  });
  it("같은 이름·생년월일이 여럿이면 many, 틀리면 none", () => {
    expect(lookup_pass_by_birth(people, "김영숙", "1950-01-02").status).toBe("many");
    expect(lookup_pass_by_birth(people, "정황전", "1960-03-06").status).toBe("none");
  });
  it("없는 날짜는 invalid", () => {
    expect(lookup_pass_by_birth(people, "정황전", "1960-02-30").status).toBe("invalid");
    expect(normalize_birth_date("2001-2-9")).toBe("2001-02-09");
    expect(normalize_birth_date("20010209")).toBeNull();
  });
});

describe("record_pass_lookup", () => {
  it("5번 연속 실패하면 30초 멈추고, 끝나면 다시 센다", () => {
    let guard = INITIAL_PASS_LOOKUP_GUARD;
    for (let i = 0; i < 4; i += 1) guard = record_pass_lookup(guard, "none", 1000);
    expect(get_attempts_left(guard)).toBe(1);
    guard = record_pass_lookup(guard, "none", 1000);
    expect(guard.locked_until).toBe(1000 + PASS_LOOKUP_LOCK_MS);
    expect(get_lock_seconds_left(guard, 7000)).toBe(24);
    guard = record_pass_lookup(guard, "none", 1000 + PASS_LOOKUP_LOCK_MS + 1);
    expect(guard).toEqual({ failures: 1, locked_until: null });
  });
  it("찾으면 처음 상태로, 형식 오류는 세지 않는다", () => {
    const guard = record_pass_lookup(INITIAL_PASS_LOOKUP_GUARD, "none", 0);
    expect(record_pass_lookup(guard, "invalid", 0)).toBe(guard);
    expect(record_pass_lookup(guard, "found", 0)).toEqual(INITIAL_PASS_LOOKUP_GUARD);
  });
});


describe("get_age", () => {
  it("생일이 지나야 한 살 더한다", () => {
    const now = new Date(2026, 11, 15);
    expect(get_age("2012-12-15", now)).toBe(14);
    expect(get_age("2012-12-16", now)).toBe(13);
    expect(get_age(null, now)).toBeNull();
  });
});

describe("필리핀어 지원", () => {
  it("fil이 지원 언어에 있고 TTS·환영 문구·국기가 있다", async () => {
    const m = await import("../src/locale");
    expect(m.is_supported_locale("fil")).toBe(true);
    expect(m.TTS_LANGUAGE.fil).toBe("fil-PH");
    expect(m.render_welcome_message({}, "fil", { name: "Ana" })).toBe("Maligayang pagdating, Ana!");
    expect(m.LOCALE_FLAG.fil).toBe("ph");
    expect(m.LOCALE_FLAG.en).toBe("us");
    expect(m.LOCALE_FLAG["zh-TW"]).toBe("tw");
    expect(m.FLAG_FILES[m.LOCALE_FLAG.ko]).toBe("KR.svg");
    expect(m.get_line_break_style("fil").word_break).toBe("normal");
  });
});
