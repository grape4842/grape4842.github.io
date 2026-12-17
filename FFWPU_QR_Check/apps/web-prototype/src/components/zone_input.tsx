import type { locale_code } from "@qr-attendance/shared-types";
import { ADULT_ZONES } from "../lib/church_fields";
import { group_label, rt } from "../lib/register_i18n";

interface zone_input_props {
  id: string;
  value: string;
  on_change: (value: string) => void;
  locale?: locale_code;
}

/** 청년대학부·성화를 고른 사람만 보이는 구역 선택 (안 골라도 된다) */
export function ZoneInput({ id, value, on_change, locale = "ko" }: zone_input_props) {
  const hint_id = `${id}_hint`;
  return (
    <div className="field">
      <label htmlFor={id} className="field_label">
        {rt(locale, "zone_label")} <span className="muted">{rt(locale, "optional")}</span>
      </label>
      <select id={id} className="select" value={value} aria-describedby={hint_id} onChange={(e) => on_change(e.target.value)}>
        <option value="">{rt(locale, "zone_none")}</option>
        {ADULT_ZONES.map((zone) => (
          <option key={zone} value={zone}>
            {group_label(locale, zone)}
          </option>
        ))}
      </select>
      <p id={hint_id} className="field_hint">
        {rt(locale, "zone_hint")}
      </p>
    </div>
  );
}
