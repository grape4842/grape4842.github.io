/**
 * 동적 항목 입력 컴포넌트 (등록 마법사·관리자 수정 공용).
 * - text   : 글자 입력
 * - select : 큰 라디오 타일 (선택지가 8개를 넘으면 선택 상자)
 * - hybrid : 라디오 타일(또는 선택 상자) + "기타(직접 쓰기)" 선택 시 입력칸
 */

import { useId, useState } from "react";
import { normalize_input_value, type field_schema } from "@qr-attendance/shared-types";
import { Reveal } from "./reveal";

interface field_input_props {
  field: field_schema;
  value: string;
  on_change: (value: string) => void;
  /** 화면에 보일 질문/레이블 (없으면 항목명) */
  label?: string;
  error?: string | null;
  autofocus?: boolean;
  /** 선택지 값(저장값)을 화면 언어로 보여 줄 때 */
  option_label?: (option: string) => string;
  /** "(필수)" 표시 문구 */
  required_text?: string;
}

const OTHER_VALUE = "__other__";
/** 선택지가 이보다 많으면 라디오 대신 선택 상자로 보인다 */
export const RADIO_MAX_OPTIONS = 8;

export function FieldInput({ field, value, on_change, label, error, autofocus, option_label = (o) => o, required_text = "(필수)" }: field_input_props) {
  const base_id = useId();
  const error_id = `${base_id}_error`;
  const display_label = label ?? field.label;
  const options = (field.options ?? []).filter((o) => normalize_input_value(o));
  const is_known_option = options.includes(value);
  const [other_selected, set_other_selected] = useState(field.type === "hybrid" && !!value && !is_known_option);

  if (field.type === "text") {
    return (
      <div className="field">
        <label htmlFor={base_id} className="field_label">
          {display_label}
          {field.required ? <span className="muted"> {required_text}</span> : null}
        </label>
        <input
          id={base_id}
          className="input"
          value={value}
          autoFocus={autofocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? error_id : undefined}
          required={field.required}
          autoComplete={field.key === "f_name" ? "name" : "off"}
          onChange={(e) => on_change(e.target.value)}
        />
        {error ? (
          <p id={error_id} className="field_error">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  const selected = other_selected ? OTHER_VALUE : is_known_option ? value : "";

  if (options.length > RADIO_MAX_OPTIONS) {
    return (
      <div className="field">
        <label htmlFor={base_id} className="field_label">
          {display_label}
          {field.required ? <span className="muted"> {required_text}</span> : null}
        </label>
        <select
          id={base_id}
          className="select"
          value={selected}
          autoFocus={autofocus}
          required={field.required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? error_id : undefined}
          onChange={(e) => {
            const next = e.target.value;
            if (next === OTHER_VALUE) {
              set_other_selected(true);
              on_change(is_known_option ? "" : value);
            } else {
              set_other_selected(false);
              on_change(next);
            }
          }}
        >
          <option value="">선택</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option_label(option)}
            </option>
          ))}
          {field.type === "hybrid" ? <option value={OTHER_VALUE}>기타 (직접 쓰기)</option> : null}
        </select>
        <Reveal open={Boolean(field.type === "hybrid" && other_selected)}>
        {field.type === "hybrid" && other_selected ? (
          <div className="field">
            <label htmlFor={`${base_id}_other`} className="field_label">
              {field.label} 직접 쓰기
            </label>
            <input id={`${base_id}_other`} className="input" value={is_known_option ? "" : value} onChange={(e) => on_change(e.target.value)} />
          </div>
        ) : null}
        </Reveal>
        {error ? (
          <p id={error_id} className="field_error">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <fieldset aria-describedby={error ? error_id : undefined}>
      <legend className="field_label">
        {display_label}
        {field.required ? <span className="muted"> {required_text}</span> : null}
      </legend>
      <div className="choice_list">
        {options.map((option, index) => (
          <label key={option} className="choice">
            <input
              type="radio"
              name={base_id}
              value={option}
              checked={selected === option}
              autoFocus={autofocus && index === 0 && !selected}
              onChange={() => {
                set_other_selected(false);
                on_change(option);
              }}
            />
            <span>{option_label(option)}</span>
          </label>
        ))}
        {field.type === "hybrid" ? (
          <label className="choice">
            <input
              type="radio"
              name={base_id}
              value={OTHER_VALUE}
              checked={selected === OTHER_VALUE}
              onChange={() => {
                set_other_selected(true);
                on_change(is_known_option ? "" : value);
              }}
            />
            <span>기타 (직접 쓰기)</span>
          </label>
        ) : null}
      </div>
      <Reveal open={Boolean(field.type === "hybrid" && other_selected)}>
      {field.type === "hybrid" && other_selected ? (
        <div className="field" style={{ marginTop: "0.75rem" }}>
          <label htmlFor={`${base_id}_other`} className="field_label">
            {field.label} 직접 쓰기
          </label>
          <input
            id={`${base_id}_other`}
            className="input"
            value={is_known_option ? "" : value}
            autoFocus
            aria-invalid={error ? true : undefined}
            onChange={(e) => on_change(e.target.value)}
          />
        </div>
      ) : null}
      </Reveal>
      {error ? (
        <p id={error_id} className="field_error" style={{ marginTop: "0.5rem" }}>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
