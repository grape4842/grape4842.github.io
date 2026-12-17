import { useEffect, useId, useState, type ReactNode } from "react";
import {
  FONT_SCALE_OPTIONS,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  INITIAL_PASS_LOOKUP_GUARD,
  build_place_qr_value,
  get_lock_seconds_left,
  lookup_pass,
  normalize_last_four,
  record_pass_lookup,
  type pass_lookup_guard,
  get_line_break_style,
  get_minute_code,
  render_welcome_message,
  type font_scale_value,
  type locale_code,
  type visitor,
} from "@qr-attendance/shared-types";
import { QrCode } from "../../components/qr_code";
import { ModalDialog } from "../../components/modal_dialog";
import { FlagIcon } from "../../components/flag_icon";
import { ThemeBand } from "../../components/theme_band";
import { AttendanceCalendar } from "../../components/attendance_calendar";
import { use_page_title } from "../../components/use_page_title";
import { translate, type message_key } from "../../lib/i18n";
import { speak } from "../../lib/speech";
import { use_screen_boost, vibrate_failure, vibrate_success } from "../../lib/device_features";
import {
  approve_visitor,
  check_in_by_place,
  get_active_theme,
  is_pending,
  request_deletion,
  get_visitor_name,
  on_check_in,
  set_visitor_locale,
  use_app_state,
  set_visitor_stamp,
} from "../../store/store";
import { set_prefs, use_prefs, type color_mode, type font_family } from "../../store/prefs";
import type { place_check_in_result } from "../../store/types";
import { CameraScanner } from "../scanner/camera_scanner";
import { WelcomePanel } from "./welcome_panel";
import { Icon } from "../../components/icons";
import { Reveal } from "../../components/reveal";
import { StampMark } from "../../components/stamp_mark";
import { BiometricSetup } from "../../components/biometric_setup";
import { announce } from "../../components/announcer";
import { read_storage, write_storage } from "../../lib/utils";

interface pass_view_props {
  visitor: visitor;
  device_notice: string | null;
}

interface welcome_state {
  status: "ok" | "duplicate";
  attendance_count: number;
  companion_ids: string[];
}

