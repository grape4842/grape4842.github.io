/**
 * 언어 고르기: 국기 + 언어 이름 라디오 칸 (선택지 6개라 선택 상자 대신 라디오).
 * 언어 이름은 그 언어로 쓰고 lang 속성을 붙여 화면 읽기 프로그램이 제 발음으로 읽게 한다.
 */

import { useId } from "react";
import { LOCALE_LABELS, SUPPORTED_LOCALES, type locale_code } from "@qr-attendance/shared-types";
import { FlagIcon } from "./flag_icon";

interface language_picker_props {
  legend: string;
  value: locale_code;
  on_change: (locale: locale_code) => void;
}

export function LanguagePicker({ legend, value, on_change }: language_picker_props) {
  const name = useId();
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="choice_list">
        {SUPPORTED_LOCALES.map((code) => (
          <label key={code} className="choice" lang={code}>
            <input type="radio" name={name} checked={value === code} onChange={() => on_change(code)} />
            <FlagIcon locale={code} />
            <span>{LOCALE_LABELS[code]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
