import { describe, expect, it } from "vitest";
import {
  format_birth_date_full,
  format_birthday_md,
  split_birth_date,
  validate_birth_date,
} from "../src/birth_date";
import {
  build_occurrence_key,
  build_place_qr_value,
  describe_schedule,
  find_open_occurrence_date,
  find_open_schedules,
  get_schedule_window,
  get_minute_code,
  is_event_open,
  is_place_code_fresh,
  parse_place_qr_value,
  schedule_crosses_midnight,
  type event_schedule,
} from "../src/schedule";
import { build_month_weeks, format_cheonryeok, group_by_local_date, shift_month, to_cheonryeok, to_local_date_key } from "../src/calendar";
import { fit_lightness, get_contrast_ratio, get_worst_ratio, pick_text_color } from "../src/contrast";
import {
  derive_theme_tokens,
  find_active_theme,
  fit_stamp_color,
  grade_ratio,
  suggest_theme_alternatives,
  get_theme_alternative_candidates,
  type seasonal_theme,
  pick_stamp,
} from "../src/theme";

const TODAY = new Date(2026, 11, 15, 10, 0);

describe("생년월일", () => {
  it("올바른 값은 YYYY-MM-DD", () => {
    expect(validate_birth_date({ year: "1985", month: "3", day: "7" }, true, TODAY)).toEqual({ value: "1985-03-07", errors: [] });
  });

  it("칸마다 오류를 알려 준다", () => {
    const result = validate_birth_date({ year: "85", month: "13", day: "40" }, true, TODAY);
    expect(result.value).toBeNull();
    expect(result.errors.map((e) => e.part)).toEqual(["year", "month", "day"]);
    expect(result.errors[1]?.message).toBe("태어난 달을 골라 주세요.");
  });

  it("윤년·달별 마지막 날", () => {
    expect(validate_birth_date({ year: "2000", month: "2", day: "29" }, true, TODAY).value).toBe("2000-02-29");
    expect(validate_birth_date({ year: "2001", month: "2", day: "29" }, true, TODAY).errors[0]?.message).toContain("28일까지");
  });

  it("미래 날짜와 빈 값", () => {
    expect(validate_birth_date({ year: "2026", month: "12", day: "31" }, true, TODAY).errors).toHaveLength(1);
    expect(validate_birth_date({ year: "", month: "", day: "" }, false, TODAY)).toEqual({ value: null, errors: [] });
    expect(validate_birth_date({ year: "", month: "", day: "" }, true, TODAY).errors).toHaveLength(1);
  });

  it("표시 형식", () => {
    expect(format_birthday_md("1985-03-07")).toBe("3월 7일");
    expect(format_birth_date_full("1985-03-07")).toBe("1985년 3월 7일");
    expect(split_birth_date(null)).toEqual({ year: "", month: "", day: "" });
  });
});

const SUNDAY_11: event_schedule = {
  id: "s1",
  org_id: "o",
  name: "주일 2부 예배",
  place_id: "p_main",
  weekdays: [0],
  start_time: "11:00",
  end_time: "12:30",
  open_before_minutes: 30,
  close_after_minutes: 30,
  stamp_id: null,
  active: true,
};
const SUNDAY_YOUTH: event_schedule = { ...SUNDAY_11, id: "s2", name: "청년부 예배", place_id: "p_edu" };

