/** 관리자 현장 스캐너: 자동 스캔 → 환영 표시·음성, 신규 등록 마법사 */

import { useEffect, useMemo, useState } from "react";
import { describe_schedule, get_active_fields, parse_place_qr_value, render_welcome_message, type visitor } from "@qr-attendance/shared-types";
import { announce } from "../../components/announcer";
import { Icon } from "../../components/icons";
import { use_page_title } from "../../components/use_page_title";
import { speak } from "../../lib/speech";
import { format_date_time, format_time } from "../../lib/utils";
import { vibrate_failure, vibrate_success } from "../../lib/device_features";
import { approve_visitor, check_in, get_visitor_name, resolve_scanner_target, use_app_state } from "../../store/store";
import { set_prefs, use_prefs } from "../../store/prefs";
import type { check_in_result } from "../../store/types";
import { CameraScanner } from "./camera_scanner";
import { RegistrationWizard } from "./registration_wizard";

export function ScannerPage() {
  use_page_title("현장 스캐너");
  const [mode, set_mode] = useState<"scan" | "register">("scan");
  const [result, set_result] = useState<check_in_result | null>(null);
  const org = use_app_state((s) => s.organization);
  const prefs = use_prefs();
  const now = use_minute_clock();
  const app_state = use_app_state((s) => s);
  const resolved = useMemo(
    () => resolve_scanner_target(app_state, prefs.scanner_mode, prefs.scanner_place_id, prefs.scanner_fixed_target, now),
    [app_state, prefs.scanner_mode, prefs.scanner_place_id, prefs.scanner_fixed_target, now],
  );
  const target_count = use_app_state((s) => {
    const target = resolved.target;
    if (!target) return 0;
    const event_ids = new Set(
      target.kind === "event"
        ? [target.event_id]
        : s.events.filter((e) => e.schedule_id === target.schedule_id && new Date(e.starts_at).toDateString() === now.toDateString()).map((e) => e.id),
    );
    return s.logs.filter((l) => l.event_id && event_ids.has(l.event_id)).length;
  });

  const handle_scan = (token: string) => {
    if (parse_place_qr_value(token)) {
      announce("장소 QR입니다. 방문자 패스의 QR을 비춰 주세요.");
      vibrate_failure();
      return;
    }
    const next = check_in(token, resolved.target, "scanner");
    set_result(next);
    if (next.status === "not_found" || next.status === "pending") vibrate_failure();
    else vibrate_success();
    if (next.status === "pending") {
      const pending_name = get_visitor_name(next.visitor);
      announce(`${pending_name}님은 본인 등록 후 확인을 기다리고 있습니다. 확인 후 승인해 주세요.`);
      return;
    }
    if (next.status === "not_found") {
      announce("등록되지 않은 QR 코드입니다.");
      speak("등록되지 않은 QR 코드입니다. 담당자에게 문의해 주세요.", "ko");
      return;
    }
    const v = next.visitor as visitor;
    const name = get_visitor_name(v);
    if (next.status === "ok") {
      const message = render_welcome_message(org.welcome_template, v.preferred_locale, { name });
      const with_family = (next.companions ?? []).map((c) => get_visitor_name(c));
      announce(
        `${name}님 ${next.event_name ? `${next.event_name} ` : ""}출석 완료. 누적 ${v.attendance_count}회.${with_family.length ? ` 가족 ${with_family.join(", ")}도 함께 출석했습니다.` : ""}`,
      );
      speak(message, v.preferred_locale);
    } else {
      announce(`${name}님은 이미 출석했습니다.`);
      speak(`${name}님, 이미 출석하셨어요.`, "ko");
    }
  };

  if (mode === "register") {
    return (
      <div className="page page_narrow">
        <RegistrationWizard
          on_cancel={() => set_mode("scan")}
          on_done={(created, check_in_now) => {
            set_mode("scan");
            if (check_in_now) handle_scan(created.qr_token);
          }}
        />
      </div>
    );
  }

  return (
    <div className="page scanner_page">
      <h1>현장 스캐너</h1>
      <div className={resolved.target ? "scanner_banner" : "scanner_banner scanner_banner_none"} role="status">
        <p className="scanner_banner_label">이 단말이 지금 출석으로 인정하는 행사</p>
        {resolved.label ? (
          <p className="scanner_banner_name">{resolved.label}</p>
        ) : resolved.ambiguous_names.length ? (
          <p className="scanner_banner_name">
            같은 시간에 행사가 {resolved.ambiguous_names.length}개입니다 ({resolved.ambiguous_names.join(", ")}). 아래에서 이 단말의 장소를 정해 주세요.
          </p>
        ) : (
          <p className="scanner_banner_name">
            지금 출석을 받는 행사가 없습니다. 행사 없이 기록하며 {org.duplicate_scan_minutes}분 안 재스캔은 중복으로 처리합니다.
          </p>
        )}
        {resolved.target ? <p style={{ margin: 0 }}>이 행사 출석 {target_count}명</p> : null}
      </div>
      <div className="grid">
        <section className="card stack" aria-labelledby="scan_heading">
          <h2 id="scan_heading">QR 스캔</h2>
          <CameraScanner on_detect={handle_scan} />
          <DemoScan on_pick={(v) => handle_scan(v.qr_token)} />
          <DeviceSettings />
        </section>

        <section className="card stack" aria-labelledby="result_heading">
          <h2 id="result_heading">스캔 결과</h2>
          <ScanResult
            result={result}
            on_register={() => set_mode("register")}
            on_clear={() => set_result(null)}
            on_approve={(v) => {
              approve_visitor(v.id);
              announce(`${get_visitor_name(v)}님을 승인했습니다.`);
              handle_scan(v.qr_token);
            }}
          />
          <button type="button" className="btn btn_block" onClick={() => set_mode("register")}>
            <span aria-hidden="true">👤</span>
            <span>처음 오신 분 등록</span>
          </button>
        </section>
      </div>
    </div>
  );
}

