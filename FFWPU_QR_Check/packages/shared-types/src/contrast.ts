/**
 * WCAG 2.2 명도 대비 계산 및 자동 보정.
 *
 * get_accessible_contrast_color()는 글자색만 고르지 않는다.
 * 흰/검 글자 중 어느 쪽으로도 목표 대비(기본 7:1)가 안 나오면
 * 테마 색의 색상(H)·채도(S)는 유지하고 명도(L)만 최소한으로 조정해
 * 목표를 반드시 달성한다.
 */

export type wcag_level = "AAA" | "AA" | "fail";

export interface rgb {
  r: number;
  g: number;
  b: number;
}

interface hsl {
  h: number;
  s: number;
  l: number;
}

export const WCAG_AAA_NORMAL = 7;
export const WCAG_AA_NORMAL = 4.5;
export const WCAG_AA_LARGE = 3;

const HEX_PATTERN = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** #abc / #aabbcc / abc → #aabbcc (소문자) */
export function normalize_hex(hex: string): string {
  const match = HEX_PATTERN.exec(hex.trim());
  if (!match?.[1]) throw new Error(`올바르지 않은 HEX 색상: ${hex}`);
  const body = match[1].toLowerCase();
  const full = body.length === 3 ? [...body].map((c) => c + c).join("") : body;
  return `#${full}`;
}

/** 가능하면 세 자리로 줄인다: #aabbcc → #abc */
export function compact_hex(hex: string): string {
  const full = normalize_hex(hex);
  const [, r1, r2, g1, g2, b1, b2] = full;
  return r1 === r2 && g1 === g2 && b1 === b2 ? `#${r1}${g1}${b1}` : full;
}

export function hex_to_rgb(hex: string): rgb {
  const full = normalize_hex(hex);
  return {
    r: parseInt(full.slice(1, 3), 16),
    g: parseInt(full.slice(3, 5), 16),
    b: parseInt(full.slice(5, 7), 16),
  };
}

export function rgb_to_hex({ r, g, b }: rgb): string {
  const to_hex = (value: number) =>
    Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, "0");
  return `#${to_hex(r)}${to_hex(g)}${to_hex(b)}`;
}