export function PassView({ visitor, device_notice }: pass_view_props) {
  const locale = visitor.preferred_locale;
  const t = (key: message_key, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const org = use_app_state((s) => s.organization);
  const theme = use_app_state((s) => get_active_theme(s));
  const my_logs = use_app_state((s) => s.logs.filter((l) => l.visitor_id === visitor.id));
  const events = use_app_state((s) => s.events);
  const schedules = use_app_state((s) => s.schedules);
  const places = use_app_state((s) => s.places);
  const { boost_brightness } = use_prefs();
  const name = get_visitor_name(visitor);
  const [menu_open, set_menu_open] = useState(false);
  const [guardian_open, set_guardian_open] = useState(false);
  const [deletion_open, set_deletion_open] = useState(false);
  const pending = is_pending(visitor);
  const [guide_open, set_guide_open] = useState(false);
  const [wallet_open, set_wallet_open] = useState(false);
  const [place_open, set_place_open] = useState(false);
  const [view, set_view] = useState<"pass" | "calendar">("pass");
  const [welcome, set_welcome] = useState<welcome_state | null>(null);
  const menu_id = useId();
  use_page_title(view === "calendar" ? t("calendar_open") : t("pass_title"));

  // QR이 보일 때만 화면 밝게·꺼짐 방지 (배터리 20% 이상)
  const boost_status = use_screen_boost(boost_brightness && view === "pass" && !welcome);

  // 화면 언어 = 방문자 선택 언어
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  // 스캔 이벤트 수신 → 환영 화면 + 음성 + 진동
  useEffect(
    () =>
      on_check_in((event) => {
        if (event.visitor_id !== visitor.id || event.status === "not_found" || event.status === "pending") return;
        set_welcome({ status: event.status, attendance_count: event.attendance_count, companion_ids: event.companion_ids ?? [] });
        set_view("pass");
        set_place_open(false);
        vibrate_success();
        const message =
          event.status === "ok"
            ? render_welcome_message(org.welcome_template, locale, { name })
            : translate(locale, "welcome_duplicate");
        speak(message, locale);
      }),
    [visitor.id, org.welcome_template, locale, name],
  );

  const line_break = get_line_break_style(locale);
  const welcome_message = render_welcome_message(org.welcome_template, locale, { name });
  const all_visitors = use_app_state((s) => s.visitors);
  const companion_names = (welcome?.companion_ids ?? [])
    .map((id) => all_visitors.find((v) => v.id === id))
    .filter((v): v is visitor => !!v)
    .map((v) => get_visitor_name(v));

  return (
    <div
      className="page page_narrow"
      style={{ wordBreak: line_break.word_break as "keep-all" | "normal", overflowWrap: line_break.overflow_wrap as "anywhere" }}
    >
      <div className="row row_between" style={{ alignItems: "flex-start" }}>
        <div className="row" style={{ gap: "0.5rem" }}>
          {org.logo_url ? <img src={org.logo_url} alt="" style={{ height: "2.5rem", width: "auto" }} /> : null}
          <p style={{ margin: 0, fontWeight: 700 }}>{org.name}</p>
        </div>
        <button
          type="button"
          className="btn btn_icon"
          aria-expanded={menu_open}
          aria-controls={menu_id}
          aria-label={t("menu_button")}
          title={t("menu_button")}
          onClick={() => set_menu_open((open) => !open)}
        >
          <Icon name={menu_open ? "close" : "settings"} size={1.75} />
        </button>
      </div>

      <Reveal id={menu_id} open={menu_open}>
        <PassMenu locale={locale} on_change_locale={(next) => set_visitor_locale(visitor.id, next)} on_open_guide={() => set_guide_open(true)}>
          <StampChoice locale={locale} visitor_id={visitor.id} value={visitor.stamp_id ?? null} />
          <BiometricSetup visitor_id={visitor.id} display_name={name} org_name={org.name} t={(key) => t(key)} />
          {visitor.deletion_requested_at ? (
            <p className="notice" role="status">
              {t("deletion_requested")}
            </p>
          ) : (
            <button type="button" className="btn btn_block" onClick={() => set_deletion_open(true)}>
              {t("deletion_request")}
            </button>
          )}
        </PassMenu>
      </Reveal>

      {welcome ? (
        <WelcomePanel
          locale={locale}
          name={name}
          message={welcome.status === "ok" ? welcome_message : t("welcome_duplicate")}
          status={welcome.status}
          attendance_count={welcome.attendance_count}
          note={companion_names.length ? t("welcome_companions", { names: companion_names.join(", ") }) : null}
          on_replay={() => speak(welcome.status === "ok" ? welcome_message : t("welcome_duplicate"), locale)}
          on_close={() => set_welcome(null)}
        />
      ) : view === "calendar" ? (
        <div className="card stack" style={{ marginTop: "1rem" }}>
          <h1 className="a11y_txt">{t("calendar_open")}</h1>
          <AttendanceCalendar
            locale={locale}
            logs={my_logs}
            events={events}
            schedules={schedules}
            places={places}
            stamps={org.stamp_designs}
            visitor_stamp_id={visitor.stamp_id ?? null}
          />
          <button type="button" className="btn btn_block" onClick={() => set_view("pass")}>
            {t("calendar_back")}
          </button>
        </div>
      ) : (
        <section className="pass_ticket" style={{ marginTop: "1rem" }} aria-labelledby="pass_heading">
          {theme ? (
            <ThemeBand theme={theme}>
              <p className="pass_label">{t("pass_title")}</p>
              <h1 id="pass_heading" className="pass_name">
                {t("greeting", { name })}
              </h1>
              <p className="pass_count">{t("attendance_count", { count: visitor.attendance_count })}</p>
            </ThemeBand>
          ) : (
            <h1 id="pass_heading">{t("greeting", { name })}</h1>
          )}
          {pending ? (
            <div className="notice pending_notice stack" role="status">
              <p style={{ margin: 0, fontWeight: 800 }}>
                <Icon name="pending" size={1.25} /> 
                {t("pending_title")}
              </p>
              <p style={{ margin: 0 }}>{visitor.approval_reason === "minor" ? t("pending_minor_body") : t("pending_body")}</p>
              {visitor.approval_reason === "minor" ? (
                <button type="button" className="btn btn_block" onClick={() => set_guardian_open(true)}>
                  <Icon name="family" />
                  <span>{t("guardian_open")}</span>
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="pass_qr_card center stack">
            <p style={{ fontSize: "1.125rem", fontWeight: 700, margin: 0 }}>{t("show_qr")}</p>
            <div className="qr_box">
              <QrCode value={visitor.qr_token} label={t("qr_label", { name })} logo_url={org.logo_url} />
            </div>
            <p className="muted" style={{ margin: 0 }} aria-live="polite">
              {boost_status === "low_battery" ? t("boost_low_battery") : boost_status === "on" ? t("boost_on") : t("brightness_hint")}
            </p>
            <p className="muted" style={{ margin: 0 }}>
              {t("read_only_note")}
            </p>
          </div>
          <div className="stack" style={{ padding: "0 1rem 1rem" }}>
            <button type="button" className="btn btn_block" onClick={() => set_view("calendar")}>
              <Icon name="calendar" />
              <span>{t("calendar_open")}</span>
            </button>
            <button type="button" className="btn btn_block" onClick={() => set_place_open(true)}>
              <Icon name="camera" />
              <span>{t("place_scan")}</span>
            </button>
            <button type="button" className="btn btn_block" onClick={() => set_wallet_open(true)}>
              <Icon name="wallet" />
              <span>{t("wallet_add")}</span>
            </button>
            <button type="button" className="btn btn_small" lang="ko" onClick={() => set_prefs({ selected_pass_token: null })}>
              다른 분 패스 보기 (데모)
            </button>
          </div>
          {device_notice ? (
            <p className="notice notice_danger" lang="ko">
              {device_notice}
            </p>
          ) : null}
        </section>
      )}

      <ModalDialog open={guide_open} title={t("guide_title")} on_close={() => set_guide_open(false)} close_label={t("close")} lang={locale}>
        <div className="stack">
          <p>{t("guide_body_1")}</p>
          <p>{t("guide_body_2")}</p>
          <p>{t("guide_body_3")}</p>
          <p>{t("guide_body_4")}</p>
        </div>
      </ModalDialog>

      <ModalDialog open={wallet_open} title={t("wallet_title")} on_close={() => set_wallet_open(false)} close_label={t("close")} lang={locale}>
        <p>{t("wallet_body")}</p>
      </ModalDialog>

      <GuardianDialog open={guardian_open} child={visitor} locale={locale} on_close={() => set_guardian_open(false)} />

      <ModalDialog
        open={deletion_open}
        title={t("deletion_title")}
        on_close={() => set_deletion_open(false)}
        close_label={t("close")}
        lang={locale}
        actions={
          <button
            type="button"
            className="btn btn_danger"
            onClick={() => {
              request_deletion(visitor.id);
              set_deletion_open(false);
              announce(t("deletion_requested"));
            }}
          >
            {t("deletion_confirm")}
          </button>
        }
      >
        <p>{t("deletion_body")}</p>
      </ModalDialog>

      <PlaceScanDialog open={place_open} visitor={visitor} locale={locale} on_close={() => set_place_open(false)} />
    </div>
  );
}

/* ---------------- 장소 QR 찍기 ---------------- */

interface place_scan_dialog_props {
  open: boolean;
  visitor: visitor;
  locale: locale_code;
  on_close: () => void;
}

function PlaceScanDialog({ open, visitor, locale, on_close }: place_scan_dialog_props) {
  const t = (key: message_key, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const places = use_app_state((s) => s.places);
  const [result, set_result] = useState<place_check_in_result | null>(null);

  useEffect(() => {
    if (open) set_result(null);
  }, [open]);

  const handle = (value: string) => {
    const next = check_in_by_place(visitor.id, value);
    set_result(next);
    // 성공·중복은 on_check_in 수신 쪽에서 진동하고 환영 화면으로 바뀐다
    if (next.status !== "ok" && next.status !== "duplicate") vibrate_failure();
  };

  const message = (() => {
    if (!result) return null;
    const vars = { event: result.event_name ?? "", place: result.place_name ?? "" };
    if (result.status === "ok") return t("place_ok", vars);
    if (result.status === "duplicate") return t("place_duplicate", vars);
    if (result.status === "closed") return t("place_closed", vars);
    if (result.status === "stale") return t("place_stale");
    if (result.status === "pending") return t("place_pending");
    return t("place_unknown");
  })();
  const failed = result && result.status !== "ok" && result.status !== "duplicate";

  return (
    <ModalDialog open={open} title={t("place_scan_title")} on_close={on_close} close_label={t("close")} lang={locale}>
      <div className="stack">
        <p>{t("place_scan_hint")}</p>
        {open ? <CameraScanner on_detect={handle} /> : null}
        {message ? (
          <p className={failed ? "notice notice_danger" : "notice"} role="alert" style={{ fontWeight: 700 }}>
            {message}
          </p>
        ) : null}
        <details className="card" style={{ background: "var(--bg_subtle)" }}>
          <summary className="btn btn_block" style={{ listStyle: "none" }} lang="ko">
            데모 (카메라 없이 시험)
          </summary>
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: "0.75rem 0 0" }}>
            {places.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="btn btn_block"
                  onClick={() => handle(build_place_qr_value(p.place_token, p.rotating_qr ? get_minute_code(new Date()) : undefined))}
                >
                  {t("place_demo")}: {p.name}
                </button>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </ModalDialog>
  );
}

/* ---------------- 상세 메뉴 ---------------- */

interface pass_menu_props {
  locale: locale_code;
  on_change_locale: (locale: locale_code) => void;
  on_open_guide: () => void;
  children?: ReactNode;
}

const COLOR_MODES: { value: color_mode; key: message_key }[] = [
  { value: "system", key: "color_mode_system" },
  { value: "light", key: "color_mode_light" },
  { value: "dark", key: "color_mode_dark" },
];

const FONT_FAMILIES: { value: font_family; key: message_key; class_name: string }[] = [
  { value: "ud", key: "font_family_ud", class_name: "font_sample_ud" },
  { value: "pretendard", key: "font_family_pretendard", class_name: "font_sample_pretendard" },
];

type switch_key = "auto_open_pass" | "boost_brightness" | "vibration";
const SWITCHES: switch_key[] = ["auto_open_pass", "boost_brightness", "vibration"];

function PassMenu({ locale, on_change_locale, on_open_guide, children }: pass_menu_props) {
  const prefs = use_prefs();
  const locale_flags = use_app_state((s) => s.organization.locale_flags);
  const t = (key: message_key) => translate(locale, key);
  const lang_name = useId();
  const scale_name = useId();
  const mode_name = useId();
  const family_name = useId();

  return (
    <div className="menu_panel stack">
      <fieldset>
        <legend>{t("menu_language")}</legend>
        <div className="choice_list">
          {SUPPORTED_LOCALES.map((code) => (
            <label key={code} className="choice" lang={code}>
              <input type="radio" name={lang_name} checked={locale === code} onChange={() => on_change_locale(code)} />
              <FlagIcon code={locale_flags[code]} />
              <span>{LOCALE_LABELS[code]}</span>
            </label>
          ))}
        </div>
      </fieldset>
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
      <fieldset>
        <legend>{t("menu_convenience")}</legend>
        <div className="stack" style={{ gap: 0 }}>
          {SWITCHES.map((key) => (
            <label key={key} className="check switch">
              <input type="checkbox" role="switch" checked={prefs[key]} onChange={(e) => set_prefs({ [key]: e.target.checked })} />
              <span>{t(key)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {children}
      <button type="button" className="btn btn_block" onClick={on_open_guide}>
        {t("menu_guide")}
      </button>
    </div>
  );
}

/* ---------------- 내 출석 도장 고르기 ---------------- */

function StampChoice({ locale, visitor_id, value }: { locale: locale_code; visitor_id: string; value: string | null }) {
  const stamps = use_app_state((s) => s.organization.stamp_designs);
  const name = useId();
  const hint_id = useId();
  const t = (key: message_key) => translate(locale, key);
  if (stamps.length < 2) return null;
  const current = stamps.find((s) => s.id === value)?.id ?? stamps[0]?.id;
  return (
    <fieldset aria-describedby={hint_id}>
      <legend>{t("menu_stamp")}</legend>
      <p id={hint_id} className="field_hint">
        {t("menu_stamp_hint")}
      </p>
      <div className="choice_list choice_list_stamps">
        {stamps.map((stamp) => (
          <label key={stamp.id} className="choice choice_stamp">
            <input type="radio" name={name} checked={current === stamp.id} onChange={() => set_visitor_stamp(visitor_id, stamp.id)} />
            <StampMark design={stamp} size={2.5} />
            <span>{stamp.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* ---------------- 14세 미만: 보호자 승인 ---------------- */

const LOOKUP_GUARD_KEY = "qr_attendance_pass_lookup_guard";

interface guardian_dialog_props {
  open: boolean;
  child: visitor;
  locale: locale_code;
  on_close: () => void;
}

/** 보호자가 아이 휴대폰에서 자기 이름 + 번호 끝 4자리로 승인. 내 정보 찾기와 같은 시도 제한을 쓴다 */
function GuardianDialog({ open, child, locale, on_close }: guardian_dialog_props) {
  const t = (key: message_key, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const visitors = use_app_state((s) => s.visitors);
  const [name, set_name] = useState("");
  const [digits, set_digits] = useState("");
  const [error, set_error] = useState("");

  const submit = () => {
    const now = Date.now();
    const guard = read_storage<pass_lookup_guard>(LOOKUP_GUARD_KEY, INITIAL_PASS_LOOKUP_GUARD);
    const seconds = get_lock_seconds_left(guard, now);
    if (seconds) {
      set_error(t("lock_seconds", { seconds }));
      return;
    }
    if (!name.trim() || !normalize_last_four(digits)) {
      set_error(t("find_phone_invalid"));
      return;
    }
    const adults = visitors.filter((v) => v.id !== child.id && !is_pending(v));
    const result = lookup_pass(adults, name, digits);
    write_storage(LOOKUP_GUARD_KEY, record_pass_lookup(guard, result.status, now));
    if (result.status === "found" && result.match && approve_visitor(child.id, { kind: "guardian", guardian_id: result.match.id })) {
      announce(t("guardian_done"));
      set_error("");
      on_close();
      return;
    }
    set_error(t("guardian_failed"));
  };

  return (
    <ModalDialog
      open={open}
      title={t("guardian_title")}
      on_close={on_close}
      close_label={t("close")}
      lang={locale}
      actions={
        <button type="submit" form="guardian_form" className="btn btn_primary">
          {t("guardian_submit")}
        </button>
      }
    >
      <form
        id="guardian_form"
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p>{t("guardian_lead")}</p>
        {error ? (
          <p className="field_error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="field">
          <label htmlFor="guardian_name" className="field_label">
            {t("find_name")}
          </label>
          <input id="guardian_name" className="input" autoComplete="off" value={name} onChange={(e) => set_name(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="guardian_digits" className="field_label">
            {t("find_phone")}
          </label>
          <input
            id="guardian_digits"
            className="input"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            value={digits}
            onChange={(e) => set_digits(e.target.value.replace(/\D/g, "").slice(0, 4))}
          />
        </div>
      </form>
    </ModalDialog>
  );
}