interface scan_result_props {
  result: check_in_result | null;
  on_register: () => void;
  on_clear: () => void;
  on_approve: (v: visitor) => void;
}

function ScanResult({ result, on_register, on_clear, on_approve }: scan_result_props) {
  const org = use_app_state((s) => s.organization);
  const fields = useMemo(() => get_active_fields(org.field_schemas).filter((f) => f.key !== "f_name"), [org.field_schemas]);

  if (!result) return <p className="muted">QR을 네모 안에 맞추면 자동으로 출석 처리됩니다. 결과가 여기에 표시됩니다.</p>;

  const clear_button = (
    <button type="button" className="btn btn_small" onClick={on_clear}>
      <span aria-hidden="true">✕</span>
      <span>결과 비우기</span>
    </button>
  );

  if (result.status === "not_found" || !result.visitor) {
    return (
      <div className="scan_card scan_card_danger">
        <h3 className="scan_card_title">
          <span aria-hidden="true">ⓘ </span>등록되지 않은 QR 코드입니다.
        </h3>
        <p>QR이 다시 발급되었거나 삭제된 분일 수 있습니다.</p>
        <div className="btn_group">
          <button type="button" className="btn btn_primary btn_small" onClick={on_register}>
            <span aria-hidden="true">👤</span>
            <span>새로 등록하기</span>
          </button>
          {clear_button}
        </div>
      </div>
    );
  }

  const v = result.visitor;
  const name = get_visitor_name(v);
  const meta = fields.map((f) => v.profile_data[f.key]).filter(Boolean).join(" · ");

  if (result.status === "pending") {
    const is_minor = v.approval_reason === "minor";
    return (
      <div className="scan_card scan_card_info">
        <h3 className="scan_card_title">
          <Icon name="pending" size={1.25} /> 
          {name}님 · 확인이 필요해요
        </h3>
        <p>
          본인이 직접 등록한 분입니다{is_minor ? " (만 14세 미만, 보호자 동의 확인 필요)" : ""}. 얼굴을 보고 아래 정보가 맞으면 승인해 주세요.
        </p>
        <p className="muted">{meta || "입력한 소속·축복 정보 없음"}</p>
        <div className="btn_group">
          <button type="button" className="btn btn_primary btn_small" onClick={() => on_approve(v)}>
            <span aria-hidden="true">✓</span>
            <span>승인하고 출석 처리</span>
          </button>
          {clear_button}
        </div>
      </div>
    );
  }

  if (result.status === "duplicate") {
    return (
      <div className="scan_card scan_card_info">
        <h3 className="scan_card_title">
          <span aria-hidden="true">ⓘ </span>이미 출석했습니다
        </h3>
        <p>
          {name}님은 {format_time(result.first_checked_in_at ?? result.checked_in_at)}에 이미 출석했습니다.
        </p>
        {clear_button}
      </div>
    );
  }

  return (
    <div className="scan_card scan_card_ok">
      <h3 className="scan_card_title">
        <span aria-hidden="true">✓ </span>
        {name}님 출석 완료
      </h3>
      <p>
        누적 {v.attendance_count}회{meta ? ` · ${meta}` : ""}
        {result.event_name ? <span className="muted"> ({result.event_name})</span> : null}
      </p>
      {result.companions?.length ? (
        <p className="notice" style={{ fontWeight: 700 }}>
          <Icon name="child" size={1.25} /> 
          가족 {result.companions.map((c) => `${get_visitor_name(c)}(${c.profile_data.f_group ?? "가족"})`).join(", ")}도 함께 출석했습니다.
        </p>
      ) : null}
      <button type="button" className="btn btn_small" onClick={() => speak(render_welcome_message(org.welcome_template, v.preferred_locale, { name }), v.preferred_locale)}>
        <Icon name="volume" />
        <span>환영 인사 다시 듣기</span>
      </button>
      {clear_button}
    </div>
  );
}

