/**
 * 지원 언어, TTS 언어 코드, 환영 문구 템플릿, 글자 크기 옵션.
 */

export const SUPPORTED_LOCALES = ["ko", "en", "ja", "zh-TW", "zh-CN", "fil"] as const;
export type locale_code = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: locale_code = "ko";

export const LOCALE_LABELS: Record<locale_code, string> = {
  ko: "한국어",
  en: "English",
  ja: "日本語",
  "zh-TW": "繁體中文(台灣)",
  "zh-CN": "简体中文",
  fil: "Filipino",
};

/** 국기 (언어와 1:1이 아니므로 관리자가 바꿀 수 있다) */
export const FLAG_CODES = ["kr", "us", "gb", "jp", "tw", "hk", "cn", "ph"] as const;
export type flag_code = (typeof FLAG_CODES)[number];

export const FLAG_LABELS: Record<flag_code, string> = {
  kr: "대한민국",
  us: "미국",
  gb: "영국",
  jp: "일본",
  tw: "대만",
  hk: "홍콩",
  cn: "중국",
  ph: "필리핀",
};

/** 언어별로 고를 수 있는 국기 (첫 번째가 기본값) */
export const LOCALE_FLAG_OPTIONS: Record<locale_code, flag_code[]> = {
  ko: ["kr"],
  en: ["us", "gb"],
  ja: ["jp"],
  "zh-TW": ["tw", "hk"],
  "zh-CN": ["cn"],
  fil: ["ph"],
};

export function get_default_locale_flags(): Record<locale_code, flag_code> {
  return { ko: "kr", en: "us", ja: "jp", "zh-TW": "tw", "zh-CN": "cn", fil: "ph" };
}

/** Android TextToSpeech / iOS AVSpeechSynthesizer / Web Speech 공용 BCP 47 코드 */
export const TTS_LANGUAGE: Record<locale_code, string> = {
  ko: "ko-KR",
  en: "en-US",
  ja: "ja-JP",
  "zh-TW": "zh-TW",
  "zh-CN": "zh-CN",
  fil: "fil-PH",
};

/** 한·중·일은 단어 단위 줄바꿈, 영어·필리핀어는 긴 단어 강제 줄바꿈 */
export function get_line_break_style(locale: locale_code): { word_break: string; overflow_wrap: string } {
  return locale === "en" || locale === "fil"
    ? { word_break: "normal", overflow_wrap: "anywhere" }
    : { word_break: "keep-all", overflow_wrap: "anywhere" };
}

export function is_supported_locale(value: string): value is locale_code {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export type welcome_template = Partial<Record<locale_code, string>>;

/** 성별 표기 없이 이름만 넣는 기본 환영 문구 */
export const DEFAULT_WELCOME_TEMPLATE: Record<locale_code, string> = {
  ko: "{name}님, 반갑습니다!",
  en: "Welcome, {name}!",
  ja: "{name}様、ようこそ！",
  "zh-TW": "{name}，歡迎您！",
  "zh-CN": "{name}，欢迎您！",
  fil: "Maligayang pagdating, {name}!",
};

/**
 * {변수} 치환. 값이 없는 변수는 빈 문자열.
 * 템플릿이 해당 언어에 없으면 기본 템플릿 → 한국어 순으로 대체.
 */
export function render_welcome_message(
  template: welcome_template,
  locale: locale_code,
  variables: Record<string, string>,
): string {
  const source =
    template[locale]?.trim() ||
    DEFAULT_WELCOME_TEMPLATE[locale] ||
    template.ko ||
    DEFAULT_WELCOME_TEMPLATE.ko;
  return source.replace(/\{(\w+)\}/g, (_match, name: string) => variables[name] ?? "").trim();
}

/** 글자 크기 옵션. "system"은 OS 글자 크기 설정을 그대로 따른다. */
export const FONT_SCALE_OPTIONS = [
  { value: "1", label: "100%" },
  { value: "1.15", label: "115%" },
  { value: "1.3", label: "130%" },
  { value: "1.5", label: "150%" },
  { value: "1.75", label: "175%" },
  { value: "system", label: "기기에 맞춤" },
] as const;

export type font_scale_value = (typeof FONT_SCALE_OPTIONS)[number]["value"];

/** 1열 전환 기준 */
export const REFLOW_SCALE_THRESHOLD = 1.3;

/**
 * 실제 배율 계산. system이면 OS 배율(Android fontScale, iOS Dynamic Type 환산값,
 * 웹은 루트 font-size / 16)을 넘겨받는다.
 */
export function resolve_font_scale(value: font_scale_value, system_scale = 1): number {
  return value === "system" ? system_scale : Number(value);
}

export function should_reflow_single_column(scale: number): boolean {
  return scale >= REFLOW_SCALE_THRESHOLD;
}
