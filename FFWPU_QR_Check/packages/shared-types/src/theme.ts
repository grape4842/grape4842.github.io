/**
 * 계절·행사 테마와 출석 도장.
 * - 테마 위 글자 최소 4.5:1, 7:1 이상이면 "아주 잘 보임"
 * - 테마 색을 글자·초점 고리로 쓸 때는 명도만 바꿔 바탕과의 대비를 맞춘다
 * - 일러스트가 있으면 글자 영역의 가장 나쁜 점으로 판정하고, 실패하면 대체 배경색 3개를 제안
 */

import {
  WCAG_AAA_NORMAL,
  WCAG_AA_LARGE,
  WCAG_AA_NORMAL,
  fit_lightness,
  normalize_hex,
  pick_text_color,
} from "./contrast";
import type { uuid } from "./models";

export const THEME_MIN_RATIO = WCAG_AA_NORMAL;
export const THEME_GREAT_RATIO = WCAG_AAA_NORMAL;
/** 초점 고리·도장 같은 그래픽 요소 */
export const GRAPHIC_MIN_RATIO = WCAG_AA_LARGE;
/** 기본 천심원 보라 (사이트 colors.css --csw_purple. 흰 글자 대비가 5.3:1이라 버튼 등은 7:1로 자동 보정된다) */
export const DEFAULT_THEME_HEX = "#b03a9d";

export const LIGHT_PAPER = "#ffffff";
export const DARK_PAPER = "#000000";

export interface theme_tokens {
  theme_bg: string;
  on_theme: string;
  on_theme_ratio: number;
  /** 라이트 모드 흰 바탕 위 강조 글자 (4.5:1 이상) */
  accent_text_light: string;
  /** 다크 모드 검정 바탕 위 강조 글자 */
  accent_text_dark: string;
  focus_ring_light: string;
  focus_ring_dark: string;
}

/** 테마 색 하나에서 관련 색을 모두 계산 */
export function derive_theme_tokens(theme_hex: string): theme_tokens {
  const theme_bg = normalize_hex(theme_hex);
  const text = pick_text_color(theme_bg);
  const fit = (against: string, ratio: number) => fit_lightness(theme_bg, [{ against_hex: against, min_ratio: ratio }]) ?? (against === LIGHT_PAPER ? "#000000" : "#ffffff");
  return {
    theme_bg,
    on_theme: text.foreground_hex,
    on_theme_ratio: text.ratio,
    accent_text_light: fit(LIGHT_PAPER, THEME_MIN_RATIO),
    accent_text_dark: fit(DARK_PAPER, THEME_MIN_RATIO),
    focus_ring_light: fit(LIGHT_PAPER, GRAPHIC_MIN_RATIO),
    focus_ring_dark: fit(DARK_PAPER, GRAPHIC_MIN_RATIO),
  };
}

export type contrast_grade = "great" | "pass" | "fail";

export function grade_ratio(ratio: number): contrast_grade {
  if (ratio >= THEME_GREAT_RATIO) return "great";
  if (ratio >= THEME_MIN_RATIO) return "pass";
  return "fail";
}

/**
 * 대체 배경색 후보 3개
 * ① 고른 색의 명도만 바꿔 글자와 7:1이 되는 색
 * ② 일러스트 주된 색을 같은 방식으로 바꾼 색
 * ③ 기본 천심원 보라
 * 같은 색은 한 번만 넣는다. 최종 판정은 일러스트를 합친 그림으로 다시 한다.
 */
export function suggest_theme_alternatives(source_hex: string, dominant_hex: string | null): string[] {
  const strong = (hex: string) => {
    const text = pick_text_color(hex);
    return fit_lightness(hex, [{ against_hex: text.foreground_hex, min_ratio: THEME_GREAT_RATIO }]) ?? hex;
  };
  const list = [strong(source_hex), dominant_hex ? strong(dominant_hex) : null, normalize_hex(DEFAULT_THEME_HEX)];
  return [...new Set(list.filter((hex): hex is string => !!hex))];
}

/**
 * 대체 배경색 후보를 넉넉히 (최대 6개)
 * suggest_theme_alternatives 결과 + 글자색을 반대로 바꾸는 밝은·어두운 판.
 * 흰 눈송이처럼 글자색과 같은 그림이 겹치면 배경을 밝게 해 검은 글자로 바꿔야 풀린다.
 * 화면에서는 일러스트를 합쳐 실제 대비를 잰 뒤 좋은 순서로 3개만 보여 준다.
 */
export function get_theme_alternative_candidates(source_hex: string, dominant_hex: string | null): string[] {
  const flip = (hex: string, against: string) => fit_lightness(hex, [{ against_hex: against, min_ratio: THEME_GREAT_RATIO }]);
  const list = [
    ...suggest_theme_alternatives(source_hex, dominant_hex),
    flip(source_hex, DARK_PAPER),
    flip(source_hex, LIGHT_PAPER),
    dominant_hex ? flip(dominant_hex, DARK_PAPER) : null,
  ];
  return [...new Set(list.filter((hex): hex is string => !!hex))].slice(0, 6);
}

/* ---------------- 테마 색 목록 ---------------- */

/** 관리자가 추가한 테마 색 (서버 theme_palette, 최대 12개). 기본 기관 색은 고정이며 여기에 넣지 않음. name_key는 예전 저장값에만 있음 */
export interface theme_palette_item {
  id: string;
  name: string;
  hex: string;
  name_key?: string;
}

/* ---------------- 출석 도장 ---------------- */

export const STAMP_SHAPES = ["seal", "sun", "heart", "star", "dove"] as const;
export type stamp_shape = (typeof STAMP_SHAPES)[number];

export const STAMP_SHAPE_LABELS: Record<stamp_shape, string> = {
  seal: "원형 도장",
  sun: "해",
  heart: "하트",
  star: "별",
  dove: "비둘기",
};

export interface stamp_design {
  id: string;
  name: string;
  shape: stamp_shape;
  color_hex: string;
  /** 관리자가 올린 도장 그림 (data URL 또는 앱 안 경로). 있으면 shape·color 대신 이 그림을 찍는다 */
  image_url?: string | null;
}

/**
 * 출석 달력에 찍을 도장을 고른다.
 * 행사에 정한 도장 → 반복 일정에 정한 도장 → 본인이 고른 도장 → 첫 번째(기본) 도장 순서.
 */
export function pick_stamp(
  stamps: readonly stamp_design[],
  ids: { event_stamp_id?: string | null; schedule_stamp_id?: string | null; visitor_stamp_id?: string | null },
): stamp_design | null {
  for (const id of [ids.event_stamp_id, ids.schedule_stamp_id, ids.visitor_stamp_id]) {
    const found = id ? stamps.find((stamp) => stamp.id === id) : undefined;
    if (found) return found;
  }
  return stamps[0] ?? null;
}

/** 달력 칸 바탕 (라이트·다크) */
export const CALENDAR_CELL_BACKGROUNDS = ["#ffffff", "#222222"] as const;

/** 도장 색이 라이트·다크 달력 칸 모두와 3:1 이상이 되도록 명도만 조정 */
export function fit_stamp_color(hex: string): string {
  return (
    fit_lightness(
      hex,
      CALENDAR_CELL_BACKGROUNDS.map((against_hex) => ({ against_hex, min_ratio: GRAPHIC_MIN_RATIO })),
    ) ?? "#888888"
  );
}
