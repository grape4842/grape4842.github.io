/**
 * 생년월일: 연·월·일 세 칸 입력을 검증하고 "YYYY-MM-DD"로 저장한다.
 * 명단에는 월·일만 보여 준다 (연도는 수정 화면에서만).
 */

export interface birth_date_parts {
  year: string;
  month: string;
  day: string;
}

export type birth_date_part = "year" | "month" | "day";

/** 오류 종류: 화면이 다른 언어로 문구를 만들 때 쓴다 (message는 한국어) */
export type birth_date_error_code = "required" | "year_range" | "month" | "day" | "future";

export interface birth_date_error {
  /** 어느 칸이 틀렸는지 (초점을 옮길 칸) */
  part: birth_date_part;
  code: birth_date_error_code;
  message: string;
  /** year_range: 가장 늦은 해, day: 그 달의 마지막 날 */
  limit?: number;
}

export interface birth_date_result {
  /** 올바르면 "YYYY-MM-DD", 비었거나 틀리면 null */
  value: string | null;
  errors: birth_date_error[];
}

export const BIRTH_YEAR_MIN = 1900;

const DIGITS = /^\d+$/;

export function get_days_in_month(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function to_number(text: string): number | null {
  const trimmed = text.trim();
  return DIGITS.test(trimmed) ? Number(trimmed) : null;
}

/**
 * 세 칸 검증. required가 false면 세 칸이 모두 비었을 때 오류 없이 null.
 * 오류 문구는 칸 이름으로 말한다 (예: "태어난 달을 골라 주세요.").
 */
export function validate_birth_date(parts: birth_date_parts, required = true, today = new Date()): birth_date_result {
  const empty = !parts.year.trim() && !parts.month.trim() && !parts.day.trim();
  if (empty) {
    return required
      ? { value: null, errors: [{ part: "year", code: "required", message: "생년월일을 적어 주세요." }] }
      : { value: null, errors: [] };
  }

  const errors: birth_date_error[] = [];
  const this_year = today.getFullYear();
  const year = to_number(parts.year);
  const month = to_number(parts.month);
  const day = to_number(parts.day);

  if (year === null || parts.year.trim().length !== 4 || year < BIRTH_YEAR_MIN || year > this_year) {
    errors.push({ part: "year", code: "year_range", limit: this_year, message: `태어난 해는 ${BIRTH_YEAR_MIN}부터 ${this_year} 사이의 네 자리 숫자로 적어 주세요.` });
  }
  if (month === null || month < 1 || month > 12) {
    errors.push({ part: "month", code: "month", message: "태어난 달을 골라 주세요." });
  }
  const max_day = year !== null && month !== null && month >= 1 && month <= 12 ? get_days_in_month(year, month) : 31;
  if (day === null || day < 1 || day > max_day) {
    errors.push({ part: "day", code: "day", limit: max_day, message: `태어난 날을 골라 주세요. 이 달은 ${max_day}일까지 있어요.` });
  }
  if (errors.length || year === null || month === null || day === null) return { value: null, errors };

  const value = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const today_key = `${this_year}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  if (value > today_key) return { value: null, errors: [{ part: "year", code: "future", message: "오늘 이후 날짜는 적을 수 없습니다." }] };
  return { value, errors: [] };
}

/** "1985-03-07" → { year: "1985", month: "3", day: "7" } (수정 화면 채우기) */
export function split_birth_date(value: string | null | undefined): birth_date_parts {
  const match = value ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!match) return { year: "", month: "", day: "" };
  return { year: match[1] ?? "", month: String(Number(match[2])), day: String(Number(match[3])) };
}

/** 명단용 월·일 표기: "1985-03-07" → "3월 7일" */
export function format_birthday_md(value: string | null | undefined): string {
  const parts = split_birth_date(value);
  return parts.month ? `${parts.month}월 ${parts.day}일` : "";
}

/** 확인 화면용 전체 표기: "1985-03-07" → "1985년 3월 7일" */
export function format_birth_date_full(value: string | null | undefined): string {
  const parts = split_birth_date(value);
  return parts.year ? `${parts.year}년 ${parts.month}월 ${parts.day}일` : "";
}
