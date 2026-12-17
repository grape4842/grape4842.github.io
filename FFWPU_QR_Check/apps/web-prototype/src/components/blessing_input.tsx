/**
 * 식구 여부 입력: 축복가정(축복 고르기) / 식구(미축복) / 평화대사 / 아직 식구 아님.
 * 축복은 직접 쓰지 않고 관리자가 정한 목록에서만 고른다 (오래된 축복부터).
 * 등록 화면(본인·현장)과 관리자 수정 화면이 함께 쓴다. 저장값은 언어와 상관없이 한국어.
 */

import { useState } from "react";
import type { locale_code } from "@qr-attendance/shared-types";
import {
  BLESSING_GUEST,
  BLESSING_NONE,
  BLESSING_PEACE,
  BLESSING_UNNAMED,
  BLESSING_MIN_AGE,
  BLESSING_SPAN_YEARS,
  get_blessing_choice,
  get_blessing_options,
  get_first_blessing_year,
  get_last_blessing_year,
  is_blessing_possible,
  type blessing_choice,
} from "../lib/church_fields";
import { blessing_label, rt } from "../lib/register_i18n";
import { Reveal } from "./reveal";

interface blessing_input_props {
  id_prefix: string;
  value: string;
  on_change: (value: string) => void;
  /** 관리자 화면처럼 질문 제목이 따로 없을 때 "식구 여부" 제목을 보인다 */
  show_legend?: boolean;
  error?: string | null;
  /** 태어난 해. 주면 19살 해부터 25년 동안의 축복만 보인다 */
  birth_year?: number | null;
  /** 화면 언어 (본인 등록). 기본 한국어 */
  locale?: locale_code;
  /** 관리자가 정한 축복 목록 (항목 설정의 식구 여부 → 축복 목록). 없으면 기본 목록 */
  blessing_list?: readonly string[] | null;
}

export function BlessingInput({
  id_prefix,
  value,
  on_change,
  show_legend = false,
  error = null,
  birth_year = null,
  locale = "ko",
  blessing_list = null,
}: blessing_input_props) {
  const t = (key: Parameters<typeof rt>[1], vars?: Record<string, string | number>) => rt(locale, key, vars);
  const [choice, set_choice] = useState<blessing_choice>(() => get_blessing_choice(value));
  const blessing_name = choice === "blessed" ? value || BLESSING_UNNAMED : BLESSING_UNNAMED;
  const this_year = new Date().getFullYear();
  const options = get_blessing_options(blessing_list, new Date(), birth_year);
  const first_year = get_first_blessing_year(birth_year);
  const last_year = get_last_blessing_year(birth_year);
  // 아직 19살 해가 안 된 분은 축복가정을 고를 수 없다
  const too_young = first_year !== null && first_year > this_year;
  // 예전에 저장된 값이 목록에 없거나 나이와 맞지 않아도 지우지 않고 보여 준다 (담당자가 확인)
  const is_outside = choice === "blessed" && blessing_name !== BLESSING_UNNAMED && !options.includes(blessing_name);
  const age_mismatch = choice === "blessed" && !is_blessing_possible(blessing_name, birth_year);
  const error_id = `${id_prefix}_error`;

  const pick = (next: blessing_choice) => {
    set_choice(next);
    const values: Record<blessing_choice, string> = { blessed: blessing_name, none: BLESSING_NONE, peace: BLESSING_PEACE, guest: BLESSING_GUEST, "": "" };
    on_change(values[next]);
  };
  const choices: { value: blessing_choice; label: string; hint?: string; disabled?: boolean }[] = [
    {
      value: "blessed",
      label: t("bless_blessed"),
      ...(too_young ? { hint: t("bless_too_young", { age: BLESSING_MIN_AGE }), disabled: choice !== "blessed" } : {}),
    },
    { value: "none", label: t("bless_none") },
    { value: "peace", label: t("bless_peace"), hint: t("bless_peace_hint") },
    { value: "guest", label: t("bless_guest"), hint: t("bless_guest_hint") },
  ];

  return (
    <fieldset aria-describedby={error ? error_id : undefined}>
      <legend className={show_legend ? "field_label" : "a11y_txt"}>{t("label_blessing_status")}</legend>
      <div className="choice_list choice_list_column">
        {choices.map((option) => (
          <label key={option.value} className="choice">
            <input
              type="radio"
              name={`${id_prefix}_choice`}
              checked={choice === option.value}
              disabled={option.disabled}
              onChange={() => pick(option.value)}
            />
            <span className="choice_text">
              <span>{option.label}</span>
              {option.hint ? <span className="choice_hint">{option.hint}</span> : null}
            </span>
          </label>
        ))}
      </div>
      <Reveal open={Boolean(choice === "blessed")}>
      {choice === "blessed" ? (
        <div className="field" style={{ marginTop: "1rem" }}>
          <label htmlFor={`${id_prefix}_name`} className="field_label">
            {t("bless_which")} {t("optional")}
          </label>
          <select
            id={`${id_prefix}_name`}
            className="select"
            aria-describedby={`${id_prefix}_hint`}
            value={blessing_name}
            onChange={(e) => on_change(e.target.value)}
          >
            <option value={BLESSING_UNNAMED}>{t("bless_unknown")}</option>
            {is_outside ? (
              <option value={blessing_name}>
                {blessing_label(locale, blessing_name)} ({age_mismatch ? t("bless_tag_mismatch") : t("bless_tag_outside")})
              </option>
            ) : null}
            {options.map((option) => (
              <option key={option} value={option}>
                {blessing_label(locale, option)}
              </option>
            ))}
          </select>
          <p id={`${id_prefix}_hint`} className="field_hint">
            {first_year && last_year
              ? `${t("bless_range", { birth: birth_year ?? "", age: BLESSING_MIN_AGE, first: first_year, span: BLESSING_SPAN_YEARS, last: Math.min(last_year, this_year) })} `
              : ""}
            {t("bless_list_hint")}
          </p>
          {age_mismatch ? <p className="field_error">{t("bless_mismatch")}</p> : null}
        </div>
      ) : null}
      </Reveal>
      {error ? (
        <p id={error_id} className="field_error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
