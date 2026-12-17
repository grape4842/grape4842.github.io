/**
 * 화면 설정 묶음: 글자 크기 · 글꼴 · 화면 모드(밝게·어둡게).
 * 모든 화면의 설정 아이콘 레이어 한 곳에서만 보이도록 한 컴포넌트로 모았다.
 * - 방문자 패스: 패스의 설정 레이어 안 (언어·도장·편의 기능과 함께)
 * - 그 밖의 화면(처음·스캐너·관리자): 머리글의 설정 아이콘 레이어
 */

import { useId } from "react";
import { FONT_SCALE_OPTIONS, type font_scale_value, type locale_code } from "@qr-attendance/shared-types";
import { translate, type message_key } from "../lib/i18n";
import { set_prefs, use_prefs, type color_mode, type font_family } from "../store/prefs";

const COLOR_MODES: { value: color_mode; key: message_key }[] = [
  { value: "system", key: "color_mode_system" },
  { value: "light", key: "color_mode_light" },
  { value: "dark", key: "color_mode_dark" },
];

const FONT_FAMILIES: { value: font_family; key: message_key; class_name: string }[] = [
  { value: "ud", key: "font_family_ud", class_name: "font_sample_ud" },
  { value: "pretendard", key: "font_family_pretendard", class_name: "font_sample_pretendard" },
];

export function DisplaySettings({ locale }: { locale: locale_code }) {
  const prefs = use_prefs();
  const t = (key: message_key) => translate(locale, key);
  const scale_name = useId();
  const mode_name = useId();
  const family_name = useId();

  return (
    <>
      <fieldset>
        <legend>{t("menu_font_size")}</legend>
        <div className="choice_list">
          {FONT_SCALE_OPTIONS.map((option) => (
            <label key={option.value} className="choice">
              <input
                type="radio"
                name={scale_name}
                checked={prefs.font_scale === option.value}
                onChange={() => set_prefs({ font_scale: option.value as font_scale_value })}
              />
              <span>{option.value === "system" ? t("menu_font_system") : option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("menu_font_family")}</legend>
        <div className="choice_list">
          {FONT_FAMILIES.map((family) => (
            <label key={family.value} className={`choice ${family.class_name}`}>
              <input
                type="radio"
                name={family_name}
                checked={prefs.font_family === family.value}
                onChange={() => set_prefs({ font_family: family.value })}
              />
              <span>{t(family.key)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>{t("menu_color_mode")}</legend>
        <div className="choice_list">
          {COLOR_MODES.map((mode) => (
            <label key={mode.value} className="choice">
              <input type="radio" name={mode_name} checked={prefs.color_mode === mode.value} onChange={() => set_prefs({ color_mode: mode.value })} />
              <span>{t(mode.key)}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