describe("반복 일정", () => {
  const sunday = (h: number, m: number) => new Date(2026, 11, 13, h, m);

  it("출석 인정 시간 안팎", () => {
    expect(find_open_schedules([SUNDAY_11], sunday(10, 30))).toHaveLength(1);
    expect(find_open_schedules([SUNDAY_11], sunday(10, 29))).toHaveLength(0);
    expect(find_open_schedules([SUNDAY_11], sunday(13, 0))).toHaveLength(1);
    expect(find_open_schedules([SUNDAY_11], sunday(13, 1))).toHaveLength(0);
    expect(find_open_schedules([SUNDAY_11], new Date(2026, 11, 14, 11, 0))).toHaveLength(0); // 월요일
  });

  it("같은 시간 다른 장소는 장소로 고른다", () => {
    expect(find_open_schedules([SUNDAY_11, SUNDAY_YOUTH], sunday(11, 0))).toHaveLength(2);
    expect(find_open_schedules([SUNDAY_11, SUNDAY_YOUTH], sunday(11, 0), "p_edu").map((s) => s.id)).toEqual(["s2"]);
    expect(find_open_schedules([{ ...SUNDAY_11, active: false }], sunday(11, 0))).toHaveLength(0);
  });

  it("회차 키", () => {
    expect(build_occurrence_key("s1", sunday(11, 0))).toBe("s1@2026-12-13");
  });

  it("자정을 넘는 일정: 월~금 22:00~01:00 천심원 특별철야정성", () => {
    const vigil: event_schedule = {
      ...SUNDAY_11, id: "s3", name: "천심원 특별철야정성", weekdays: [1, 2, 3, 4, 5],
      start_time: "22:00", end_time: "01:00", open_before_minutes: 30, close_after_minutes: 0,
    };
    // 2026-12-14 월요일
    const at = (d: number, h: number, m: number) => new Date(2026, 11, d, h, m);
    expect(schedule_crosses_midnight(vigil)).toBe(true);
    expect(schedule_crosses_midnight(SUNDAY_11)).toBe(false);
    const window = get_schedule_window(vigil, at(14, 0, 0));
    expect(window.ends_at.getTime()).toBe(at(15, 1, 0).getTime());
    expect(find_open_schedules([vigil], at(14, 21, 29))).toHaveLength(0);
    expect(find_open_schedules([vigil], at(14, 21, 30))).toHaveLength(1);
    expect(find_open_schedules([vigil], at(14, 23, 59))).toHaveLength(1);
    expect(find_open_schedules([vigil], at(15, 0, 30))).toHaveLength(1); // 화 새벽 = 월요일 회차
    expect(find_open_schedules([vigil], at(15, 1, 0))).toHaveLength(1);
    expect(find_open_schedules([vigil], at(15, 1, 1))).toHaveLength(0);
    expect(find_open_schedules([vigil], at(14, 0, 30))).toHaveLength(0); // 월 새벽: 일요일 밤 회차 없음
    expect(find_open_schedules([vigil], at(19, 0, 30))).toHaveLength(1); // 토 새벽 = 금요일 회차
    expect(find_open_schedules([vigil], at(20, 0, 30))).toHaveLength(0); // 일 새벽: 토요일 회차 없음
    // 새벽 출석도 회차 키는 시작한 날짜(전날)
    const day = find_open_occurrence_date(vigil, at(15, 0, 30));
    expect(day && build_occurrence_key(vigil.id, day)).toBe("s3@2026-12-14");
    expect(describe_schedule(vigil)).toBe("매주 월·화·수·목·금요일 22:00~다음 날 01:00");
  });

  it("자정 직후 시작 일정은 전날 밤 여유 시간부터 받는다", () => {
    const early: event_schedule = { ...SUNDAY_11, weekdays: [1], start_time: "00:10", end_time: "01:00", open_before_minutes: 30, close_after_minutes: 0 };
    const day = find_open_occurrence_date(early, new Date(2026, 11, 13, 23, 50)); // 일 23:50
    expect(day && build_occurrence_key("e", day)).toBe("e@2026-12-14");
  });

  it("일회성 행사", () => {
    const event = { id: "e", org_id: "o", name: "수련회", starts_at: new Date(2026, 11, 20, 14, 0).toISOString(), ends_at: null };
    expect(is_event_open(event, new Date(2026, 11, 20, 13, 30))).toBe(true);
    expect(is_event_open(event, new Date(2026, 11, 20, 13, 29))).toBe(false);
  });
});