/** WCAG 2.2 상대 휘도 (임계값 0.04045) */
export function get_relative_luminance(hex: string): number {
  const { r, g, b } = hex_to_rgb(hex);
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

export function get_contrast_ratio(hex_a: string, hex_b: string): number {
  const la = get_relative_luminance(hex_a);
  const lb = get_relative_luminance(hex_b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** 화면 표기용: 소수 둘째 자리에서 내림 (6.996 → 6.99, 7로 올려 표기하지 않음) */
export function format_ratio(ratio: number): string {
  return `${(Math.floor(ratio * 100) / 100).toFixed(2)}:1`;
}

export function get_wcag_level(ratio: number, is_large_text = false): wcag_level {
  if (ratio >= (is_large_text ? WCAG_AA_NORMAL : WCAG_AAA_NORMAL)) return "AAA";
  if (ratio >= (is_large_text ? WCAG_AA_LARGE : WCAG_AA_NORMAL)) return "AA";
  return "fail";
}

function rgb_to_hsl({ r, g, b }: rgb): hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h / 6, s, l };
}

function hsl_to_rgb({ h, s, l }: hsl): rgb {
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
  const hue_to_channel = (p: number, q: number, t: number) => {
    let tn = t;
    if (tn < 0) tn += 1;
    if (tn > 1) tn -= 1;
    if (tn < 1 / 6) return p + (q - p) * 6 * tn;
    if (tn < 1 / 2) return q;
    if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: hue_to_channel(p, q, h + 1 / 3) * 255,
    g: hue_to_channel(p, q, h) * 255,
    b: hue_to_channel(p, q, h - 1 / 3) * 255,
  };
}

/**
 * 고정 글자색(fg)에 대해 목표 대비를 만족하면서 원래 명도에 가장 가까운 배경색을
 * 이분 탐색으로 찾는다. direction: 어둡게(-1) 또는 밝게(+1).
 * HSL 명도는 H·S 고정 시 휘도에 대해 단조이므로 이분 탐색이 성립한다.
 */
function search_lightness(base: hsl, fg_hex: string, target: number, direction: -1 | 1): string {
  const meets = (l: number) => get_contrast_ratio(rgb_to_hex(hsl_to_rgb({ ...base, l })), fg_hex) >= target;
  // 탐색 구간: [가까운 쪽(실패 가능), 끝값(반드시 성공: 검정 또는 흰색)]
  let near = base.l;
  let far = direction === -1 ? 0 : 1;
  if (!meets(far)) return rgb_to_hex(hsl_to_rgb({ ...base, l: far }));
  for (let i = 0; i < 40; i += 1) {
    const mid = (near + far) / 2;
    if (meets(mid)) far = mid;
    else near = mid;
  }
  return rgb_to_hex(hsl_to_rgb({ ...base, l: far }));
}

export interface contrast_constraint {
  against_hex: string;
  min_ratio: number;
}

/**
 * 색상(H)·채도(S)는 그대로 두고 명도(L)만 바꿔 모든 조건을 만족하는 색 중
 * 원래 명도에 가장 가까운 색을 찾는다. 만족하는 명도가 없으면 null.
 * (예: 도장 색을 흰 칸·어두운 칸 모두와 3:1 이상으로)
 */
export function fit_lightness(hex: string, constraints: readonly contrast_constraint[]): string | null {
  const source = normalize_hex(hex);
  const meets = (candidate: string) => constraints.every((c) => get_contrast_ratio(candidate, c.against_hex) >= c.min_ratio);
  if (meets(source)) return source;
  const base = rgb_to_hsl(hex_to_rgb(source));
  for (let step = 1; step <= 200; step += 1) {
    const delta = step / 200;
    for (const l of [base.l - delta, base.l + delta]) {
      if (l < 0 || l > 1) continue;
      const candidate = rgb_to_hex(hsl_to_rgb({ ...base, l }));
      if (meets(candidate)) return candidate;
    }
  }
  return null;
}

/** 여러 점(일러스트 픽셀 등) 중 가장 나쁜 대비 */
export function get_worst_ratio(foreground_hex: string, sample_hexes: readonly string[]): number {
  if (sample_hexes.length === 0) return 21;
  return Math.min(...sample_hexes.map((sample) => get_contrast_ratio(foreground_hex, sample)));
}

/** 흰 글자·검정 글자 중 대비가 높은 쪽 */
export function pick_text_color(background_hex: string, light = "#fff", dark = "#000"): { foreground_hex: string; ratio: number } {
  const light_ratio = get_contrast_ratio(background_hex, light);
  const dark_ratio = get_contrast_ratio(background_hex, dark);
  return light_ratio >= dark_ratio
    ? { foreground_hex: normalize_hex(light), ratio: light_ratio }
    : { foreground_hex: normalize_hex(dark), ratio: dark_ratio };
}

export interface accessible_color_result {
  /** 관리자가 고른 원래 색 */
  source_hex: string;
  /** 버튼 등에 실제 적용할 배경색 (보정 후) */
  background_hex: string;
  /** 배경 위 글자색 */
  foreground_hex: string;
  ratio: number;
  level: wcag_level;
  /** 배경색이 보정되었는지 */
  adjusted: boolean;
}

export interface accessible_color_options {
  target_ratio?: number;
  light_foreground?: string;
  dark_foreground?: string;
}

export function get_accessible_contrast_color(
  theme_hex: string,
  options: accessible_color_options = {},
): accessible_color_result {
  const target = options.target_ratio ?? WCAG_AAA_NORMAL;
  const light_fg = normalize_hex(options.light_foreground ?? "#fff");
  const dark_fg = normalize_hex(options.dark_foreground ?? "#000");
  const source = normalize_hex(theme_hex);

  const build = (background: string, foreground: string, adjusted: boolean): accessible_color_result => {
    const ratio = get_contrast_ratio(background, foreground);
    return {
      source_hex: source,
      background_hex: background,
      foreground_hex: foreground,
      ratio,
      level: get_wcag_level(ratio),
      adjusted,
    };
  };

  const light_ratio = get_contrast_ratio(source, light_fg);
  const dark_ratio = get_contrast_ratio(source, dark_fg);
  if (Math.max(light_ratio, dark_ratio) >= target) {
    return build(source, light_ratio >= dark_ratio ? light_fg : dark_fg, false);
  }

  // 두 방향 모두 계산해 원래 색에서 명도 변화가 적은 쪽을 고른다.
  const base = rgb_to_hsl(hex_to_rgb(source));
  const darker = search_lightness(base, light_fg, target, -1);
  const lighter = search_lightness(base, dark_fg, target, 1);
  const darker_delta = Math.abs(rgb_to_hsl(hex_to_rgb(darker)).l - base.l);
  const lighter_delta = Math.abs(rgb_to_hsl(hex_to_rgb(lighter)).l - base.l);

  return darker_delta <= lighter_delta
    ? build(darker, light_fg, true)
    : build(lighter, dark_fg, true);
}
