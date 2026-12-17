/**
 * 패스를 받기 전 화면 (방문자 휴대폰).
 * 처음 화면 → "처음이에요"(본인 등록) 또는 "이미 등록했어요"
 * 내 정보 찾기: 이름 + 휴대폰 끝 4자리, 이름 + 생년월일(휴대폰이 없는 분), 또는 이 기기에 설정한 지문·얼굴
 * 내 정보 찾기는 5번 연속 실패하면 30초 멈춘다 (기기에 기록해 새로고침해도 유지).
 */

import { useEffect, useId, useRef, useState } from "react";
import {
  INITIAL_PASS_LOOKUP_GUARD,
  LOCALE_LABELS,
  PASS_LOOKUP_LOCK_MS,
  PASS_LOOKUP_MAX_ATTEMPTS,
  SUPPORTED_LOCALES,
  DEPARTMENT_FIELD_KEY,
  get_attempts_left,
  get_lock_seconds_left,
  lookup_pass,
  lookup_pass_by_birth,
  normalize_last_four,
  validate_birth_date,
  type birth_date_error,
  type birth_date_parts,
  record_pass_lookup,
  type locale_code,
  type pass_lookup_guard,
  type pass_lookup_status,
  type visitor,
} from "@qr-attendance/shared-types";
import { use_page_title } from "../../components/use_page_title";
import { announce } from "../../components/announcer";
import { translate, type message_key } from "../../lib/i18n";
import { read_storage, write_storage } from "../../lib/utils";
import { BLESSING_FIELD_KEY, format_group } from "../../lib/church_fields";
import { blessing_label, group_label } from "../../lib/register_i18n";
import { set_prefs, use_prefs } from "../../store/prefs";
import { get_visitor_name, use_app_state } from "../../store/store";
import { RegistrationWizard } from "../scanner/registration_wizard";
import { BirthDateInput } from "../../components/birth_date_input";
import { authenticate_biometric, has_biometric_link, is_biometric_available } from "../../lib/biometric";
import { Icon } from "../../components/icons";

type screen = "home" | "find" | "register";

const GUARD_KEY = "qr_attendance_pass_lookup_guard";

export function PassOnboarding({ on_demo_pick }: { on_demo_pick: () => void }) {
  const locale = use_prefs().onboarding_locale;
  const [screen, set_screen] = useState<screen>("home");
  const t = (key: message_key, vars?: Record<string, string | number>) => translate(locale, key, vars);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale, screen]);

  if (screen === "register") {
    return (
      <div className="page page_narrow">
        <RegistrationWizard
          mode="self"
          locale={locale}
          on_cancel={() => set_screen("home")}
          on_done={(created) => set_prefs({ selected_pass_token: created.qr_token })}
        />
      </div>
    );
  }
  if (screen === "find") {
    return <FindMyInfo locale={locale} on_back={() => set_screen("home")} on_register={() => set_screen("register")} />;
  }
  return <OnboardingHome locale={locale} on_pick={set_screen} on_demo_pick={on_demo_pick} />;
}

/* ---------------- 처음 화면 ---------------- */

