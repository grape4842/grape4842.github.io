/**
 * 생년월일 세 칸 (연 4자리 · 월 · 일). 달력 선택기 대신 숫자 입력.
 * fieldset + legend로 묶고, 틀린 칸에 aria-invalid와 오류 문구를 연결한다.
 */

import { useId } from "react";
import type { birth_date_error, birth_date_part, birth_date_parts } from "@qr-attendance/shared-types";

interface birth_date_input_props {
  value: birth_date_parts;
  on_change: (value: birth_date_parts) => void;
  errors: birth_date_error[];
  /** 제목 (기본 "생년월일") */
  legend?: string;
  /** 크게 보여 줄 때 (등록 마법사) */
  large?: boolean;
  id_prefix?: string;
}

const PARTS: { part: birth_date_part; label: string; max_length: number; autocomplete: string; width: string }[] = [
  { part: "year", label: "연", max_length: 4, autocomplete: "bday-year", width: "6rem" },
  { part: "month", label: "월", max_length: 2, autocomplete: "bday-month", width: "4.5rem" },
  { part: "day", label: "일", max_length: 2, autocomplete: "bday-day", width: "4.5rem" },
];

export function BirthDateInput({ value, on_change, errors, legend = "생년월일", large = false, id_prefix }: birth_date_input_props) {
  const auto_id = useId();
  const base = id_prefix ?? `bd${auto_id.replace(/:/g, "")}`;
  const hint_id = `${base}_hint`;
  const error_id = `${base}_error`;
  const has_error = (part: birth_date_part) => errors.some((e) => e.part === part);

  return (
    <fieldset className="birth_date" aria-describedby={errors.length ? `${hint_id} ${error_id}` : hint_id}>
      <legend className={large ? "a11y_txt" : undefined}>{legend}</legend>
      <p id={hint_id} className="field_hint" style={{ margin: "0 0 0.5rem" }}>
        예: 1985 03 07
      </p>
      <div className="row birth_date_row" style={large ? { fontSize: "1.25rem" } : undefined}>
        {PARTS.map(({ part, label, max_length, autocomplete, width }) => (
          <div key={part} className="birth_date_part">
            <input
              id={`${base}_${part}`}
              className="input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={autocomplete}
              maxLength={max_length}
              value={value[part]}
              aria-invalid={has_error(part) ? true : undefined}
              style={{ width }}
              onChange={(e) => on_change({ ...value, [part]: e.target.value.replace(/\D/g, "").slice(0, max_length) })}
            />
            <label htmlFor={`${base}_${part}`} className="field_label">
              {label}
            </label>
          </div>
        ))}
      </div>
      {errors.length ? (
        <div id={error_id}>
          {errors.map((e) => (
            <p key={e.part + e.message} className="field_error" style={{ margin: "0.5rem 0 0" }}>
              {e.message}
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
