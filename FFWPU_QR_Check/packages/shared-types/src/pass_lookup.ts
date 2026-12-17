/**
 * 방문자 "내 정보 찾기": 이름 + 휴대폰 번호 끝 4자리, 또는 이름 + 생년월일로 본인 패스를 찾는다.
 * - 5번 연속 맞지 않으면 30초 동안 찾기를 멈춘다 (무작위 대입 방지)
 * - 이름만 맞은 경우와 아무것도 없는 경우를 같은 결과(none)로 돌려준다.
 *   "번호가 다릅니다"라고 알려 주면 그 이름이 명단에 있다는 사실이 드러나기 때문이다.
 * - 결과에 연락처 원문은 넣지 않는다
 */

import type { uuid } from "./models";

export const PASS_LOOKUP_MAX_ATTEMPTS = 5;
export const PASS_LOOKUP_LOCK_MS = 30_000;

export interface pass_lookup_candidate {
  id: uuid;
  deleted_at: string | null;
  contact_phone: string | null;
  /** "YYYY-MM-DD" */
  birth_date?: string | null;
  profile_data: Record<string, string | undefined>;
}

/**
 * found: 한 명 / many: 같은 이름·끝자리가 여럿(담당자 확인) /
 * none: 맞는 분이 없음 (이름만 맞아도 none) / invalid: 입력 형식 오류
 */
export type pass_lookup_status = "found" | "many" | "none" | "invalid";

export interface pass_lookup_result<T> {
  status: pass_lookup_status;
  match: T | null;
}

const normalize_name = (value: string) => value.normalize("NFC").replace(/\s+/g, "").toLowerCase();

/** 끝 4자리: 숫자만 남겨 정확히 4자리일 때만 유효 */
export function normalize_last_four(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  return digits.length === 4 ? digits : null;
}

export function lookup_pass<T extends pass_lookup_candidate>(
  visitors: readonly T[],
  name: string,
  last_four: string,
  name_key = "f_name",
): pass_lookup_result<T> {
  const wanted_name = normalize_name(name);
  const wanted_digits = normalize_last_four(last_four);
  if (!wanted_name || !wanted_digits) return { status: "invalid", match: null };

  return pick_one(
    visitors,
    wanted_name,
    name_key,
    (v) => (v.contact_phone ?? "").replace(/\D/g, "").endsWith(wanted_digits),
  );
}

/** 생년월일 "YYYY-MM-DD"가 실제 있는 날짜일 때만 그대로 돌려준다 */
export function normalize_birth_date(value: string): string | null {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value.trim());
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** 휴대폰이 없는 분을 위한 찾기: 이름 + 생년월일 */
export function lookup_pass_by_birth<T extends pass_lookup_candidate>(
  visitors: readonly T[],
  name: string,
  birth_date: string,
  name_key = "f_name",
): pass_lookup_result<T> {
  const wanted_name = normalize_name(name);
  const wanted_birth = normalize_birth_date(birth_date);
  if (!wanted_name || !wanted_birth) return { status: "invalid", match: null };
  return pick_one(visitors, wanted_name, name_key, (v) => v.birth_date === wanted_birth);
}

function pick_one<T extends pass_lookup_candidate>(
  visitors: readonly T[],
  wanted_name: string,
  name_key: string,
  is_match: (v: T) => boolean,
): pass_lookup_result<T> {
  const matched = visitors.filter(
    (v) => !v.deleted_at && normalize_name(v.profile_data[name_key] ?? "") === wanted_name && is_match(v),
  );
  if (!matched.length) return { status: "none", match: null };
  if (matched.length > 1) return { status: "many", match: null };
  return { status: "found", match: matched[0] ?? null };
}

export interface pass_lookup_guard {
  failures: number;
  /** 이 시각(ms)까지 찾기 멈춤. 없으면 null */
  locked_until: number | null;
}

export const INITIAL_PASS_LOOKUP_GUARD: pass_lookup_guard = { failures: 0, locked_until: null };

/** 지금 멈춘 상태면 남은 초, 아니면 0 */
export function get_lock_seconds_left(guard: pass_lookup_guard, now: number): number {
  if (!guard.locked_until || guard.locked_until <= now) return 0;
  return Math.ceil((guard.locked_until - now) / 1000);
}

/** 찾기 결과를 반영한 새 상태. 성공·여러 명은 실패로 세지 않는다 */
export function record_pass_lookup(guard: pass_lookup_guard, status: pass_lookup_status, now: number): pass_lookup_guard {
  if (status === "found" || status === "many") return { ...INITIAL_PASS_LOOKUP_GUARD };
  if (status === "invalid") return guard;
  // 멈춤이 끝난 뒤의 첫 실패는 새로 센다
  const base = guard.locked_until && guard.locked_until <= now ? INITIAL_PASS_LOOKUP_GUARD : guard;
  const failures = base.failures + 1;
  if (failures >= PASS_LOOKUP_MAX_ATTEMPTS) return { failures, locked_until: now + PASS_LOOKUP_LOCK_MS };
  return { failures, locked_until: null };
}

/** 멈추기 전까지 남은 시도 횟수 */
export function get_attempts_left(guard: pass_lookup_guard): number {
  return Math.max(0, PASS_LOOKUP_MAX_ATTEMPTS - guard.failures);
}