function OnboardingHome({ locale, on_pick, on_demo_pick }: { locale: locale_code; on_pick: (next: screen) => void; on_demo_pick: () => void }) {
  const t = (key: message_key) => translate(locale, key);
  const org_name = use_app_state((s) => s.organization.name);
  const lang_id = useId();
  use_page_title(t("pass_label"));

  return (
    <div className="page page_narrow onboard">
      <div className="row row_between">
        <p className="onboard_org">{org_name}</p>
        <div className="row onboard_lang">
          <label htmlFor={lang_id}>
            <Icon name="language" />
            <span className="a11y_txt">Language / 언어</span>
          </label>
          <select
            id={lang_id}
            className="select select_small"
            value={locale}
            onChange={(e) => set_prefs({ onboarding_locale: e.target.value as locale_code })}
          >
            {SUPPORTED_LOCALES.map((code) => (
              <option key={code} value={code} lang={code}>
                {LOCALE_LABELS[code]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className="onboard_eyebrow">{t("pass_label")}</p>
      <h1 className="onboard_title">{t("onboard_heading")}</h1>
      <p className="muted">{t("onboard_lead")}</p>
      <ul className="stack onboard_choices">
        <li>
          <button type="button" className="onboard_choice" onClick={() => on_pick("register")}>
            <span className="onboard_choice_icon" aria-hidden="true">
              <Icon name="person_add" />
            </span>
            <span className="onboard_choice_text">
              <strong>{t("onboard_new")}</strong>
              <span>{t("onboard_new_sub")}</span>
            </span>
            <Icon name="next" />
          </button>
        </li>
        <li>
          <button type="button" className="onboard_choice" onClick={() => on_pick("find")}>
            <span className="onboard_choice_icon" aria-hidden="true">
              <Icon name="search" />
            </span>
            <span className="onboard_choice_text">
              <strong>{t("onboard_existing")}</strong>
              <span>{t("onboard_existing_sub")}</span>
            </span>
            <Icon name="next" />
          </button>
        </li>
      </ul>
      <p className="muted onboard_footer">{t("onboard_privacy")}</p>
      <button type="button" className="btn btn_small" onClick={on_demo_pick}>
        {t("demo_pick")}
      </button>
    </div>
  );
}

/* ---------------- 내 정보 찾기 ---------------- */

interface find_props {
  locale: locale_code;
  on_back: () => void;
  on_register: () => void;
}

function FindMyInfo({ locale, on_back, on_register }: find_props) {
  const t = (key: message_key, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const visitors = use_app_state((s) => s.visitors);
  const [name, set_name] = useState("");
  const [digits, set_digits] = useState("");
  const [method, set_method] = useState<"phone" | "birth">("phone");
  const [birth, set_birth] = useState<birth_date_parts>({ year: "", month: "", day: "" });
  const [birth_errors, set_birth_errors] = useState<birth_date_error[]>([]);
  const [bio_ready, set_bio_ready] = useState(false);
  const [bio_error, set_bio_error] = useState("");
  const [guard, set_guard] = useState<pass_lookup_guard>(() => read_storage(GUARD_KEY, INITIAL_PASS_LOOKUP_GUARD));
  const [last_status, set_last_status] = useState<pass_lookup_status | null>(null);
  const [field_error, set_field_error] = useState<{ name?: string; digits?: string; birth?: string }>({});
  const [found, set_found] = useState<visitor | null>(null);
  const [now, set_now] = useState(() => Date.now());
  const heading_ref = useRef<HTMLHeadingElement>(null);

  const seconds_left = get_lock_seconds_left(guard, now);
  const locked = seconds_left > 0;
  const view: "form" | "confirm" | "locked" = found ? "confirm" : locked ? "locked" : "form";
  use_page_title(view === "confirm" ? t("confirm_title") : view === "locked" ? t("lock_title") : t("find_title"));

  // 멈춘 동안 1초마다 남은 시간 갱신
  useEffect(() => {
    if (!locked) return;
    const timer = window.setInterval(() => set_now(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [locked]);

  useEffect(() => {
    heading_ref.current?.focus();
  }, [view]);

  // 이 기기에 지문·얼굴을 설정해 둔 경우에만 "지문으로 찾기"를 보인다
  useEffect(() => {
    let alive = true;
    if (has_biometric_link()) void is_biometric_available().then((ok) => alive && set_bio_ready(ok));
    return () => {
      alive = false;
    };
  }, []);

  const find_by_biometric = async () => {
    set_bio_error("");
    const visitor_id = await authenticate_biometric();
    const match = visitor_id ? visitors.find((v) => v.id === visitor_id && !v.deleted_at) : null;
    if (match) {
      set_found(match);
      return;
    }
    set_bio_error(t("bio_failed"));
    announce(t("bio_failed"));
  };

  const save_guard = (next: pass_lookup_guard) => {
    set_guard(next);
    write_storage(GUARD_KEY, next);
  };

  const submit = () => {
    const errors: { name?: string; digits?: string; birth?: string } = {};
    if (!name.trim()) errors.name = t("find_name_required");
    const birth_result = validate_birth_date(birth);
    if (method === "phone" && !normalize_last_four(digits)) errors.digits = t("find_phone_invalid");
    if (method === "birth" && !birth_result.value) errors.birth = t("find_birth_invalid");
    set_field_error(errors);
    set_birth_errors(method === "birth" && !errors.name ? birth_result.errors : []);
    if (errors.name || errors.digits || errors.birth) {
      announce(errors.name ?? errors.digits ?? errors.birth ?? "");
      if (errors.name || errors.digits) document.getElementById(errors.name ? "find_name" : "find_digits")?.focus();
      else document.getElementById("find_birth_year")?.focus();
      return;
    }
    const time = Date.now();
    set_now(time);
    const result =
      method === "birth" ? lookup_pass_by_birth(visitors, name, birth_result.value ?? "") : lookup_pass(visitors, name, digits);
    const next_guard = record_pass_lookup(guard, result.status, time);
    save_guard(next_guard);
    set_last_status(result.status);
    if (result.status === "found" && result.match) {
      set_found(result.match);
      return;
    }
    if (result.status === "many") announce(t("find_many"));
    else if (!get_lock_seconds_left(next_guard, time)) announce(`${t("find_error_title")} ${t("find_attempts_left", { count: get_attempts_left(next_guard) })}`);
  };

  if (view === "confirm" && found) {
    const rows: [message_key, string][] = [
      ["find_name", get_visitor_name(found)],
      ["label_group", format_group(found.profile_data).split(" · ").map((part) => group_label(locale, part)).join(" · ") || "-"],
      ["label_blessing", blessing_label(locale, found.profile_data[BLESSING_FIELD_KEY] ?? "") || "-"],
    ];
    return (
      <div className="page page_narrow onboard">
        <BackButton label={t("back")} on_click={() => set_found(null)} />
        <h1 ref={heading_ref} tabIndex={-1} className="onboard_title">
          {t("confirm_title")}
        </h1>
        <p className="muted">{t("confirm_lead")}</p>
        <dl className="confirm_box">
          {rows.map(([key, value]) => (
            <div key={key} className="confirm_row">
              <dt>{t(key)}</dt>
              <dd lang="ko">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="stack onboard_actions">
          <button type="button" className="btn btn_primary btn_block" onClick={() => set_prefs({ selected_pass_token: found.qr_token })}>
            <span aria-hidden="true">✓</span>
            <span>{t("confirm_yes")}</span>
          </button>
          <button
            type="button"
            className="btn btn_block"
            onClick={() => {
              set_found(null);
              set_last_status(null);
            }}
          >
            {t("confirm_no")}
          </button>
        </div>
      </div>
    );
  }

  if (view === "locked") {
    return (
      <div className="page page_narrow onboard">
        <BackButton label={t("back")} on_click={on_back} />
        <h1 ref={heading_ref} tabIndex={-1} className="onboard_title">
          {t("lock_title")}
        </h1>
        <p className="muted">{t("lock_body", { count: PASS_LOOKUP_MAX_ATTEMPTS, seconds: PASS_LOOKUP_LOCK_MS / 1000 })}</p>
        <div className="lock_box">
          <span aria-hidden="true" className="lock_icon">
            <Icon name="timer" size={2} />
          </span>
          {/* 1초마다 읽어 주지 않도록 숫자는 aria-live 밖에 둔다 */}
          <p className="lock_seconds">{t("lock_seconds", { seconds: seconds_left })}</p>
          <p className="muted" style={{ margin: 0 }}>
            {t("lock_seconds_sub")}
          </p>
        </div>
        <p>{t("lock_help")}</p>
        <div className="stack onboard_actions">
          <button type="button" className="btn btn_block btn_waiting" disabled>
            <Icon name="timer" />
            <span>{t("lock_button", { seconds: seconds_left })}</span>
          </button>
          <button type="button" className="btn btn_block" onClick={on_register}>
            <span aria-hidden="true">👤</span>
            <span>{t("find_go_register")}</span>
          </button>
        </div>
      </div>
    );
  }

  const failed = last_status === "none";
  return (
    <div className="page page_narrow onboard">
      <BackButton label={t("back")} on_click={on_back} />
      <h1 ref={heading_ref} tabIndex={-1} className="onboard_title">
        {t("find_title")}
      </h1>
      {failed ? (
        <div className="notice notice_danger" role="alert">
          <p style={{ margin: 0, fontWeight: 700 }}>
            <span aria-hidden="true">ⓘ </span>
            {t("find_error_title")}
          </p>
          <p style={{ margin: 0 }}>{t("find_error_body")}</p>
          <p style={{ margin: 0 }}>{t("find_attempts_left", { count: get_attempts_left(guard) })}</p>
        </div>
      ) : last_status === "many" ? (
        <p className="notice" role="alert">
          {t("find_many")}
        </p>
      ) : (
        <p className="muted">{t("find_lead")}</p>
      )}
      {bio_ready ? (
        <div className="stack">
          <button type="button" className="btn btn_primary btn_block" onClick={() => void find_by_biometric()} aria-describedby="find_bio_hint">
            <Icon name="fingerprint" />
            <span>{t("bio_find")}</span>
          </button>
          <p id="find_bio_hint" className={bio_error ? "field_error" : "field_hint"} role={bio_error ? "alert" : undefined}>
            {bio_error || t("bio_find_hint")}
          </p>
        </div>
      ) : null}
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="field">
          <label htmlFor="find_name" className="field_label">
            {t("find_name")}
          </label>
          <input
            id="find_name"
            className="input"
            autoComplete="name"
            value={name}
            aria-invalid={field_error.name ? true : undefined}
            aria-describedby={field_error.name ? "find_name_error" : undefined}
            onChange={(e) => set_name(e.target.value)}
          />
          {field_error.name ? (
            <p id="find_name_error" className="field_error">
              {field_error.name}
            </p>
          ) : null}
        </div>
        <fieldset>
          <legend className="field_label">{t("find_method_legend")}</legend>
          <div className="choice_row">
            {(["phone", "birth"] as const).map((value) => (
              <label key={value} className="choice">
                <input
                  type="radio"
                  name="find_method"
                  checked={method === value}
                  onChange={() => {
                    set_method(value);
                    set_field_error((e) => ({ name: e.name }));
                    set_birth_errors([]);
                  }}
                />
                <span>{t(value === "phone" ? "find_method_phone" : "find_method_birth")}</span>
              </label>
            ))}
          </div>
          <p className="field_hint">{t("find_no_phone_hint")}</p>
        </fieldset>
        {method === "phone" ? (
          <div className="field">
            <label htmlFor="find_digits" className="field_label">
              {t("find_phone")}
            </label>
            <p id="find_digits_hint" className="field_hint">
              {t("find_phone_hint")}
            </p>
            <input
              id="find_digits"
              className="input"
              inputMode="numeric"
              autoComplete="off"
              maxLength={4}
              pattern="[0-9]*"
              value={digits}
              aria-invalid={field_error.digits ? true : undefined}
              aria-describedby={`find_digits_hint${field_error.digits ? " find_digits_error" : ""}`}
              onChange={(e) => set_digits(e.target.value.replace(/\D/g, "").slice(0, 4))}
            />
            {field_error.digits ? (
              <p id="find_digits_error" className="field_error">
                <span aria-hidden="true">ⓘ </span>
                {field_error.digits}
              </p>
            ) : null}
          </div>
        ) : (
          <div lang="ko">
            <BirthDateInput id_prefix="find_birth" locale={locale} legend={t("find_birth_legend")} value={birth} on_change={set_birth} errors={birth_errors} />
            {field_error.birth && !birth_errors.length ? (
              <p className="field_error">
                <span aria-hidden="true">ⓘ </span>
                {field_error.birth}
              </p>
            ) : null}
          </div>
        )}
        <div className="stack onboard_actions">
          <button type="submit" className="btn btn_primary btn_block">
            <Icon name="search" />
            <span>{failed ? t("find_retry") : t("find_submit")}</span>
          </button>
          {failed || last_status === "many" ? (
            <button type="button" className="btn btn_block" onClick={on_register}>
              <span aria-hidden="true">👤</span>
              <span>{t("find_go_register")}</span>
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}

function BackButton({ label, on_click }: { label: string; on_click: () => void }) {
  return (
    <button type="button" className="btn btn_small btn_text" onClick={on_click}>
      <Icon name="prev" />
      <span>{label}</span>
    </button>
  );
}
