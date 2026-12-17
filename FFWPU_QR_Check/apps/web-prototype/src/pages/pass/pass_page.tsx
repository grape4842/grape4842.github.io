/**
 * 방문자 패스 (읽기 전용).
 * 실제 앱은 등록된 기기에서 바로 자기 패스가 열린다. 프로토타입은 데모용 선택 화면을 둔다.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { get_active_fields } from "@qr-attendance/shared-types";
import { use_page_title } from "../../components/use_page_title";
import { get_visitor_name, redeem_pass_claim, register_device, use_app_state, type pass_claim_result } from "../../store/store";
import { use_route } from "../../lib/router";
import { translate } from "../../lib/i18n";
import { collect_device_report } from "../../lib/device_info";
import { set_prefs, use_prefs } from "../../store/prefs";
import { PassView } from "./pass_view";
import { PassOnboarding } from "./pass_onboarding";
import { Icon } from "../../components/icons";

export function PassPage() {
  const route = use_route();
  const claim_code = route[1] === "claim" ? (route[2] ?? "") : null;
  const [claim_result, set_claim_result] = useState<pass_claim_result | null>(null);
  const handled_code = useRef<string | null>(null);

  // 담당자가 보여 준 "패스 옮기기" QR을 새 휴대폰으로 찍었을 때 (#pass-claim-코드)
  useEffect(() => {
    if (claim_code === null || handled_code.current === claim_code) return;
    handled_code.current = claim_code;
    const next = redeem_pass_claim(claim_code);
    if (next.status === "ok") set_prefs({ selected_pass_token: next.visitor.qr_token });
    set_claim_result(next);
    // 1회용 코드가 방문 기록에 남지 않게 주소에서 지운다
    window.history.replaceState(null, "", `${window.location.pathname}#pass`);
  }, [claim_code]);

  if (claim_result) return <ClaimResult result={claim_result} on_close={() => set_claim_result(null)} />;
  if (claim_code !== null) return null;
  return <PassHome />;
}

function ClaimResult({ result, on_close }: { result: pass_claim_result; on_close: () => void }) {
  const locale = use_prefs().onboarding_locale;
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  use_page_title(t("claim_title"));
  const message =
    result.status === "ok" ? t("claim_ok") : result.status === "expired" ? t("claim_expired") : result.status === "used" ? t("claim_used") : t("claim_unknown");
  return (
    <div className="page page_narrow onboard" lang={locale}>
      <h1 className="onboard_title">{t("claim_title")}</h1>
      <p className={result.status === "ok" ? "notice" : "notice notice_danger"} role="status">
        {message}
      </p>
      <button type="button" className="btn btn_primary btn_block" onClick={on_close}>
        {result.status === "ok" ? t("pass_title") : t("claim_go_find")}
      </button>
    </div>
  );
}

function PassHome() {
  const token = use_prefs().selected_pass_token ?? null;
  const visitor = use_app_state((s) => (token ? s.visitors.find((v) => v.qr_token === token && !v.deleted_at) ?? null : null));

  // 패스를 처음 연 기기를 등록(기기 모델·OS 기록), 이후엔 마지막 사용 시각 갱신
  const visitor_id = visitor?.id ?? null;
  const [device_notice, set_device_notice] = useState<string | null>(null);
  useEffect(() => {
    if (!visitor_id) return;
    let cancelled = false;
    void collect_device_report().then((report) => {
      if (cancelled) return;
      const result = register_device(visitor_id, report);
      set_device_notice(result === "limit" ? "이 기기에 보관할 수 있는 패스 수를 넘었습니다. 담당자에게 문의해 주세요." : null);
    });
    return () => {
      cancelled = true;
    };
  }, [visitor_id]);

  const [demo_picker, set_demo_picker] = useState(false);
  if (!token) return demo_picker ? <PassPicker on_back={() => set_demo_picker(false)} /> : <PassOnboarding on_demo_pick={() => set_demo_picker(true)} />;
  if (!visitor) {
    return (
      <div className="page page_narrow">
        <h1>패스를 찾을 수 없습니다</h1>
        <p>QR이 다시 발급되었거나 삭제된 패스입니다. 담당자에게 문의해 주세요.</p>
        <button type="button" className="btn btn_block" onClick={() => set_prefs({ selected_pass_token: null })}>
          다른 패스 고르기 (데모)
        </button>
      </div>
    );
  }
  return <PassView visitor={visitor} device_notice={device_notice} />;
}

function PassPicker({ on_back }: { on_back: () => void }) {
  use_page_title("방문자 패스 고르기");
  const visitors = use_app_state((s) => s.visitors);
  const field_schemas = use_app_state((s) => s.organization.field_schemas);
  const [query, set_query] = useState("");
  const sub_fields = useMemo(() => get_active_fields(field_schemas).filter((f) => f.key !== "f_name").slice(0, 2), [field_schemas]);

  const results = useMemo(() => {
    const q = query.trim();
    return visitors
      .filter((v) => !v.deleted_at && (!q || get_visitor_name(v).includes(q)))
      .slice(0, 12);
  }, [visitors, query]);

  return (
    <div className="page page_narrow">
      <button type="button" className="btn btn_small" onClick={on_back}>
        <Icon name="prev" />
        <span>처음 화면으로</span>
      </button>
      <h1 style={{ marginTop: "1rem" }}>방문자 패스 (데모)</h1>
      <p className="notice">
        실제 앱에서는 이 화면 없이, 등록한 휴대폰에서 바로 본인 패스가 열립니다. 시험할 분을 골라 주세요.
      </p>
      <div className="field" style={{ marginTop: "1rem" }}>
        <label htmlFor="pass_search" className="field_label">
          이름으로 찾기
        </label>
        <input id="pass_search" className="input" type="search" value={query} onChange={(e) => set_query(e.target.value)} />
      </div>
      <p className="muted" aria-live="polite" style={{ marginTop: "0.75rem" }}>
        {results.length}명 표시 중
      </p>
      <ul className="stack" style={{ listStyle: "none", padding: 0 }}>
        {results.map((v) => (
          <li key={v.id}>
            <button type="button" className="btn btn_block" style={{ justifyContent: "space-between" }} onClick={() => set_prefs({ selected_pass_token: v.qr_token })}>
              <span>{get_visitor_name(v)}</span>
              <span className="muted">{sub_fields.map((f) => v.profile_data[f.key]).filter(Boolean).join(" · ")}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
