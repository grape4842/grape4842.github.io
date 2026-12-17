/** "다음부터 지문(얼굴)으로 찾기" 설정 버튼. 쓸 수 없는 기기에서는 아무것도 보이지 않는다 */

import { useEffect, useState } from "react";
import { announce } from "./announcer";
import { has_biometric_link, is_biometric_available, register_biometric } from "../lib/biometric";
import type { message_key } from "../lib/i18n";
import { Icon } from "./icons";

interface biometric_setup_props {
  visitor_id: string;
  display_name: string;
  org_name: string;
  t: (key: message_key) => string;
}

export function BiometricSetup({ visitor_id, display_name, org_name, t }: biometric_setup_props) {
  const [available, set_available] = useState(false);
  const [linked, set_linked] = useState(() => has_biometric_link(visitor_id));
  const [busy, set_busy] = useState(false);
  const [message, set_message] = useState("");

  useEffect(() => {
    let alive = true;
    void is_biometric_available().then((ok) => alive && set_available(ok));
    return () => {
      alive = false;
    };
  }, []);

  if (!available) return null;
  if (linked) {
    return (
      <p className="notice notice_ok" role="status">
        <span aria-hidden="true">✓ </span>
        {message || t("bio_setup_on")}
      </p>
    );
  }

  const setup = async () => {
    set_busy(true);
    const ok = await register_biometric(visitor_id, display_name, org_name);
    set_busy(false);
    const text = t(ok ? "bio_setup_done" : "bio_setup_failed");
    set_message(text);
    announce(text);
    if (ok) set_linked(true);
  };

  return (
    <div className="stack">
      <button type="button" className="btn btn_block" onClick={() => void setup()} disabled={busy} aria-describedby={`bio_hint_${visitor_id}`}>
        <Icon name="fingerprint" />
        <span>{t("bio_setup")}</span>
      </button>
      <p id={`bio_hint_${visitor_id}`} className="field_hint">
        {message || t("bio_setup_hint")}
      </p>
    </div>
  );
}
