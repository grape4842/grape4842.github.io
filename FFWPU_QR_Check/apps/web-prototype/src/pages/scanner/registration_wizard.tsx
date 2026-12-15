/**
 * 현장 신규 등록 마법사: 한 화면에 한 질문.
 * 순서: 개인정보 동의 → 관리자가 설정한 활성 항목(순서대로) → 생년월일 → 연락처(선택) → 확인 → 완료(QR)
 * 항목·순서·입력 방식은 관리자 웹의 항목 설정과 실시간 연동된다.
 */

import { useMemo, useRef, useState, useEffect } from "react";
import {
  build_field_question,
  format_birth_date_full,
  get_active_fields,
  validate_birth_date,
  type birth_date_error,
  type birth_date_parts,
  normalize_input_value,
  normalize_phone_number,
  validate_profile,
  type consent_type,
  type field_schema,
  type profile_data,
  type visitor,
} from "@qr-attendance/shared-types";
import { FieldInput } from "../../components/field_input";
import { BirthDateInput, focus_birth_date_part } from "../../components/birth_date_input";
import { QrCode } from "../../components/qr_code";
import { announce } from "../../components/announcer";
import { navigate } from "../../lib/router";
import { set_prefs } from "../../store/prefs";
import { register_visitor, use_app_state } from "../../store/store";

interface registration_wizard_props {
  on_cancel: () => void;
  on_done: (created: visitor, check_in_now: boolean) => void;
}

type step =
  | { kind: "consent" }
  | { kind: "field"; field: field_schema }
  | { kind: "birth" }
  | { kind: "contact" }
  | { kind: "confirm" };

interface consent_answers {
  personal_info: boolean;
  sensitive_info: boolean;
  is_child: boolean;
  guardian: boolean;
}

