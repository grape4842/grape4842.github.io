/**
 * 축복 여부 입력: 축복가정(축복 이름 고르기) / 미축복 / 아직 식구 아님.
 * 축복 이름은 직접 쓰지 않고 목록에서 고른다 (표기가 섞이지 않게).
 * 등록 화면(본인·현장)과 관리자 수정 화면이 함께 쓴다. 저장값은 언어와 상관없이 한국어.
 */

import { useState } from "react";
import type { locale_code } from "@qr-attendance/shared-types";
import {
  BLESSING_GUEST,
  BLESSING_NONE,
  BLESSING_UNNAMED,
  YEARLY_BLESSING_FROM,
  get_blessing_choice,
  get_blessing_groups,
  BLESSING_MIN_AGE,
  BLESSING_SPAN_YEARS,
  get_first_blessing_year,
  get_last_blessing_year,
  is_blessing_possible,
  type blessing_choice,
} from "../lib/church_fields";
import { blessing_label, rt } from "../lib/register_i18n";

interface blessing_input_props {
  id_prefix: string;
  value: string;
  on_change: (value: string) => void;
  /** 관리자 화면처럼 질문 제목이 따로 없을 때 "축복 여부" 제목을 보인다 */
  show_legend?: boolean;
  error?: string | null;
  /** 태어난 해. 주면 19살 해부터 25년 동안의 축복만 보인다 */
  birth_year?: number | null;
  /** 화면 언어 (본인 등록). 기본 한국어 */
  locale?: locale_code;
}

export function BlessingInput({ id_prefix, value, on_change, show_legend = false, error = null, birth_year = null, locale = "ko" }: blessing_input_props) {
  const t = (key: Parameters<typeof rt>[1], vars?: Record<string, string | number>) => rt(locale, key, vars);
  const [choice, set_choice] = useState<blessing_choice>(() => get_blessing_choice(value));
  const blessing_name = choice === "blessed" ? value || BLESSING_UNNAMED : BLESSING_UNNAMED;
  const this_year = new Date().getFullYear();
  const groups = get_blessing_groups(new Date(), birth_year);
  const first_year = get_first_blessing_year(birth_year);
  const last_year = get_last_blessing_year(birth_year);
  // 아직 19살 해가 안 된 분은 축복가정을 고를 수 없다
  const too_young = first_year !== null && first_year > this_year;
  // 예전에 직접 적은 값이나 나이와 맞지 않는 값도 지우지 않고 보여 준다
  const is_custom = choice === "blessed" && blessing_name !== BLESSING_UNNAMED && !groups.some((g) => g.options.includes(blessing_name));
  const age_mismatch = choice === "blessed" && !is_blessing_possible(blessing_name, birth_year);
  const error_id = `${id_prefix}_error`;
  const group_titles = [t("bless_group_yearly", { from: YEARLY_BLESSING_FROM }), t("bless_group_history")];

  const pick = (next: blessing_choice) => {
    set_choice(next);
    on_change(next === "none" ? BLESSING_NONE : next === "guest" ? BLESSING_GUEST : next === "blessed" ? blessing_name : "");
  };
  const options: { value: blessing_choice; label: string; hint?: string; disabled?: boolean }[] = [
    {
      value: "blessed",
      label: t("bless_blessed"),
      ...(too_young ? { hint: t("bless_too_young", { age: BLESSING_MIN_AGE }), disabled: choice !== "blessed" } : {}),
    },
    { value: "none", label: t("bless_none") },
    { value: "guest", label: t("bless_guest"), hint: t("bless_guest_hint") },
  ];

  return (
    <fieldset aria-describedby={error ? error_id : undefined}>
      <legend className={show_legend ? "field_label" : "a11y_txt"}>{t("label_blessing_status")}</legend>
      <div className="stack">
        {options.map((option) => (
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
              {option.hint ? <span className="muted choice_hint">{option.hint}</span> : null}
            </span>
          </label>
        ))}
      </div>
      {choice === "blessed" ? (
        <div className="field" style={{ marginTop: "1rem" }}>
          <label htmlFor={`${id_prefix}_name`} className="field_label">
            {t("bless_which")} {t("optional")}
          </label>
          <select
            id={`${id_prefix}_name`}
            className="input"
            aria-describedby={`${id_prefix}_hint`}
            value={blessing_name}
            onChange={(e) => on_change(e.target.value)}
          >
            <option value={BLESSING_UNNAMED}>{t("bless_unknown")}</option>
            {is_custom ? (
              <option value={blessing_name}>
                {blessing_label(locale, blessing_name)} ({age_mismatch ? t("bless_tag_mismatch") : t("bless_tag_outside")})
              </option>
            ) : null}
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label.startsWith("천주축복") ? group_titles[0] : group_titles[1]}>
                {group.options.map((option) => (
                  <option key={option} value={option}>
                    {blessing_label(locale, option)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p id={`${id_prefix}_hint`} className="field_hint">
            {first_year && last_year
              ? `${t("bless_range", { birth: birth_year ?? "", age: BLESSING_MIN_AGE, first: first_year, span: BLESSING_SPAN_YEARS, last: Math.min(last_year, this_year) })} `
              : ""}
            {t("bless_hint_tail")}
          </p>
          {age_mismatch ? <p className="field_error">{t("bless_mismatch")}</p> : null}
        </div>
      ) : null}
      {error ? (
        <p id={error_id} className="field_error">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
