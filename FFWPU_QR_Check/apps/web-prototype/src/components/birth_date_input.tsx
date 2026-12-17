/**
 * 생년월일 세 칸: 연은 숫자 4자리 입력, 월·일은 선택 상자(달력 선택기는 쓰지 않음).
 * 일 목록은 고른 연·월에 맞춰 28~31일로 바뀐다.
 * fieldset + legend로 묶고, 틀린 칸에 aria-invalid와 오류 문구를 연결한다.
 */

import { useId, type ChangeEvent } from "react";
import { get_days_in_month, type birth_date_error, type birth_date_part, type birth_date_parts, type locale_code } from "@qr-attendance/shared-types";
import { birth_error_text, rt } from "../lib/register_i18n";

interface birth_date_input_props {
  value: birth_date_parts;
  on_change: (value: birth_date_parts) => void;
  errors: birth_date_error[];
  /** 제목 (기본 "생년월일") */
  legend?: string;
  /** 크게 보여 줄 때 (등록 마법사) */
  large?: boolean;
  id_prefix?: string;
  /** 화면 언어 (본인 등록·내 정보 찾기). 기본 한국어 */
  locale?: locale_code;
}

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1));

/** 그 달의 날 수. 월을 모르면 31, 연을 모르면 윤년(2000)으로 보아 2월 29일도 고를 수 있게 한다 */
function get_day_count(year: string, month: string): number {
  const m = Number(month);
  if (!m) return 31;
  return get_days_in_month(year.length === 4 && Number(year) ? Number(year) : 2000, m);
}

export function BirthDateInput({ value, on_change, errors, legend, large = false, id_prefix, locale = "ko" }: birth_date_input_props) {
  const auto_id = useId();
  const base = id_prefix ?? `bd${auto_id.replace(/:/g, "")}`;
  const hint_id = `${base}_hint`;
  const error_id = `${base}_error`;
  const has_error = (part: birth_date_part) => errors.some((e) => e.part === part);
  const day_count = get_day_count(value.year, value.month);
  const days = Array.from({ length: day_count }, (_, i) => String(i + 1));
  // 2월 31일처럼 맞지 않게 된 날은 지우지 않고 남겨 두어 검사에서 알려 준다
  if (value.day && !days.includes(String(Number(value.day)))) days.push(value.day);
  const select_props = (part: "month" | "day") => ({
    id: `${base}_${part}`,
    className: "select birth_date_select",
    value: value[part] ? String(Number(value[part])) : "",
    "aria-invalid": has_error(part) ? true : undefined,
    onChange: (e: ChangeEvent<HTMLSelectElement>) => on_change({ ...value, [part]: e.target.value }),
  });

  return (
    <fieldset className="birth_date" aria-describedby={errors.length ? `${hint_id} ${error_id}` : hint_id}>
      <legend className={large ? "a11y_txt" : undefined}>{legend ?? rt(locale, "birth_legend")}</legend>
      <p id={hint_id} className="field_hint" style={{ margin: "0 0 0.5rem" }}>
        {rt(locale, "birth_hint")}
      </p>
      <div className="row birth_date_row" style={large ? { fontSize: "1.25rem" } : undefined}>
        <div className="birth_date_part">
          <input
            id={`${base}_year`}
            className="input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="bday-year"
            maxLength={4}
            value={value.year}
            aria-invalid={has_error("year") ? true : undefined}
            style={{ width: "6rem" }}
            onChange={(e) => on_change({ ...value, year: e.target.value.replace(/\D/g, "").slice(0, 4) })}
          />
          <label htmlFor={`${base}_year`} className="field_label">
            {rt(locale, "birth_year")}
          </label>
        </div>
        <div className="birth_date_part">
          <select {...select_props("month")} autoComplete="bday-month">
            <option value="">{rt(locale, "select_placeholder")}</option>
            {MONTHS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <label htmlFor={`${base}_month`} className="field_label">
            {rt(locale, "birth_month")}
          </label>
        </div>
        <div className="birth_date_part">
          <select {...select_props("day")} autoComplete="bday-day">
            <option value="">{rt(locale, "select_placeholder")}</option>
            {days.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          <label htmlFor={`${base}_day`} className="field_label">
            {rt(locale, "birth_day")}
          </label>
        </div>
      </div>
      {errors.length ? (
        <div id={error_id}>
          {errors.map((e) => (
            <p key={e.part + e.message} className="field_error" style={{ margin: "0.5rem 0 0" }}>
              {birth_error_text(locale, e)}
            </p>
          ))}
        </div>
      ) : null}
    </fieldset>
  );
}

/** 오류가 난 첫 칸으로 초점 이동 */
export function focus_birth_date_part(id_prefix: string, part: birth_date_part): void {
  document.getElementById(`${id_prefix}_${part}`)?.focus();
}