export function RegistrationWizard({ on_cancel, on_done }: registration_wizard_props) {
  const org = use_app_state((s) => s.organization);
  const fields = useMemo(() => get_active_fields(org.field_schemas), [org.field_schemas]);
  const steps: step[] = useMemo(
    () => [
      { kind: "consent" },
      ...fields.map((field) => ({ kind: "field" as const, field })),
      { kind: "birth" },
      { kind: "contact" },
      { kind: "confirm" },
    ],
    [fields],
  );

  const [index, set_index] = useState(0);
  const [profile, set_profile] = useState<profile_data>({});
  const [consents, set_consents] = useState<consent_answers>({ personal_info: false, sensitive_info: false, is_child: false, guardian: false });
  const [contact, set_contact] = useState({ phone: "", alt: "", note: "" });
  const [birth, set_birth] = useState<birth_date_parts>({ year: "", month: "", day: "" });
  const [birth_errors, set_birth_errors] = useState<birth_date_error[]>([]);
  const [error, set_error] = useState<string | null>(null);
  const [created, set_created] = useState<visitor | null>(null);
  const heading_ref = useRef<HTMLHeadingElement>(null);

  const current = steps[Math.min(index, steps.length - 1)] as step;

  // 단계가 바뀌면 질문 제목으로 포커스
  useEffect(() => {
    heading_ref.current?.focus();
  }, [index, created]);

  const validate_step = (): string | null => {
    if (current.kind === "consent") {
      if (!consents.personal_info || !consents.sensitive_info) return "필수 동의 두 가지에 모두 체크해 주세요.";
      if (consents.is_child && !consents.guardian) return "만 14세 미만은 보호자 동의가 필요합니다.";
    }
    if (current.kind === "field") {
      const value = normalize_input_value(profile[current.field.key] ?? "");
      if (current.field.required && !value) return build_field_question(current.field.label, current.field.type);
    }
    if (current.kind === "birth") {
      const result = validate_birth_date(birth);
      set_birth_errors(result.errors);
      if (result.errors[0]) {
        focus_birth_date_part("reg_birth", result.errors[0].part);
        return result.errors[0].message;
      }
    }
    if (current.kind === "contact") {
      if (contact.phone.trim() && !normalize_phone_number(contact.phone)) return "본인 연락처 형식을 확인해 주세요. 예: 010-1234-5678";
      if (contact.alt.trim() && !normalize_phone_number(contact.alt)) return "보호자 연락처 형식을 확인해 주세요.";
    }
    if (current.kind === "confirm") {
      const errors = validate_profile(org.field_schemas, profile);
      if (errors[0]) return errors[0].message;
    }
    return null;
  };

  const go_next = () => {
    const message = validate_step();
    set_error(message);
    if (message) {
      announce(message);
      return;
    }
    if (current.kind === "confirm") {
      const consent_list: consent_type[] = ["personal_info", "sensitive_info"];
      if (consents.is_child && consents.guardian) consent_list.push("guardian");
      const visitor_created = register_visitor({
        profile_data: profile,
        contact_phone: contact.phone,
        contact_phone_alt: contact.alt,
        contact_note: contact.note,
        consents: consent_list,
        preferred_locale: "ko",
        birth_date: validate_birth_date(birth).value,
      });
      set_created(visitor_created);
      announce("등록이 완료되었습니다.");
      return;
    }
    set_index((i) => Math.min(i + 1, steps.length - 1));
  };

  const go_back = () => {
    set_error(null);
    if (index === 0) on_cancel();
    else set_index((i) => i - 1);
  };

  if (created) {
    const name = created.profile_data.f_name ?? "";
    return (
      <section className="card stack center" aria-labelledby="wizard_done">
        <h1 id="wizard_done" ref={heading_ref} tabIndex={-1}>
          {name}님 등록 완료
        </h1>
        <p>아래 QR을 휴대폰 패스로 보내거나 명찰·스티커 라벨로 인쇄할 수 있습니다.</p>
        {created.birth_date ? <p className="muted">생년월일 {format_birth_date_full(created.birth_date)}</p> : null}
        <div className="qr_box">
          <QrCode value={created.qr_token} label={`${name}님의 출석 QR 코드`} logo_url={org.logo_url} />
        </div>
        <div className="stack">
          <button type="button" className="btn btn_primary btn_block" onClick={() => on_done(created, true)}>
            지금 바로 출석 처리
          </button>
          <button
            type="button"
            className="btn btn_block"
            onClick={() => {
              set_prefs({ selected_pass_token: created.qr_token });
              navigate("/pass");
            }}
          >
            이 분의 방문자 패스 열기
          </button>
          <button type="button" className="btn btn_block" onClick={() => on_done(created, false)}>
            스캔 화면으로
          </button>
        </div>
      </section>
    );
  }

  const step_label = `${index + 1} / ${steps.length}`;

  return (
    <section className="card stack" aria-labelledby="wizard_heading">
      <p className="progress_text" style={{ margin: 0 }}>
        신규 등록 · <span aria-label={`전체 ${steps.length}단계 중 ${index + 1}단계`}>{step_label}</span>
      </p>
      <div
        aria-hidden="true"
        style={{ height: "0.5rem", borderRadius: "999px", background: "var(--bg_subtle)", overflow: "hidden" }}
      >
        <div style={{ width: `${((index + 1) / steps.length) * 100}%`, height: "100%", background: "var(--theme_bg)" }} />
      </div>

      {current.kind === "consent" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            개인정보 수집에 동의해 주세요
          </h1>
          <div className="notice stack">
            <p style={{ margin: 0 }}>
              <strong>무엇을</strong> 이름, 소속, 생년월일, 출석 기록, 연락처(선택)
            </p>
            <p style={{ margin: 0 }}>
              <strong>왜</strong> 출석 확인과 연락을 위해. 생년월일은 동명이인 구분과 생일 안내에 씁니다.
            </p>
            <p style={{ margin: 0 }}>
              <strong>언제까지</strong> 탈퇴 요청 시 또는 삭제 후 30일 이내 파기
            </p>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={consents.personal_info}
              onChange={(e) => set_consents({ ...consents, personal_info: e.target.checked })}
            />
            <span>(필수) 개인정보 수집·이용에 동의합니다.</span>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={consents.sensitive_info}
              onChange={(e) => set_consents({ ...consents, sensitive_info: e.target.checked })}
            />
            <span>(필수) {org.terminology.org_noun} 출석·소속 정보는 신앙과 관련된 민감정보입니다. 이 정보의 처리에 별도로 동의합니다.</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={consents.is_child} onChange={(e) => set_consents({ ...consents, is_child: e.target.checked })} />
            <span>등록하는 분이 만 14세 미만입니다.</span>
          </label>
          {consents.is_child ? (
            <label className="check">
              <input type="checkbox" checked={consents.guardian} onChange={(e) => set_consents({ ...consents, guardian: e.target.checked })} />
              <span>(필수) 법정대리인(보호자)으로서 위 내용에 동의합니다.</span>
            </label>
          ) : null}
        </>
      ) : null}

      {current.kind === "field" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            {build_field_question(current.field.label, current.field.type)}
          </h1>
          <div style={{ fontSize: "1.25rem" }}>
            <FieldInput
              key={current.field.key}
              field={current.field}
              value={profile[current.field.key] ?? ""}
              on_change={(value) => set_profile((p) => ({ ...p, [current.field.key]: value }))}
              error={error}
            />
          </div>
        </>
      ) : null}

      {current.kind === "birth" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            생년월일을 알려 주세요
          </h1>
          <BirthDateInput
            id_prefix="reg_birth"
            value={birth}
            on_change={(value) => {
              set_birth(value);
              if (birth_errors.length) set_birth_errors([]);
            }}
            errors={birth_errors}
            large
          />
        </>
      ) : null}

      {current.kind === "contact" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            연락처를 알려 주세요 (선택)
          </h1>
          <p className="muted">없으면 비워 두고 다음을 누르세요.</p>
          <div className="field">
            <label htmlFor="reg_phone" className="field_label">
              본인 연락처
            </label>
            <input id="reg_phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={contact.phone} onChange={(e) => set_contact({ ...contact, phone: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="reg_alt" className="field_label">
              보호자·가족 연락처
            </label>
            <input id="reg_alt" className="input" type="tel" inputMode="tel" value={contact.alt} onChange={(e) => set_contact({ ...contact, alt: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="reg_note" className="field_label">
              보호자와의 관계
            </label>
            <input id="reg_note" className="input" placeholder="예: 딸, 배우자" value={contact.note} onChange={(e) => set_contact({ ...contact, note: e.target.value })} />
          </div>
        </>
      ) : null}

      {current.kind === "confirm" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            입력한 내용을 확인해 주세요
          </h1>
          <dl className="stack" style={{ margin: 0 }}>
            {fields.map((field, field_index) => (
              <div key={field.key} className="row row_between" style={{ borderBottom: "1px solid var(--border_soft)", paddingBottom: "0.5rem" }}>
                <div>
                  <dt className="muted">{field.label}</dt>
                  <dd style={{ margin: 0, fontWeight: 700, fontSize: "1.125rem" }}>{profile[field.key] || "-"}</dd>
                </div>
                <button type="button" className="btn btn_small" onClick={() => set_index(field_index + 1)}>
                  {field.label} 고치기
                </button>
              </div>
            ))}
            <div className="row row_between" style={{ borderBottom: "1px solid var(--border_soft)", paddingBottom: "0.5rem" }}>
              <div>
                <dt className="muted">생년월일</dt>
                <dd style={{ margin: 0, fontWeight: 700, fontSize: "1.125rem" }}>{format_birth_date_full(validate_birth_date(birth).value) || "-"}</dd>
              </div>
              <button type="button" className="btn btn_small" onClick={() => set_index(steps.length - 3)}>
                생년월일 고치기
              </button>
            </div>
            <div className="row row_between">
              <div>
                <dt className="muted">연락처</dt>
                <dd style={{ margin: 0, fontWeight: 700 }}>{contact.phone || "-"}</dd>
              </div>
              <button type="button" className="btn btn_small" onClick={() => set_index(steps.length - 2)}>
                연락처 고치기
              </button>
            </div>
          </dl>
        </>
      ) : null}

      {error && current.kind !== "field" && current.kind !== "birth" ? (
        <p className="field_error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="btn_group" style={{ marginTop: "0.5rem" }}>
        <button type="button" className="btn" style={{ flex: "1 1 8rem" }} onClick={go_back}>
          {index === 0 ? "취소" : "이전"}
        </button>
        <button type="button" className="btn btn_primary" style={{ flex: "2 1 12rem" }} onClick={go_next}>
          {current.kind === "confirm" ? "등록하기" : "다음"}
        </button>
      </div>
    </section>
  );
}
