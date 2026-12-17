/**
 * 현장 신규 등록 마법사: 한 화면에 한 질문.
 * 순서: 개인정보 동의 → 관리자가 설정한 활성 항목(순서대로) → 생년월일 → 연락처(선택) → 확인 → 완료(QR)
 * 항목·순서·입력 방식은 관리자 웹의 항목 설정과 실시간 연동된다.
 */

import { useMemo, useRef, useState, useEffect } from "react";
import {
  build_field_question,
  get_age,
  GUARDIAN_CONSENT_AGE,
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
  type locale_code,
  type profile_data,
  type visitor,
} from "@qr-attendance/shared-types";
import { BLESSING_FIELD_KEY, GENDER_FIELD_KEY, ZONE_FIELD_KEY, can_pick_zone, filter_group_options, is_blessing_possible } from "../../lib/church_fields";
import { blessing_label, format_birth_for, group_label, rt, type register_key } from "../../lib/register_i18n";
import { ZoneInput } from "../../components/zone_input";
import { BlessingInput } from "../../components/blessing_input";
import { BiometricSetup } from "../../components/biometric_setup";
import { translate } from "../../lib/i18n";
import { DEPARTMENT_FIELD_KEY } from "@qr-attendance/shared-types";
import { FieldInput } from "../../components/field_input";
import { BirthDateInput, focus_birth_date_part } from "../../components/birth_date_input";
import { birth_error_text } from "../../lib/register_i18n";
import { QrCode } from "../../components/qr_code";
import { announce } from "../../components/announcer";
import { Icon } from "../../components/icons";
import { navigate } from "../../lib/router";
import { set_prefs } from "../../store/prefs";
import { register_visitor, use_app_state } from "../../store/store";
import { Reveal } from "../../components/reveal";

interface registration_wizard_props {
  on_cancel: () => void;
  on_done: (created: visitor, check_in_now: boolean) => void;
  /** staff: 현장 담당자가 받아 적기 / self: 방문자가 자기 휴대폰에서 직접 등록 */
  mode?: "staff" | "self";
  /** self 모드에서 패스 언어로 저장 */
  locale?: locale_code;
}

/** 항목별 질문 문구 (없으면 항목 이름으로 만든다) */
function get_question(field: field_schema, locale: locale_code): string {
  if (field.key === "f_name") return rt(locale, "q_name");
  if (field.key === DEPARTMENT_FIELD_KEY) return rt(locale, "q_group");
  if (field.key === BLESSING_FIELD_KEY) return rt(locale, "q_blessing");
  if (field.key === GENDER_FIELD_KEY) return rt(locale, "q_gender");
  return build_field_question(field.label, field.type);
}

/** 확인 화면 항목 이름 */
function get_field_label(field: field_schema, locale: locale_code): string {
  if (field.key === "f_name") return rt(locale, "label_name");
  if (field.key === DEPARTMENT_FIELD_KEY) return rt(locale, "label_group");
  if (field.key === BLESSING_FIELD_KEY) return rt(locale, "label_blessing_status");
  if (field.key === GENDER_FIELD_KEY) return rt(locale, "label_gender");
  return field.label;
}

