/**
 * 이 기기의 보기 설정 (글자 크기·화면 모드). 방문자 데이터와 분리해 기기에만 저장한다.
 */

import { useEffect, useSyncExternalStore } from "react";
import {
  resolve_font_scale,
  should_reflow_single_column,
  type font_scale_value,
} from "@qr-attendance/shared-types";
import type { locale_code } from "@qr-attendance/shared-types";
import { read_storage, write_storage } from "../lib/utils";

export type color_mode = "system" | "light" | "dark";

/** 글꼴: 사이트 기본(KoddiUD 온고딕) 또는 Pretendard */
export type font_family = "ud" | "pretendard";

/** 스캐너 단말: 자동(시간표 + 이 단말의 장소) 또는 특정 행사로 고정 */
export type scanner_mode = "auto" | "fixed";

export interface prefs_state {
  font_scale: font_scale_value;
  color_mode: color_mode;
  font_family: font_family;
  /** 패스를 받기 전(처음 화면·내 정보 찾기)에 고른 언어 */
  onboarding_locale: locale_code;
  /** 이 기기에 열어 둔 패스 (실제 앱의 '기기에 등록된 패스'에 해당). 주소에는 넣지 않는다. */
  selected_pass_token?: string | null;
  /** 앱을 열면 바로 패스(QR) 화면 */
  auto_open_pass: boolean;
  /** QR을 볼 때 화면을 가장 밝게 + 꺼짐 방지 (배터리 20% 이상일 때만) */
  boost_brightness: boolean;
  /** 출석이 인정되면 진동 */
  vibration: boolean;
  scanner_mode: scanner_mode;
  /** 자동 모드에서 이 단말이 놓인 장소 (null이면 모든 장소) */
  scanner_place_id: string | null;
  /** 고정 모드 대상: "schedule:<id>" 또는 "event:<id>" */
  scanner_fixed_target: string | null;
}

const PREFS_KEY = "qr_attendance_proto_prefs_v1";
const DEFAULT_PREFS: prefs_state = {
  font_scale: "system",
  color_mode: "system",
  font_family: "ud",
  onboarding_locale: "ko",
  auto_open_pass: true,
  boost_brightness: true,
  vibration: true,
  scanner_mode: "auto",
  scanner_place_id: null,
  scanner_fixed_target: null,
};
let prefs: prefs_state = { ...DEFAULT_PREFS, ...read_storage<Partial<prefs_state>>(PREFS_KEY, {}) };

export function get_prefs(): prefs_state {
  return prefs;
}
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function use_prefs(): prefs_state {
  return useSyncExternalStore(subscribe, () => prefs, () => prefs);
}

export function set_prefs(patch: Partial<prefs_state>): void {
  prefs = { ...prefs, ...patch };
  write_storage(PREFS_KEY, prefs);
  listeners.forEach((l) => l());
}

/** 기기 글꼴 배율: 브라우저 기본 글자 크기 / 16px */
function get_system_scale(): number {
  const html = document.documentElement;
  const previous = html.style.getPropertyValue("--font_scale");
  html.style.setProperty("--font_scale", "1");
  const size = parseFloat(getComputedStyle(html).fontSize) || 16;
  html.style.setProperty("--font_scale", previous || "1");
  return size / 16;
}

export interface applied_theme {
  theme_bg: string;
  theme_fg: string;
  accent_light: string;
  accent_dark: string;
  focus_light: string;
  focus_dark: string;
}

/** 루트 요소에 글자 배율·1열 전환·화면 모드·테마 색을 반영 */
export function use_apply_prefs(theme: applied_theme): void {
  const { font_scale, color_mode, font_family } = use_prefs();

  useEffect(() => {
    document.documentElement.dataset.font = font_family;
  }, [font_family]);

  useEffect(() => {
    const html = document.documentElement;
    const system_scale = get_system_scale();
    // "system"이면 배율 1 → 브라우저/OS 글자 크기 설정만 적용됨
    const multiplier = resolve_font_scale(font_scale, 1);
    html.style.setProperty("--font_scale", String(multiplier));
    html.classList.toggle("reflow", should_reflow_single_column(multiplier * system_scale));
  }, [font_scale]);

  useEffect(() => {
    const html = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = color_mode === "dark" || (color_mode === "system" && media.matches);
      const theme = dark ? "dark" : "light";
      html.dataset.theme = theme;
      // Native controls and light-dark() resolve against the same explicit mode.
      html.style.colorScheme = theme;
    };
    apply();
    media.addEventListener?.("change", apply);
    return () => media.removeEventListener?.("change", apply);
  }, [color_mode]);

  const { theme_bg, theme_fg, accent_light, accent_dark, focus_light, focus_dark } = theme;
  useEffect(() => {
    const html = document.documentElement;
    html.style.setProperty("--theme_bg", theme_bg);
    html.style.setProperty("--theme_fg", theme_fg);
    html.style.setProperty("--accent_light", accent_light);
    html.style.setProperty("--accent_dark", accent_dark);
    html.style.setProperty("--theme_focus_light", focus_light);
    html.style.setProperty("--theme_focus_dark", focus_dark);
  }, [theme_bg, theme_fg, accent_light, accent_dark, focus_light, focus_dark]);
}
