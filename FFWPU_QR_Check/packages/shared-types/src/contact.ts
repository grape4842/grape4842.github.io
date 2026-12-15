/**
 * 연락처 정규화·표시·가림 처리, 기기 표시 이름.
 * DB에는 E.164(+821012345678)로 저장하고, 화면에는 국내 형식(010-1234-5678)으로 보여준다.
 */

import type { visitor_device } from "./models";

const E164_PATTERN = /^\+[1-9]\d{7,14}$/;

export function is_e164(value: string): boolean {
  return E164_PATTERN.test(value);
}

/**
 * 사용자가 입력한 번호를 E.164로 바꾼다. 해석할 수 없으면 null.
 * - "010-1234-5678", "010 1234 5678", "01012345678" → +821012345678
 * - "+81 90-1234-5678" 처럼 +로 시작하면 국가번호를 그대로 사용
 * - 전각 숫자(０１０)도 처리
 */
export function normalize_phone_number(input: string, default_country_code = "82"): string | null {
  const half_width = input.normalize("NFKC").trim();
  if (!half_width) return null;

  const has_plus = half_width.startsWith("+");
  const digits = half_width.replace(/\D/g, "");
  if (!digits) return null;

  let e164: string;
  if (has_plus) e164 = `+${digits}`;
  else if (digits.startsWith("00")) e164 = `+${digits.slice(2)}`; // 국제 전화 접두어
  else if (digits.startsWith("0")) e164 = `+${default_country_code}${digits.slice(1)}`;
  else e164 = `+${default_country_code}${digits}`;

  return is_e164(e164) ? e164 : null;
}

/** 한국 번호를 국내 표기로 (지역번호 02 포함). 해외 번호는 E.164 그대로. */
export function format_phone_display(e164: string | null | undefined): string {
  if (!e164) return "";
  if (!e164.startsWith("+82")) return e164;
  const national = `0${e164.slice(3)}`;
  if (national.startsWith("02")) {
    return national.length === 9
      ? `${national.slice(0, 2)}-${national.slice(2, 5)}-${national.slice(5)}`
      : `${national.slice(0, 2)}-${national.slice(2, 6)}-${national.slice(6)}`;
  }
  if (national.length === 11) return `${national.slice(0, 3)}-${national.slice(3, 7)}-${national.slice(7)}`;
  if (national.length === 10) return `${national.slice(0, 3)}-${national.slice(3, 6)}-${national.slice(6)}`;
  return national;
}

/** 목록 화면용 가림 처리: 010-****-5678 (끝 4자리만 노출) */
export function mask_phone_display(e164: string | null | undefined): string {
  const display = format_phone_display(e164);
  if (!display) return "";
  const parts = display.split("-");
  if (parts.length === 3) return `${parts[0]}-${"*".repeat(parts[1]?.length ?? 4)}-${parts[2]}`;
  return display.length > 4 ? `${"*".repeat(display.length - 4)}${display.slice(-4)}` : display;
}

const PLATFORM_LABELS: Record<visitor_device["platform"], string> = {
  android: "Android 기기",
  ios: "iPhone/iPad",
  web: "웹 브라우저",
};

/** 관리자 화면 기기 표시: "Galaxy S25 Ultra (SM-S938N)" → 이름만/모델만/플랫폼 순으로 대체 */
export function get_device_label(device: Pick<visitor_device, "device_name" | "device_model" | "platform">): string {
  const name = device.device_name?.trim();
  const model = device.device_model?.trim();
  if (name && model && name !== model) return `${name} (${model})`;
  return name || model || PLATFORM_LABELS[device.platform];
}