/** 카메라 없이 시험: 이름으로 찾아 스캔한 것처럼 처리 */
function DemoScan({ on_pick }: { on_pick: (v: visitor) => void }) {
  const visitors = use_app_state((s) => s.visitors);
  const [query, set_query] = useState("");
  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return visitors.filter((v) => !v.deleted_at && get_visitor_name(v).includes(q)).slice(0, 6);
  }, [visitors, query]);

  return (
    <details className="card" style={{ background: "var(--bg_subtle)" }}>
      <summary className="btn btn_block" style={{ listStyle: "none" }}>
        데모 스캔 (카메라 없이 시험)
      </summary>
      <div className="stack" style={{ marginTop: "0.75rem" }}>
        <div className="field">
          <label htmlFor="demo_scan_search" className="field_label">
            이름 검색
          </label>
          <input id="demo_scan_search" type="search" className="input" value={query} onChange={(e) => set_query(e.target.value)} />
        </div>
        {query.trim() ? (
          <p className="muted" aria-live="polite">
            {results.length ? `${results.length}명 찾음` : "찾는 분이 없습니다."}
          </p>
        ) : null}
        <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {results.map((v) => (
            <li key={v.id}>
              <button type="button" className="btn btn_block" onClick={() => on_pick(v)}>
                {get_visitor_name(v)}
                {/* 동명이인 구분용 */}
                {v.profile_data.f_group ? ` (${v.profile_data.f_group}${v.family_relation ? ` · ${v.family_relation}` : ""})` : ""} 스캔하기
              </button>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

/** 매분 바뀌는 현재 시각 (시간표 자동 선택용) */
function use_minute_clock(): Date {
  const [now, set_now] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => set_now(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

/** 이 단말 설정: 자동(시간표 + 장소) / 특정 행사로 고정. 설정은 이 기기에만 저장된다. */
function DeviceSettings() {
  const prefs = use_prefs();
  const places = use_app_state((s) => s.places);
  const schedules = use_app_state((s) => s.schedules);
  const events = use_app_state((s) => s.events);
  const one_off_events = useMemo(
    () => events.filter((e) => !e.schedule_id).sort((a, b) => b.starts_at.localeCompare(a.starts_at)).slice(0, 10),
    [events],
  );

  return (
    <details className="card" style={{ background: "var(--bg_subtle)" }} open={prefs.scanner_mode === "fixed" || !!prefs.scanner_place_id}>
      <summary className="btn btn_block" style={{ listStyle: "none" }}>
        이 단말 설정 (어느 행사로 출석을 인정할지)
      </summary>
      <div className="stack" style={{ marginTop: "0.75rem" }}>
        <fieldset>
          <legend>정하는 방법</legend>
          <div className="choice_list">
            <label className="choice">
              <input type="radio" name="scanner_mode" checked={prefs.scanner_mode === "auto"} onChange={() => set_prefs({ scanner_mode: "auto" })} />
              <span>자동 (행사 일정에 맞춰)</span>
            </label>
            <label className="choice">
              <input type="radio" name="scanner_mode" checked={prefs.scanner_mode === "fixed"} onChange={() => set_prefs({ scanner_mode: "fixed" })} />
              <span>특정 행사로 고정</span>
            </label>
          </div>
        </fieldset>
        {prefs.scanner_mode === "auto" ? (
          <div className="field">
            <label htmlFor="scanner_place" className="field_label">
              이 단말이 놓인 장소
            </label>
            <select
              id="scanner_place"
              className="select"
              value={prefs.scanner_place_id ?? ""}
              aria-describedby="scanner_place_hint"
              onChange={(e) => set_prefs({ scanner_place_id: e.target.value || null })}
            >
              <option value="">모든 장소</option>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <p id="scanner_place_hint" className="field_hint">
              같은 시간에 여러 곳에서 행사가 열리면 장소를 꼭 정해 주세요.
            </p>
          </div>
        ) : (
          <div className="field">
            <label htmlFor="scanner_fixed" className="field_label">
              출석으로 인정할 행사
            </label>
            <select
              id="scanner_fixed"
              className="select"
              value={prefs.scanner_fixed_target ?? ""}
              onChange={(e) => set_prefs({ scanner_fixed_target: e.target.value || null })}
            >
              <option value="">행사를 골라 주세요</option>
              <optgroup label="반복 일정 (오늘 회차)">
                {schedules.map((s) => (
                  <option key={s.id} value={`schedule:${s.id}`}>
                    {s.name} · {describe_schedule(s)}
                  </option>
                ))}
              </optgroup>
              <optgroup label="일회성 행사">
                {one_off_events.map((e) => (
                  <option key={e.id} value={`event:${e.id}`}>
                    {e.name} · {format_date_time(e.starts_at)}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
        )}
      </div>
    </details>
  );
}