describe("장소 QR", () => {
  it("만들고 읽기", () => {
    expect(parse_place_qr_value(build_place_qr_value("abc"))).toEqual({ place_token: "abc", minute_code: null });
    expect(parse_place_qr_value(build_place_qr_value("abc", 42))).toEqual({ place_token: "abc", minute_code: 42 });
    expect(parse_place_qr_value("visitor-token")).toBeNull();
    expect(parse_place_qr_value("place:abc:xx")).toBeNull();
  });

  it("화면용 QR은 지금·직전 분만 인정", () => {
    const now = new Date(2026, 11, 13, 11, 0, 30);
    const code = get_minute_code(now);
    expect(is_place_code_fresh(code, now)).toBe(true);
    expect(is_place_code_fresh(code - 1, now)).toBe(true);
    expect(is_place_code_fresh(code - 2, now)).toBe(false);
    expect(is_place_code_fresh(null, now)).toBe(false);
  });
});

describe("출석 달력", () => {
  it("2026년 12월은 화요일 시작, 5주", () => {
    const weeks = build_month_weeks(2026, 11);
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.slice(0, 2)).toEqual([null, null]);
    expect(weeks[0]?.[2]?.getDate()).toBe(1);
  });

  it("날짜별 묶기와 달 이동", () => {
    const items = [new Date(2026, 11, 13, 19).toISOString(), new Date(2026, 11, 13, 9).toISOString(), new Date(2026, 11, 6, 9).toISOString()];
    const map = group_by_local_date(items, (iso) => iso);
    expect(map.get("2026-12-13")).toHaveLength(2);
    expect(to_local_date_key(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(shift_month(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
  });
});

describe("테마 대비", () => {
  it("단색 테마는 흰·검 글자 중 하나로 항상 4.5:1 이상", () => {
    for (const hex of ["#777777", "#767676", "#ff0000", "#00ff00", "#6600aa", "#ffff00", "#808080"]) {
      expect(pick_text_color(hex).ratio).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("강조 글자·초점 고리는 바탕과 기준 이상", () => {
    const tokens = derive_theme_tokens("#ffcc00");
    expect(get_contrast_ratio(tokens.accent_text_light, "#fff")).toBeGreaterThanOrEqual(4.5);
    expect(get_contrast_ratio(tokens.accent_text_dark, "#000")).toBeGreaterThanOrEqual(4.5);
    expect(get_contrast_ratio(tokens.focus_ring_light, "#fff")).toBeGreaterThanOrEqual(3);
    expect(tokens.on_theme).toBe("#000000");
  });

  it("명도만 바꾸는 보정과 가장 나쁜 대비", () => {
    const fitted = fit_lightness("#ffcc00", [{ against_hex: "#fff", min_ratio: 4.5 }]);
    expect(fitted).not.toBeNull();
    expect(get_contrast_ratio(fitted as string, "#fff")).toBeGreaterThanOrEqual(4.5);
    expect(get_worst_ratio("#fff", ["#000", "#eee"])).toBeLessThan(1.2);
    expect(grade_ratio(7.2)).toBe("great");
    expect(grade_ratio(5)).toBe("pass");
    expect(grade_ratio(3)).toBe("fail");
  });

  it("대체 배경색 3개 이하, 중복 없음", () => {
    const list = suggest_theme_alternatives("#ffcc00", "#2e7d32");
    expect(list.length).toBeGreaterThan(0);
    expect(list.length).toBeLessThanOrEqual(3);
    expect(new Set(list).size).toBe(list.length);
    for (const hex of list) expect(pick_text_color(hex).ratio).toBeGreaterThanOrEqual(4.5);
  });

  it("도장 색은 라이트·다크 칸 모두 3:1 이상", () => {
    for (const hex of ["#ffff00", "#000080", "#ff69b4"]) {
      const fitted = fit_stamp_color(hex);
      expect(get_contrast_ratio(fitted, "#fff")).toBeGreaterThanOrEqual(3);
      expect(get_contrast_ratio(fitted, "#222")).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("계절 테마 고르기", () => {
  const base: seasonal_theme = {
    id: "d",
    name: "기본",
    theme_hex: "#6600aa",
    illustration_id: null,
    parts: {},
    text_plate: false,
    starts_md: null,
    ends_md: null,
    is_default: true,
  };
  const christmas: seasonal_theme = { ...base, id: "x", name: "성탄절", starts_md: "12-01", ends_md: "01-06", is_default: false };
  const christmas_day: seasonal_theme = { ...base, id: "x2", name: "성탄 주간", starts_md: "12-20", ends_md: "12-26", is_default: false };

  it("해를 넘는 기간과 짧은 기간 우선", () => {
    expect(find_active_theme([base, christmas], new Date(2027, 0, 3))?.id).toBe("x");
    expect(find_active_theme([base, christmas, christmas_day], new Date(2026, 11, 24))?.id).toBe("x2");
    expect(find_active_theme([base, christmas], new Date(2026, 6, 1))?.id).toBe("d");
  });
});

describe("get_theme_alternative_candidates", () => {
  it("검은 글자를 쓰는 밝은 배경을 후보에 넣는다", () => {
    const list = get_theme_alternative_candidates("#1b5e20", "#ffffff");
    expect(list.length).toBeGreaterThan(3);
    expect(list.length).toBeLessThanOrEqual(6);
    expect(new Set(list).size).toBe(list.length);
    expect(list.some((hex) => pick_text_color(hex).foreground_hex === "#000000")).toBe(true);
    expect(list.some((hex) => pick_text_color(hex).foreground_hex === "#ffffff")).toBe(true);
  });
});

describe("validate_birth_date 오류 종류 (다국어 문구용)", () => {
  const TODAY_2026 = new Date(2026, 5, 1);
  it("칸별 오류에 code와 limit이 붙는다", () => {
    const result = validate_birth_date({ year: "19", month: "", day: "31" }, true, TODAY_2026);
    expect(result.errors.map((e) => e.code)).toEqual(["year_range", "month"]);
    expect(result.errors[0]?.limit).toBe(2026);
  });
  it("2월 30일은 day 오류, limit은 그 달 마지막 날", () => {
    const result = validate_birth_date({ year: "1975", month: "2", day: "30" }, true, TODAY_2026);
    expect(result.errors[0]).toMatchObject({ part: "day", code: "day", limit: 28 });
  });
  it("빈 값과 미래 날짜", () => {
    expect(validate_birth_date({ year: "", month: "", day: "" }, true, TODAY_2026).errors[0]?.code).toBe("required");
    expect(validate_birth_date({ year: "2026", month: "12", day: "1" }, true, TODAY_2026).errors[0]?.code).toBe("future");
  });
});

describe("천력", () => {
  it("2026년 12월 17일은 천력 14년 11월 9일", () => {
    expect(to_cheonryeok(new Date(2026, 11, 17, 12))).toEqual({ year: 14, month: 11, day: 9, leap: false });
    expect(format_cheonryeok(new Date(2026, 11, 17, 12))).toBe("천력 14년 11월 9일");
  });
  it("음력 설 전날까지는 앞 해", () => {
    expect(format_cheonryeok(new Date(2026, 1, 16, 12))).toBe("천력 13년 12월 29일");
    expect(format_cheonryeok(new Date(2026, 1, 17, 12))).toBe("천력 14년 1월 1일");
  });
  it("윤달 표시", () => {
    expect(format_cheonryeok(new Date(2025, 6, 25, 12))).toBe("천력 13년 윤6월 1일");
  });
  it("연도 없이", () => {
    expect(format_cheonryeok(new Date(2026, 11, 17, 12), { with_year: false })).toBe("천력 11월 9일");
  });
});

describe("도장 고르기", () => {
  const stamps = [
    { id: "a", name: "기본", shape: "seal" as const, color_hex: "#c00" },
    { id: "b", name: "별", shape: "star" as const, color_hex: "#c00" },
    { id: "c", name: "해", shape: "sun" as const, color_hex: "#c00" },
  ];
  it("행사 → 일정 → 본인 → 기본 순서", () => {
    expect(pick_stamp(stamps, { event_stamp_id: "c", schedule_stamp_id: "b", visitor_stamp_id: "a" })?.id).toBe("c");
    expect(pick_stamp(stamps, { schedule_stamp_id: "b", visitor_stamp_id: "c" })?.id).toBe("b");
    expect(pick_stamp(stamps, { visitor_stamp_id: "c" })?.id).toBe("c");
    expect(pick_stamp(stamps, { visitor_stamp_id: "없는 도장" })?.id).toBe("a");
    expect(pick_stamp([], {})).toBeNull();
  });
});