/** 확인 화면에 보일 값: 소속(구역 덧붙임)·축복은 화면 언어로 */
function get_field_display(field: field_schema, profile: profile_data, locale: locale_code): string {
  const value = profile[field.key] ?? "";
  if (field.key === GENDER_FIELD_KEY) return group_label(locale, value);
  if (field.key === DEPARTMENT_FIELD_KEY) {
    const zone = profile[ZONE_FIELD_KEY] ?? "";
    return value && can_pick_zone(value) && zone ? `${group_label(locale, value)} · ${group_label(locale, zone)}` : group_label(locale, value);
  }
  if (field.key === BLESSING_FIELD_KEY) {
    if (locale === "ko") return value;
    const key: Record<string, register_key> = { 미축복: "bless_none", 평화대사: "bless_peace", "아직 식구 아님": "bless_guest", 축복가정: "bless_blessed" };
    return key[value] ? rt(locale, key[value]) : blessing_label(locale, value);
  }
  return value;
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

export function RegistrationWizard({ on_cancel, on_done, mode = "staff", locale = "ko" }: registration_wizard_props) {
  const is_self = mode === "self";
  // 본인 등록은 패스 언어로, 현장 담당자 등록은 한국어로
  const lang: locale_code = is_self ? locale : "ko";
  const t = (key: register_key, vars?: Record<string, string | number>) => rt(lang, key, vars);
  const org = use_app_state((s) => s.organization);
  const fields = useMemo(() => get_active_fields(org.field_schemas), [org.field_schemas]);
  const steps: step[] = useMemo(
    () => {
      // 생년월일은 축복 질문 바로 앞에 묻는다 (만 20세 이후의 축복만 고를 수 있게)
      const field_steps: step[] = fields.map((field) => ({ kind: "field" as const, field }));
      const blessing_at = field_steps.findIndex((s) => s.kind === "field" && s.field.key === BLESSING_FIELD_KEY);
      field_steps.splice(blessing_at >= 0 ? blessing_at : field_steps.length, 0, { kind: "birth" });
      return [{ kind: "consent" }, ...field_steps, { kind: "contact" }, { kind: "confirm" }];
    },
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
  const birth_year = Number(validate_birth_date(birth).value?.slice(0, 4)) || null;

  // 단계가 바뀌면 질문 제목으로 포커스
  useEffect(() => {
    heading_ref.current?.focus();
  }, [index, created]);

  const validate_step = (): string | null => {
    if (current.kind === "consent") {
      if (!consents.personal_info || !consents.sensitive_info) return t("err_consent");
      if (consents.is_child && !consents.guardian) return t("err_guardian");
    }
    if (current.kind === "field") {
      const value = normalize_input_value(profile[current.field.key] ?? "");
      if (current.field.required && !value) return get_question(current.field, lang);
      // 만 14세 미만 체크를 바꿔서 고른 소속이 목록에서 빠졌으면 다시 고르게 한다
      if (current.field.key === DEPARTMENT_FIELD_KEY && value && !filter_group_options(current.field.options ?? [], consents.is_child).includes(value)) return get_question(current.field, lang);
      if (current.field.key === BLESSING_FIELD_KEY && !value) return t("err_blessing_required");
      if (current.field.key === BLESSING_FIELD_KEY && !is_blessing_possible(value, birth_year)) return t("err_blessing_age");
    }
    if (current.kind === "birth") {
      const result = validate_birth_date(birth);
      set_birth_errors(result.errors);
      if (result.errors[0]) {
        focus_birth_date_part("reg_birth", result.errors[0].part);
        return birth_error_text(lang, result.errors[0]);
      }
    }
    if (current.kind === "contact") {
      if (contact.phone.trim() && !normalize_phone_number(contact.phone)) return t("err_phone");
      if (contact.alt.trim() && !normalize_phone_number(contact.alt)) return t("err_alt");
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
      const birth_value = validate_birth_date(birth).value;
      const age = get_age(birth_value);
      // 본인 등록은 담당자 확인 전까지 승인 대기. 만 14세 미만은 보호자 또는 담당자가 승인한다
      const is_minor = consents.is_child || (age !== null && age < GUARDIAN_CONSENT_AGE);
      const visitor_created = register_visitor({
        profile_data: profile,
        contact_phone: contact.phone,
        contact_phone_alt: contact.alt,
        contact_note: contact.note,
        consents: consent_list,
        preferred_locale: locale,
        birth_date: birth_value,
        approval_reason: is_self ? (is_minor ? "minor" : "self") : null,
      });
      set_created(visitor_created);
      announce(t("done_announce"));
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
      <section className="card stack center" aria-labelledby="wizard_done" lang={lang}>
        <h1 id="wizard_done" ref={heading_ref} tabIndex={-1}>
          {t("done_title", { name })}
        </h1>
        <p>{is_self ? t("done_body") : "아래 QR을 휴대폰 패스로 보내거나 명찰·스티커 라벨로 인쇄할 수 있습니다."}</p>
        {created.birth_date ? (
          <p className="muted">{t("done_birth", { date: lang === "ko" ? format_birth_date_full(created.birth_date) : format_birth_for(lang, created.birth_date) })}</p>
        ) : null}
        <div className="qr_box">
          <QrCode value={created.qr_token} label={t("done_qr_label", { name })} logo_url={org.logo_url} />
        </div>
        {is_self ? (
          <div className="stack">
            {created.approval_reason === "minor" ? (
              <p className="notice">{t("done_minor")}</p>
            ) : null}
            <BiometricSetup visitor_id={created.id} display_name={name} org_name={org.name} t={(key) => translate(lang, key)} />
            <button type="button" className="btn btn_primary btn_block" onClick={() => on_done(created, false)}>
              {t("done_open_pass")}
            </button>
          </div>
        ) : (
        <div className="stack">
          <button type="button" className="btn btn_primary btn_block" onClick={() => on_done(created, true)}>
            <span aria-hidden="true">✓</span>
            <span>지금 바로 출석 처리</span>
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
        )}
      </section>
    );
  }

  const step_label = `${index + 1} / ${steps.length}`;

  return (
    <section className="card stack" aria-labelledby="wizard_heading" lang={lang}>
      <p className="progress_text" style={{ margin: 0 }}>
        {is_self ? t("title_self") : "신규 등록"} · <span aria-label={t("step_of", { total: steps.length, n: index + 1 })}>{step_label}</span>
      </p>
      <div
        aria-hidden="true"
        style={{ height: "0.5rem", borderRadius: "100vmax", background: "var(--bg_subtle)", overflow: "hidden" }}
      >
        <div style={{ width: `${((index + 1) / steps.length) * 100}%`, height: "100%", background: "var(--theme_bg)" }} />
      </div>

      {current.kind === "consent" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            {t("consent_title")}
          </h1>
          <div className="notice stack">
            <p style={{ margin: 0 }}>
              <strong>{t("consent_what_label")}</strong> {t("consent_what")}
            </p>
            <p style={{ margin: 0 }}>
              <strong>{t("consent_why_label")}</strong> {t("consent_why")}
            </p>
            <p style={{ margin: 0 }}>
              <strong>{t("consent_until_label")}</strong> {t("consent_until")}
            </p>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={consents.personal_info}
              onChange={(e) => set_consents({ ...consents, personal_info: e.target.checked })}
            />
            <span>{t("consent_personal")}</span>
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={consents.sensitive_info}
              onChange={(e) => set_consents({ ...consents, sensitive_info: e.target.checked })}
            />
            <span>{t("consent_sensitive", { org_noun: org.terminology.org_noun })}</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={consents.is_child} onChange={(e) => set_consents({ ...consents, is_child: e.target.checked })} />
            <span>{t("consent_child")}</span>
          </label>
          <Reveal open={Boolean(consents.is_child)}>
          {consents.is_child ? (
            <label className="check">
              <input type="checkbox" checked={consents.guardian} onChange={(e) => set_consents({ ...consents, guardian: e.target.checked })} />
              <span>{t("consent_guardian")}</span>
            </label>
          ) : null}
          </Reveal>
        </>
      ) : null}

      {current.kind === "field" && current.field.key === BLESSING_FIELD_KEY ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            {get_question(current.field, lang)}
          </h1>
          <p className="muted">{t("hint_blessing")}</p>
          <BlessingInput
            id_prefix="reg_blessing"
            locale={lang}
            birth_year={birth_year}
            blessing_list={current.field.options ?? null}
            value={profile[BLESSING_FIELD_KEY] ?? ""}
            on_change={(value) => set_profile((p) => ({ ...p, [BLESSING_FIELD_KEY]: value }))}
          />
        </>
      ) : current.kind === "field" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            {get_question(current.field, lang)}
          </h1>
          {current.field.key === "f_name" ? (
            <p className="muted">
              {is_self
                ? t("hint_name")
                : "방문자 본인에게 받아 적어 주세요. 동명이인은 등록 후 소속으로 구분됩니다."}
            </p>
          ) : current.field.type === "select" ? (
            <p className="muted">{t("hint_select")}</p>
          ) : null}
          <div style={{ fontSize: "1.25rem" }}>
            <FieldInput
              key={current.field.key}
              field={current.field.key === DEPARTMENT_FIELD_KEY ? { ...current.field, options: filter_group_options(current.field.options ?? [], consents.is_child) } : current.field}
              label={get_field_label(current.field, lang)}
              option_label={(option) => group_label(lang, option)}
              required_text={t("required")}
              value={profile[current.field.key] ?? ""}
              on_change={(value) =>
                set_profile((p) => {
                  const next = { ...p, [current.field.key]: value };
                  if (current.field.key === DEPARTMENT_FIELD_KEY && !can_pick_zone(value)) next[ZONE_FIELD_KEY] = "";
                  return next;
                })}
              error={error}
            />
          </div>
          {current.field.key === DEPARTMENT_FIELD_KEY && can_pick_zone(profile[DEPARTMENT_FIELD_KEY]) ? (
            <ZoneInput id="reg_zone" locale={lang} value={profile[ZONE_FIELD_KEY] ?? ""} on_change={(value) => set_profile((p) => ({ ...p, [ZONE_FIELD_KEY]: value }))} />
          ) : null}
        </>
      ) : null}

      {current.kind === "birth" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            {t("q_birth")}
          </h1>
          <BirthDateInput
            id_prefix="reg_birth"
            locale={lang}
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
            {t("q_contact")}
          </h1>
          <p className="muted">{t("hint_contact")}</p>
          <div className="field">
            <label htmlFor="reg_phone" className="field_label">
              {t("label_phone")}
            </label>
            <input id="reg_phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={contact.phone} onChange={(e) => set_contact({ ...contact, phone: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="reg_alt" className="field_label">
              {t("label_alt")}
            </label>
            <input id="reg_alt" className="input" type="tel" inputMode="tel" value={contact.alt} onChange={(e) => set_contact({ ...contact, alt: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="reg_note" className="field_label">
              {t("label_note")}
            </label>
            <input id="reg_note" className="input" placeholder={t("placeholder_note")} value={contact.note} onChange={(e) => set_contact({ ...contact, note: e.target.value })} />
          </div>
        </>
      ) : null}

      {current.kind === "confirm" ? (
        <>
          <h1 id="wizard_heading" ref={heading_ref} tabIndex={-1}>
            {t("confirm_title")}
          </h1>
          <dl className="stack" style={{ margin: 0 }}>
            {fields.map((field) => (
              <div key={field.key} className="row row_between" style={{ borderBottom: "1px solid var(--border_soft)", paddingBottom: "0.5rem" }}>
                <div>
                  <dt className="muted">{get_field_label(field, lang)}</dt>
                  <dd style={{ margin: 0, fontWeight: 700, fontSize: "1.125rem" }}>{get_field_display(field, profile, lang) || "-"}</dd>
                </div>
                <button type="button" className="btn btn_small" onClick={() => set_index(steps.findIndex((s) => s.kind === "field" && s.field.key === field.key))}>
                  <Icon name="edit" />
                  <span>{t("edit_item", { label: get_field_label(field, lang) })}</span>
                </button>
              </div>
            ))}
            <div className="row row_between" style={{ borderBottom: "1px solid var(--border_soft)", paddingBottom: "0.5rem" }}>
              <div>
                <dt className="muted">{t("label_birth")}</dt>
                <dd style={{ margin: 0, fontWeight: 700, fontSize: "1.125rem" }}>
                  {(lang === "ko" ? format_birth_date_full(validate_birth_date(birth).value) : format_birth_for(lang, validate_birth_date(birth).value)) || "-"}
                </dd>
              </div>
              <button type="button" className="btn btn_small" onClick={() => set_index(steps.findIndex((s) => s.kind === "birth"))}>
                <Icon name="edit" />
                <span>{t("edit_item", { label: t("label_birth") })}</span>
              </button>
            </div>
            <div className="row row_between">
              <div>
                <dt className="muted">{t("label_contact")}</dt>
                <dd style={{ margin: 0, fontWeight: 700 }}>{contact.phone || "-"}</dd>
              </div>
              <button type="button" className="btn btn_small" onClick={() => set_index(steps.length - 2)}>
                <Icon name="edit" />
                <span>{t("edit_item", { label: t("label_contact") })}</span>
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
          <Icon name="prev" />
          <span>{index === 0 ? t("btn_cancel") : t("btn_prev")}</span>
        </button>
        <button type="button" className="btn btn_primary" style={{ flex: "2 1 12rem" }} onClick={go_next}>
          <span>{current.kind === "confirm" ? t("btn_submit") : t("btn_next")}</span>
          <Icon name={current.kind === "confirm" ? "check" : "next"} />
        </button>
      </div>
    </section>
  );
}
